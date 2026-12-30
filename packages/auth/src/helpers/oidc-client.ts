import { pageStorage, storageRefused } from "@simplix-react/headless/storage";
import { AuthError } from "../errors.js";
import type { TokenPair } from "../types.js";

/** The parts of an OpenID Connect discovery document the client reads. */
export interface OidcDiscovery {
  authorization_endpoint: string;
  token_endpoint: string;
  end_session_endpoint?: string;
}

/** Where the client keeps the state of a sign-in between the redirect out and the redirect back. */
export interface OidcPendingStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Options for {@link createOidcClient}.
 */
export interface OidcClientOptions {
  /** The issuer URL; its discovery document is read from `<issuer>/.well-known/openid-configuration`. */
  issuer: string;
  /** The public client registered at the issuer. */
  clientId: string;
  /** Where the issuer sends the browser back with the code; must be registered for the client. */
  redirectUri: string;
  /** Where the issuer sends the browser after sign-out. */
  postLogoutRedirectUri?: string;
  /** Requested scopes. Defaults to `["openid"]`. */
  scopes?: string[];
  /** Holds the verifier and state across the redirect. Defaults to `sessionStorage`. */
  storage?: OidcPendingStorage;
  /**
   * Key the pending sign-in is kept under. Defaults to `"simplix:oidc:pending"`. The ID token of
   * the last exchange or refresh is kept beside it, under `<storageKey>:id-token`, in the same
   * storage: outside the token store, whose `clear()` a failed refresh runs before the sign-out
   * address is built.
   */
  storageKey?: string;
  /**
   * Where the ID token of the last exchange or refresh is kept, under `<storageKey>:id-token`.
   * Defaults to {@link storage}. A pending sign-in belongs to the tab that started it, so the
   * default per-tab storage is right for it; the ID token belongs to the session, which every tab
   * shares, so an app whose sign-out may start in any tab passes a storage the tabs share
   * (`localStorage`). Kept per tab, a sign-out from another tab names no ID token and the issuer
   * stops at its logout confirmation, keeping the session.
   */
  idTokenStorage?: OidcPendingStorage;
  /** Fetch used for discovery and the token endpoint. Defaults to the global `fetch`. */
  fetchFn?: typeof fetch;
  /** Sends the browser to a URL. Defaults to `window.location.assign`. */
  navigate?: (url: string) => void;
}

/** Tokens the issuer returned, with the ID token kept for sign-out. */
export interface OidcTokens extends TokenPair {
  idToken?: string;
}

/**
 * A public OpenID Connect client using the authorization code flow with PKCE.
 */
export interface OidcClient {
  /**
   * Sends the browser to the issuer's sign-in page.
   *
   * @throws {AuthError} `SIGN_IN_FAILED` with `signInFailure` `storage-refused` when the browser
   *   refuses to keep the pending sign-in across the redirect, before the page is left
   * @param options.returnTo - an app path handed back by {@link OidcClient.completeSignIn}
   * @param options.params - extra authorization parameters, such as `ui_locales` or `prompt`
   */
  signIn(options?: { returnTo?: string; params?: Record<string, string> }): Promise<void>;
  /**
   * Finishes a sign-in from the URL the issuer redirected back to: checks the state, exchanges
   * the code with the verifier, and forgets the pending sign-in either way.
   *
   * @throws {AuthError} `SIGN_IN_FAILED` when the issuer reported an error, the state does not
   *   match the pending sign-in, or the code exchange is refused; its `signInFailure` says which,
   *   and `issuerError` carries the issuer's `error` and `error_description`
   */
  completeSignIn(callbackUrl: string): Promise<{ tokens: OidcTokens; returnTo?: string }>;
  /**
   * Exchanges a refresh token for new tokens.
   *
   * @throws {AuthError} `REFRESH_FAILED` when the issuer refuses it
   */
  refresh(refreshToken: string): Promise<OidcTokens>;
  /**
   * The issuer's sign-out URL, or `null` when it publishes none.
   *
   * @param idTokenHint - The ID token to name. Left out, the one kept from the last sign-in or
   *   refresh is named and forgotten, so the issuer ends the session without asking to confirm.
   */
  signOutUrl(idTokenHint?: string): Promise<string | null>;
  /** The issuer's discovery document, read once. */
  discovery(): Promise<OidcDiscovery>;
}

interface PendingSignIn {
  state: string;
  verifier: string;
  returnTo?: string;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
  refresh_expires_in?: number;
}

function randomUrlSafe(bytes: number): string {
  const random = new Uint8Array(bytes);
  crypto.getRandomValues(random);
  return base64Url(random);
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

function toTokens(data: TokenResponse): OidcTokens {
  const now = Date.now();
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    idToken: data.id_token,
    expiresIn: data.expires_in,
    // A refresh lifetime of 0 means the session decides, as for an offline token.
    refreshTokenExpiresAt:
      data.refresh_expires_in ? now + data.refresh_expires_in * 1000 : undefined,
  };
}

/**
 * Creates a public OpenID Connect client for a browser application.
 *
 * Signs in with the authorization code flow and PKCE (S256), so no client secret is held in the
 * browser. Pair it with a token store through `AuthInstance.setTokens` after
 * {@link OidcClient.completeSignIn}, and use {@link OidcClient.refresh} as the refresh function.
 *
 * @example
 * ```ts
 * const oidc = createOidcClient({
 *   issuer: "https://id.example.com/realms/staff",
 *   clientId: "backoffice",
 *   redirectUri: `${location.origin}/login/complete`,
 * });
 * await oidc.signIn({ returnTo: "/users" });
 * ```
 */
export function createOidcClient(options: OidcClientOptions): OidcClient {
  const issuer = options.issuer.replace(/\/+$/, "");
  const storageKey = options.storageKey ?? "simplix:oidc:pending";
  const scopes = options.scopes ?? ["openid"];
  const fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  const storage = (): OidcPendingStorage => options.storage ?? pageStorage("session");
  const navigate = options.navigate ?? ((url: string) => window.location.assign(url));
  const idTokenKey = `${storageKey}:id-token`;
  const idTokenStorage = (): OidcPendingStorage => options.idTokenStorage ?? storage();

  // The ID token is kept so sign-out can name it; where storage refuses (a private window, a
  // blocked origin), sign-out goes on without it and the issuer asks the reader to confirm.
  function keepIdToken(tokens: OidcTokens): OidcTokens {
    if (tokens.idToken) withStorage(() => idTokenStorage().setItem(idTokenKey, tokens.idToken as string));
    return tokens;
  }

  function takeIdToken(): string | undefined {
    return withStorage(() => {
      const kept = idTokenStorage().getItem(idTokenKey) ?? undefined;
      idTokenStorage().removeItem(idTokenKey);
      return kept;
    });
  }

  let discovered: Promise<OidcDiscovery> | null = null;

  function discovery(): Promise<OidcDiscovery> {
    if (!discovered) {
      discovered = fetchFn(`${issuer}/.well-known/openid-configuration`)
        .then(async (response) => {
          if (!response.ok) {
            throw new AuthError("SCHEME_ERROR", `OIDC discovery failed: ${response.status}`, { issuerStatus: response.status });
          }
          return (await response.json()) as OidcDiscovery;
        })
        .catch((error: unknown) => {
          // A failed read is not remembered; the next call asks again.
          discovered = null;
          throw error;
        });
    }
    return discovered;
  }

  async function token(body: URLSearchParams, code: "SIGN_IN_FAILED" | "REFRESH_FAILED"): Promise<OidcTokens> {
    const { token_endpoint } = await discovery();
    const response = await fetchFn(token_endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!response.ok) {
      throw new AuthError(code, `OIDC token request refused: ${response.status}`, {
        issuerError: await issuerErrorOf(response),
        issuerStatus: response.status,
        ...(code === "SIGN_IN_FAILED" ? { signInFailure: "token-refused" as const } : {}),
      });
    }
    return toTokens((await response.json()) as TokenResponse);
  }

  return {
    discovery,

    async signIn(signInOptions = {}) {
      const { authorization_endpoint } = await discovery();
      const pending: PendingSignIn = {
        state: randomUrlSafe(16),
        verifier: randomUrlSafe(48),
        returnTo: signInOptions.returnTo,
      };
      storage().setItem(storageKey, JSON.stringify(pending));
      // The issuer's page replaces this one, and what is held in this page's memory goes with it:
      // the sign-in could not be finished on the way back, so it does not start.
      if (!options.storage && storageRefused("session")) {
        storage().removeItem(storageKey);
        throw new AuthError("SIGN_IN_FAILED", "The browser refuses the storage the sign-in is kept in", {
          signInFailure: "storage-refused",
        });
      }
      const url = new URL(authorization_endpoint);
      const params: Record<string, string> = {
        client_id: options.clientId,
        response_type: "code",
        redirect_uri: options.redirectUri,
        scope: scopes.join(" "),
        state: pending.state,
        code_challenge: await challengeFor(pending.verifier),
        code_challenge_method: "S256",
        ...signInOptions.params,
      };
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
      navigate(url.toString());
    },

    async completeSignIn(callbackUrl) {
      const raw = storage().getItem(storageKey);
      storage().removeItem(storageKey);
      const query = new URL(callbackUrl).searchParams;
      const error = query.get("error");
      if (error) {
        const description = query.get("error_description") ?? undefined;
        throw new AuthError("SIGN_IN_FAILED", `The issuer refused the sign-in: ${error}`, {
          issuerError: { error, description },
          signInFailure: "issuer-error",
        });
      }
      let pending: PendingSignIn | null = null;
      try {
        pending = raw ? (JSON.parse(raw) as PendingSignIn) : null;
      } catch {
        pending = null;
      }
      if (!pending || query.get("state") !== pending.state) {
        throw new AuthError("SIGN_IN_FAILED", "No sign-in is pending for this response", { signInFailure: "not-pending" });
      }
      const code = query.get("code");
      if (!code) {
        throw new AuthError("SIGN_IN_FAILED", "The response carries no authorization code", { signInFailure: "malformed-response" });
      }
      const tokens = await token(
        new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: options.redirectUri,
          client_id: options.clientId,
          code_verifier: pending.verifier,
        }),
        "SIGN_IN_FAILED",
      );
      return { tokens: keepIdToken(tokens), returnTo: pending.returnTo };
    },

    async refresh(refreshToken) {
      const tokens = await token(
        new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: refreshToken,
          client_id: options.clientId,
        }),
        "REFRESH_FAILED",
      );
      return keepIdToken(tokens);
    },

    async signOutUrl(idTokenHint) {
      const hint = idTokenHint ?? takeIdToken();
      const { end_session_endpoint } = await discovery();
      if (!end_session_endpoint) return null;
      const url = new URL(end_session_endpoint);
      url.searchParams.set("client_id", options.clientId);
      if (hint) url.searchParams.set("id_token_hint", hint);
      if (options.postLogoutRedirectUri) {
        url.searchParams.set("post_logout_redirect_uri", options.postLogoutRedirectUri);
      }
      return url.toString();
    },
  };
}

/**
 * Runs a storage access, answering `undefined` where the browser refuses storage outright: Web
 * Storage throws a `DOMException` (`SecurityError`, `QuotaExceededError`) rather than failing
 * quietly in a private window or on a blocked origin.
 */
function withStorage<T>(access: () => T): T | undefined {
  try {
    return access();
  } catch (refused) {
    if (refused instanceof DOMException) return undefined;
    throw refused;
  }
}

/**
 * The `error` and `error_description` of a refused token request, so a caller can tell one
 * refusal from another - an ended session and a disabled account are both `invalid_grant`, and
 * only the description separates them.
 */
async function issuerErrorOf(response: Response): Promise<{ error: string; description?: string } | undefined> {
  try {
    const body = (await response.json()) as { error?: unknown; error_description?: unknown };
    if (typeof body.error !== "string") return undefined;
    return {
      error: body.error,
      description: typeof body.error_description === "string" ? body.error_description : undefined,
    };
  } catch (unreadable) {
    if (unreadable instanceof SyntaxError) return undefined;
    throw unreadable;
  }
}
