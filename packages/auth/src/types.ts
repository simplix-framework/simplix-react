import type { FetchFn } from "@simplix-react/contract";

// ── Auth Scheme ──

/**
 * Defines the contract for an authentication strategy.
 *
 * Each scheme encapsulates how credentials are attached to requests,
 * how tokens are refreshed, and how auth state is managed.
 *
 * @see {@link bearerScheme} for Bearer token authentication.
 * @see {@link apiKeyScheme} for API key authentication.
 * @see {@link oauth2Scheme} for OAuth2 refresh_token grant flow.
 * @see {@link customScheme} for user-defined authentication.
 */
export interface AuthScheme {
  /** Unique identifier for this scheme. */
  readonly name: string;

  /**
   * Returns headers to attach to each outgoing request.
   * May perform async work (e.g., decrypt a stored token).
   */
  getHeaders(): Promise<Record<string, string>>;

  /**
   * Attempts to refresh the authentication credentials.
   * Called when a 401 response is received.
   */
  refresh?(): Promise<void>;

  /** Returns whether the scheme currently holds valid credentials. */
  isAuthenticated(): boolean;

  /** Clears all stored credentials for this scheme. */
  clear(): void;

  /**
   * Called after new tokens were stored from outside the scheme: a sign-in on this page, or a
   * refresh made by another tab. A scheme with a background refresh re-arms it here, since the
   * expiry it was timed against has moved.
   */
  tokensChanged?(): void;
}

// ── Session refresh helpers ──

/**
 * Reports when the user last did something on the page.
 *
 * @see {@link createActivityTracker} for the browser implementation.
 */
export interface ActivitySource {
  /** Epoch milliseconds of the most recent activity. */
  lastActivityAt(): number;
  /**
   * Subscribes to activity.
   * @returns An unsubscribe function.
   */
  onActivity(listener: () => void): () => void;
}

/**
 * Runs `run` while holding the named lock, so one refresh happens at a time across every tab
 * that shares the token store. The browser default is the Web Locks API.
 */
export type RefreshLock = <T>(name: string, run: () => Promise<T>) => Promise<T>;

// ── Token Store ──

/**
 * Abstraction over key-value storage for tokens.
 *
 * @see {@link memoryStore} for in-memory implementation.
 * @see {@link localStorageStore} for localStorage-based storage.
 * @see {@link sessionStorageStore} for sessionStorage-based storage.
 */
export interface TokenStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  clear(): void;
}

// ── Token Pair ──

/**
 * Represents an access/refresh token pair returned from an auth endpoint.
 */
export interface TokenPair {
  accessToken: string;
  refreshToken?: string;
  /** Token validity duration in seconds. */
  expiresIn?: number;
  /** Absolute expiry time as ISO 8601 string or epoch milliseconds. */
  expiresAt?: string | number;
  /** Absolute refresh token expiry as ISO 8601 string or epoch milliseconds. */
  refreshTokenExpiresAt?: string | number;
  /**
   * The id of the account the tokens were issued to, stored beside them so that another tab can tell
   * a sign-in of somebody else from a refresh. See {@link createSessionAccount}.
   */
  accountId?: string;
}

// ── Auth Config ──

/**
 * Configuration for creating an auth instance via {@link createAuth}.
 */
export interface AuthConfig {
  /** One or more authentication schemes to compose. */
  schemes: AuthScheme[];

  /** Token store shared across schemes. */
  store?: TokenStore;

  /** The account this page stands for, told of each sign-in and sign-out. See {@link createSessionAccount}. */
  account?: { hold(accountId: string | null): void };

  /** Called when all refresh attempts fail. */
  onRefreshFailure?: (error: Error) => void;

  /** Maximum retry attempts after 401. Defaults to `1`. */
  maxRetries?: number;

  /** Custom 401 detection predicate. Defaults to duck-typing `error.status === 401`. */
  is401?: (error: unknown) => boolean;

  /** Validates a stored access token on rehydration. Return `true` if valid. */
  onRehydrate?: (accessToken: string) => Promise<boolean>;

  /** Returns additional headers to merge into every authenticated request. */
  globalHeaders?: () => Promise<Record<string, string>> | Record<string, string>;

  /** Base fetch function to wrap with auth headers. Defaults to defaultFetch. */
  fetchFn?: FetchFn;
}

// ── Auth Instance ──

/**
 * Reactive auth instance returned by {@link createAuth}.
 *
 * Provides a `fetchFn` compatible with `defineApi` that automatically
 * injects auth headers, handles 401 retries, and manages token refresh.
 */
export interface AuthInstance {
  /** Authenticated fetch function for use with `defineApi`. */
  fetchFn: FetchFn;

  /** Returns true if any scheme reports valid credentials. */
  isAuthenticated(): boolean;

  /** Returns the current access token from the store, or `null`. */
  getAccessToken(): string | null;

  /** Stores a token pair and notifies subscribers. */
  setTokens(tokens: TokenPair): void;

  /** Clears all auth state and notifies subscribers. */
  clear(): void;

  /**
   * Subscribes to auth state changes.
   * @returns An unsubscribe function.
   */
  subscribe(listener: () => void): () => void;

  /** Rehydrates auth state from storage, optionally validating with the server. */
  rehydrate(): Promise<void>;

  /** Returns the current user object, or `null` if not set. */
  getUser<TUser = unknown>(): TUser | null;

  /** Sets the current user object and notifies subscribers. */
  setUser<TUser = unknown>(user: TUser | null): void;
}

// ── Scheme Options ──

/**
 * Options for {@link bearerScheme}.
 */
export interface BearerSchemeOptions {
  /** Token store for persisting access and refresh tokens. */
  store: TokenStore;

  /**
   * Static token string or function returning the current access token.
   * If a function, called on each request.
   */
  token: string | (() => string | null);

  /** Optional refresh configuration. */
  refresh?: {
    /** Async function that returns a fresh token pair. */
    refreshFn: () => Promise<TokenPair>;

    /** Seconds before expiry to trigger proactive refresh. */
    refreshBeforeExpiry?: number;

    /** Enable background timer-based auto refresh. Defaults to `false`. */
    autoSchedule?: boolean;

    /** Minimum interval between scheduled refreshes in seconds. Defaults to `30`. */
    minIntervalSeconds?: number;

    /**
     * Called when a scheduled background refresh is refused. A refresh that never reached the
     * issuer (a `TypeError` from `fetch`: offline, a laptop waking up), or that it answered with
     * 408, 429 or a 5xx, is retried after `minIntervalSeconds` instead, since the session itself
     * may still be alive.
     */
    onScheduledRefreshFailed?: (error: unknown) => void;

    /**
     * Makes the background refresh activity-aware: a scheduled refresh runs only when the user was
     * active since the tokens were last stored, and otherwise waits for the next activity. An idle
     * page then lets the issuer's idle timeout end the session, and an active one never meets it.
     */
    activity?: ActivitySource;

    /** Lock that serialises refreshes across tabs. Defaults to the Web Locks API where present. */
    lock?: RefreshLock;

    /** Lock name, unique per token store. Without it, refreshes are serialised within the tab only. */
    lockName?: string;
  };
}

/**
 * Options for {@link apiKeyScheme}.
 */
export interface ApiKeySchemeOptions {
  /** Where to place the API key. */
  in: "header" | "query";

  /** Header name or query parameter name (e.g., `"X-API-Key"`). */
  name: string;

  /** Static key string or function returning the current key. */
  key: string | (() => string | null);
}

/**
 * Options for {@link oauth2Scheme}.
 */
export interface OAuth2SchemeOptions {
  /** Token store for persisting OAuth2 tokens. */
  store: TokenStore;

  /** URL of the token endpoint. */
  tokenEndpoint: string;

  /** OAuth2 client ID. */
  clientId: string;

  /** OAuth2 client secret (optional for public clients). */
  clientSecret?: string;

  /** Requested scopes. */
  scopes?: string[];

  /** Additional headers for the token endpoint request. */
  tokenEndpointHeaders?: Record<string, string>;

  /** Additional body parameters for the token endpoint request. */
  tokenEndpointBody?: Record<string, string>;
}

/**
 * Options for {@link customScheme}.
 */
export interface CustomSchemeOptions {
  /** Unique name for this custom scheme. */
  name: string;

  /** Returns headers to attach to each request. */
  getHeaders: () => Promise<Record<string, string>>;

  /** Optional refresh logic. */
  refresh?: () => Promise<void>;

  /** Returns whether credentials are currently valid. */
  isAuthenticated: () => boolean;

  /** Clears all stored credentials. */
  clear: () => void;
}
