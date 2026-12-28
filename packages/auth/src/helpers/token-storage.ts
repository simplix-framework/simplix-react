import type { TokenPair, TokenStore } from "../types.js";

export const ACCESS_TOKEN_KEY = "access_token";
export const REFRESH_TOKEN_KEY = "refresh_token";
export const EXPIRES_AT_KEY = "expires_at";
export const REFRESH_EXPIRES_AT_KEY = "refresh_expires_at";
/** The account the stored tokens were issued to, where the sign-in named it. */
export const ACCOUNT_KEY = "account_id";

function resolveExpiresAt(value: string | number): number {
  return typeof value === "string" ? new Date(value).getTime() : value;
}

/**
 * Stores an access/refresh token pair and optional expiry into the given store.
 *
 * @param store - The token store to write to.
 * @param pair - The token pair to persist.
 */
export function storeTokenPair(store: TokenStore, pair: TokenPair): void {
  // Ahead of the token, so a tab that sees the new token sees whose it is. A refreshed pair names no
  // account and leaves the one that stands.
  if (pair.accountId) {
    store.set(ACCOUNT_KEY, pair.accountId);
  }

  store.set(ACCESS_TOKEN_KEY, pair.accessToken);

  if (pair.refreshToken) {
    store.set(REFRESH_TOKEN_KEY, pair.refreshToken);
  }

  if (pair.expiresAt) {
    store.set(EXPIRES_AT_KEY, String(resolveExpiresAt(pair.expiresAt)));
  } else if (pair.expiresIn) {
    const expiresAt = Date.now() + pair.expiresIn * 1000;
    store.set(EXPIRES_AT_KEY, String(expiresAt));
  }

  if (pair.refreshTokenExpiresAt) {
    store.set(
      REFRESH_EXPIRES_AT_KEY,
      String(resolveExpiresAt(pair.refreshTokenExpiresAt)),
    );
  }
}
