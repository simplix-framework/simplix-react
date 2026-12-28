import type {
  AuthConfig,
  AuthInstance,
  SessionAccount,
  TokenPair,
  TokenStore,
} from "@simplix-react/auth";
import type { FetchFn } from "@simplix-react/contract";
import { createFetch } from "@simplix-react/contract";
import { getRequestLocale, statusOnlyMessage } from "@simplix-react/api";
import {
  AuthError,
  createAuth,
  createActivityTracker,
  createAuthFetch,
  createCrossTabSync,
  createSessionAccount,
  bearerScheme,
  localStorageStore,
} from "@simplix-react/auth";
import { createBootHttpFetch, type BootFetchOptions } from "./boot-fetch.js";
import { unwrapEnvelope, type BootEnvelope } from "./envelope.js";
import { ApiResponseError } from "./api-response-error.js";

export interface BootAuthOptions {
  storePrefix?: string;
  store?: TokenStore;
  basePath?: string;
  /**
   * Address of the signed-in user's information, joined to `basePath`. `authClient.userInfoFn`
   * reads it. Defaults to `"/user/me"`.
   */
  userInfoEndpoint?: string;
  fetchFn?: FetchFn;
  fetchOptions?: BootFetchOptions;
  refreshBeforeExpiry?: number;
  onRefreshFailure?: (error: Error) => void;
  maxRetries?: number;
  /**
   * Reads the account's id out of the answer of `userInfoEndpoint`. With it, one page stands for one
   * account: a sign-in asks the server whose tokens it was issued, since an encrypted token says
   * nothing to the browser, and stores the id beside them. A tab that finds another account's tokens
   * sends nothing more and calls {@link onAccountChanged}. Without it every changed token is taken
   * for a refresh.
   */
  accountIdOf?: (userInfo: unknown) => string | null | undefined;
  /**
   * Called when another account signed in on this browser while this page was drawn for the one
   * before; the page is left here. Answer `false` to go on as the new account, on a page that draws
   * nothing of an account. Defaults to loading the page anew.
   */
  onAccountChanged?: () => boolean | void;
  /** Raw fetch options for non-Boot specs (401 retry included, Boot error handling excluded) */
  rawFetchOptions?: Pick<BootFetchOptions, "baseUrl" | "answerWithin">;
  /** Background token auto-refresh. Defaults to true. */
  autoSchedule?: boolean;
  /** Cross-tab logout/token sync and a cross-tab single-flight refresh. Defaults to true. */
  crossTabSync?: boolean;
  /**
   * Background refresh runs only while the user is active on the page, so an idle page reaches
   * the issuer's idle timeout and an active one never does. Defaults to true in a browser.
   */
  activityAware?: boolean;
  /**
   * Called after another tab of the same app signed out and this tab's tokens were cleared with it.
   * The clear changes no route, so a screen left open keeps drawing the account until its next
   * request; this is where the app sends it to its sign-in screen.
   */
  onExternalLogout?: () => void;
  /**
   * Tokens come from an external issuer, such as an OpenID Connect provider, instead of the Boot
   * token endpoints. Refreshing and revoking go through it, and `authClient.loginFn` refuses,
   * since signing in happens at the issuer.
   */
  tokenClient?: ExternalTokenClient;
}

/** Refreshes and revokes tokens issued by an external issuer. */
export interface ExternalTokenClient {
  refresh(refreshToken: string): Promise<TokenPair>;
  revoke?(refreshToken: string | null): Promise<void>;
}

export interface BootAuthClient {
  loginFn: (username: string, password: string) => Promise<TokenPair>;
  refreshFn: () => Promise<TokenPair>;
  revokeFn: () => Promise<void>;
  userInfoFn: () => Promise<unknown>;
}

export interface BootAuthResult {
  auth: AuthInstance;
  authClient: BootAuthClient;
  store: TokenStore;
  baseFetch: FetchFn;
  /** Auth-wrapped fetch without Boot error handling (401 retry + proactive refresh included) */
  rawAuthFetch: FetchFn;
  /** Auth-wrapped fetch WITH Boot envelope unwrapping (for Boot domain packages) */
  bootMutator: FetchFn;
  getToken: () => string | null;
  /**
   * Names the account of a session stored before accounts were kept with the tokens, from the first
   * answer that names it. Does nothing where the account is known, or without `accountIdOf`.
   */
  settleAccount: (accountId: string) => void;
  /**
   * XHR-based multipart upload with real progress, auth headers, 401
   * refresh-retry, and Boot envelope unwrapping. Returns the unwrapped body.
   * (fetch cannot report upload progress, so attachments use XHR here.)
   */
  uploadWithProgress: <T = unknown>(
    url: string,
    formData: FormData,
    opts?: { onProgress?: (percent: number) => void; signal?: AbortSignal },
  ) => Promise<T>;
  /** Authenticated blob fetch (attachment download/thumbnail) with 401 refresh-retry. */
  fetchAttachmentBlob: (url: string) => Promise<Blob>;
}

interface SpringTokenResponse {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiry: string;
  refreshTokenExpiry: string;
}

function parseTokenResponse(raw: SpringTokenResponse): TokenPair {
  return {
    accessToken: raw.accessToken,
    refreshToken: raw.refreshToken,
    expiresAt: raw.accessTokenExpiry,
    refreshTokenExpiresAt: raw.refreshTokenExpiry,
  };
}

export function createBootAuth(options: BootAuthOptions = {}): BootAuthResult {
  const store =
    options.store ?? localStorageStore(options.storePrefix ?? "simplix:");
  const baseFetch = options.fetchFn ?? createBootHttpFetch(options.fetchOptions);
  const basePath = options.basePath ?? "/api/v1";

  // refreshFn: baseFetch 직접 사용 (auth 래핑 경유 금지)
  async function refreshFn(): Promise<TokenPair> {
    const refreshToken = store.get("refresh_token");
    if (!refreshToken) {
      throw new Error("No refresh token available");
    }
    if (options.tokenClient) {
      return options.tokenClient.refresh(refreshToken);
    }
    const raw = await baseFetch<SpringTokenResponse>(
      `${basePath}/auth/token/refresh`,
      {
        method: "POST",
        headers: { "X-Refresh-Token": refreshToken },
      },
    );
    return parseTokenResponse(raw);
  }

  // Wrap onRefreshFailure to clear stale tokens before user callback.
  // Without this, a full page reload re-triggers the scheduler with
  // the same expired expires_at, causing an infinite refresh loop.
  const userOnRefreshFailure =
    options.onRefreshFailure ?? (() => { window.location.href = "/login"; });
  const onRefreshFailure = (error: Error) => {
    // Refused while somebody else signed in: the tokens in the store are theirs, and the page is left.
    if (account?.check()) return;
    // scheme is captured by reference — assigned below but always
    // available by the time this callback fires.
    scheme.clear();
    userOnRefreshFailure(error);
  };

  const prefix = options.storePrefix ?? "simplix:";
  const crossTab = options.crossTabSync ?? true;
  const activity =
    (options.activityAware ?? true) && typeof window !== "undefined"
      ? createActivityTracker()
      : undefined;

  const account: SessionAccount | undefined = options.accountIdOf
    ? createSessionAccount({ store, onChanged: options.onAccountChanged ?? (() => window.location.reload()) })
    : undefined;

  // Extract bearer scheme for reuse
  const bearer = bearerScheme({
    store,
    token: () => store.get("access_token"),
    refresh: {
      refreshFn,
      refreshBeforeExpiry: options.refreshBeforeExpiry ?? 60,
      autoSchedule: options.autoSchedule ?? true,
      minIntervalSeconds: 30,
      activity,
      // Tabs of one app share the store, so they share one refresh: rotation-enforcing issuers
      // refuse the second exchange of a refresh token, which would sign the other tab out.
      lockName: crossTab ? `${prefix}refresh` : undefined,
      // The refresh's own error goes on, so a caller can read why it was refused - an issuer's
      // answer rides on it - rather than a message saying only that it was.
      onScheduledRefreshFailed: (error) =>
        onRefreshFailure(
          error instanceof Error ? error : new Error("Scheduled token refresh failed", { cause: error }),
        ),
    },
  });
  // Every way to the server (the fetches, an upload, a file) asks this scheme for its headers.
  const scheme = account ? account.guard(bearer) : bearer;

  // Shared auth config for both createAuth and createAuthFetch
  const authFetchConfig = {
    schemes: [scheme],
    onRefreshFailure,
    maxRetries: options.maxRetries,
  };

  const auth = createAuth({
    ...authFetchConfig,
    store,
    account,
    fetchFn: baseFetch,
  });

  // Raw auth fetch: 401 retry included, Boot error handling excluded
  let rawAuthFetch: FetchFn;
  if (options.rawFetchOptions) {
    const rawBaseFetch = createFetch({
      baseUrl: options.rawFetchOptions.baseUrl,
      answerWithin: options.rawFetchOptions.answerWithin,
      getToken: () => store.get("access_token"),
    });
    rawAuthFetch = createAuthFetch(
      authFetchConfig as AuthConfig,
      rawBaseFetch,
    );
  } else {
    rawAuthFetch = baseFetch;
  }

  // Cross-tab sync
  if (crossTab) {
    // Another tab refreshed: re-time this tab's schedule against the expiry it stored. Tokens of
    // another account are no refresh, and the page is left for them.
    const onTokensStored = () => {
      if (!account?.check()) scheme.tokensChanged?.();
    };
    const sync = createCrossTabSync({
      storageKey: `${prefix}access_token`,
      onExternalLogout: () => {
        // A tab that slept hears of a sign-out after somebody signed in again. Clearing the store
        // now would sign that person out.
        if (account && store.get("access_token") !== null) {
          onTokensStored();
          return;
        }
        auth.clear();
        options.onExternalLogout?.();
      },
      onExternalTokenUpdate: onTokensStored,
      onWake: account ? () => void account.check() : undefined,
    });
    sync.start();
  }

  const userInfoPath = `${basePath}${options.userInfoEndpoint ?? "/user/me"}`;

  /** Whose the tokens are, as the server answers for those very tokens; undefined where it did not. */
  async function accountOf(accessToken: string): Promise<string | undefined> {
    try {
      const envelope = await baseFetch<BootEnvelope>(userInfoPath, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      return options.accountIdOf?.(unwrapEnvelope(envelope)) ?? undefined;
    } catch {
      // The sign-in stands all the same; the page names the account from its first read of it.
      return undefined;
    }
  }

  const authClient: BootAuthClient = {
    loginFn: async (username, password) => {
      if (options.tokenClient) {
        throw new AuthError("SCHEME_ERROR", "Sign-in happens at the external issuer");
      }
      const locale = getRequestLocale();
      const raw = await baseFetch<SpringTokenResponse>(
        `${basePath}/auth/token/issue`,
        {
          method: "POST",
          // The sign-in request bypasses the locale-aware mutator, so the refusal it may carry
          // would otherwise arrive in the browser's language rather than the one on screen.
          headers: {
            Authorization: `Basic ${btoa(`${username}:${password}`)}`,
            ...(locale ? { "Accept-Language": locale } : {}),
          },
        },
      );
      const pair = parseTokenResponse(raw);
      return account ? { ...pair, accountId: await accountOf(pair.accessToken) } : pair;
    },
    refreshFn,
    revokeFn: async () => {
      const refreshToken = store.get("refresh_token");
      if (options.tokenClient) {
        await options.tokenClient.revoke?.(refreshToken);
        return;
      }
      await (auth.fetchFn as FetchFn)<void>(
        `${basePath}/auth/token/revoke`,
        {
          method: "POST",
          headers: refreshToken ? { "X-Refresh-Token": refreshToken } : undefined,
        },
      );
    },
    userInfoFn: async () => {
      const envelope = await (auth.fetchFn as FetchFn)<BootEnvelope>(
        userInfoPath,
        { method: "GET" },
      );
      return unwrapEnvelope(envelope);
    },
  };

  // A caller that builds its own request sends none of another account's tokens either.
  const getToken = () => (account?.check() ? null : store.get("access_token"));

  // Boot mutator: auth.fetchFn + envelope unwrapping (for Boot domain packages)
  const bootMutator = (async (url: string, options?: RequestInit) => {
    const envelope = await (auth.fetchFn as FetchFn)(url, options);
    return unwrapEnvelope(envelope);
  }) as FetchFn;

  // Attachment transport: XHR (progress) / fetch (blob) sharing the bearer
  // scheme's headers + 401 refresh-retry. baseUrl mirrors the Boot http fetch.
  const attachmentBaseUrl = options.fetchOptions?.baseUrl ?? "";

  async function withAuthRetry<T>(
    run: (headers: Record<string, string>) => Promise<T>,
  ): Promise<T> {
    try {
      return await run(await scheme.getHeaders());
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      if (status === 401 && scheme.refresh) {
        await scheme.refresh();
        return run(await scheme.getHeaders());
      }
      throw error;
    }
  }

  /**
   * Turns a refused attachment request into the error a screen can show.
   *
   * <p>The status alone is a machine value: a screen that prints `HTTP 409` tells the operator
   * that something was refused and nothing about what to do next. Boot answers a refusal with
   * the same envelope it answers everything else with, so the concrete reason is already in the
   * body — read it, and keep the status for the callers that branch on it.
   */
  function transportFailure(status: number, responseText: string): Error & { status: number } {
    let wire: unknown;
    try {
      wire = JSON.parse(responseText);
    } catch {
      // Not an envelope at all (a proxy page, an empty body): the status is all there is.
      wire = null;
    }
    if (wire != null && typeof wire === "object") {
      const env = wire as Partial<BootEnvelope>;
      if (typeof env.message === "string" && env.message.length > 0) {
        return new ApiResponseError(
          status,
          env.type ?? "ERROR",
          env.message,
          env.timestamp ?? new Date().toISOString(),
          env.errorCode ?? undefined,
          env.errorDetail ?? undefined,
        ) as ApiResponseError & { status: number };
      }
    }
    const error = new Error(statusOnlyMessage(status)) as Error & { status: number };
    error.status = status;
    return error;
  }

  function uploadWithProgress<T = unknown>(
    url: string,
    formData: FormData,
    opts?: { onProgress?: (percent: number) => void; signal?: AbortSignal },
  ): Promise<T> {
    return withAuthRetry(
      (headers) =>
        new Promise<T>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", attachmentBaseUrl + url);
          for (const [key, value] of Object.entries(headers)) {
            xhr.setRequestHeader(key, value);
          }
          xhr.upload.addEventListener("progress", (event) => {
            if (event.lengthComputable && opts?.onProgress) {
              opts.onProgress(Math.round((event.loaded / event.total) * 100));
            }
          });
          xhr.addEventListener("load", () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                resolve(unwrapEnvelope<T>(JSON.parse(xhr.responseText)));
              } catch (parseError) {
                reject(parseError);
              }
            } else {
              reject(transportFailure(xhr.status, xhr.responseText));
            }
          });
          xhr.addEventListener("error", () =>
            reject(new Error("Attachment upload network error")),
          );
          xhr.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
          if (opts?.signal) {
            if (opts.signal.aborted) {
              xhr.abort();
              reject(new DOMException("Aborted", "AbortError"));
              return;
            }
            opts.signal.addEventListener("abort", () => xhr.abort());
          }
          xhr.send(formData);
        }),
    );
  }

  function fetchAttachmentBlob(url: string): Promise<Blob> {
    return withAuthRetry(async (headers) => {
      const res = await fetch(attachmentBaseUrl + url, { headers });
      if (!res.ok) {
        throw transportFailure(res.status, await res.text().catch(() => ""));
      }
      return res.blob();
    });
  }

  return {
    auth,
    authClient,
    store,
    baseFetch,
    rawAuthFetch,
    bootMutator,
    getToken,
    settleAccount: (accountId) => {
      account?.settle(accountId);
      account?.check();
    },
    uploadWithProgress,
    fetchAttachmentBlob,
  };
}
