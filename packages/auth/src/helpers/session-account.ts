import { AuthError } from "../errors.js";
import type { AuthScheme, TokenStore } from "../types.js";
import { ACCESS_TOKEN_KEY, ACCOUNT_KEY } from "./token-storage.js";

/** Options for {@link createSessionAccount}. */
export interface SessionAccountOptions {
  /** The store the tabs of the application share, which holds the tokens and the account they were issued to. */
  store: TokenStore;
  /**
   * Called when the stored tokens turn out to be another account's than the one this page was drawn
   * for. The page is left here, usually by loading it anew. Answer `false` to go on as the new
   * account, for a page that draws nothing of an account; what was asked of the server is then sent.
   */
  onChanged: () => boolean | void;
}

/** The account a page stands for, against the account the stored tokens were issued to. */
export interface SessionAccount {
  /**
   * The page stands for this account from now on: the one that signed in on it, or `null` after it
   * signed out or where the sign-in does not say whose it is.
   */
  hold(accountId: string | null): void;
  /**
   * Names the account of a session that was stored without one, from the first answer of the server
   * that names it. A page that knows its account keeps it.
   */
  settle(accountId: string): void;
  /**
   * Whether the stored tokens are another account's than the page's. The page is told by
   * `onChanged` each time this is found, so what it does there must bear being asked twice.
   */
  check(): boolean;
  /**
   * A scheme that sends nothing for another account: `getHeaders` rejects with an `ACCOUNT_CHANGED`
   * {@link AuthError}, and `clear` forgets the stored account with the tokens.
   */
  guard(scheme: AuthScheme): AuthScheme;
}

/**
 * Keeps one account to one page where the tabs of an application share their tokens. Somebody who
 * signs in in another tab replaces them, and without this the first tab went on: it showed the first
 * person's screens and sent every press under the second one's token.
 *
 * The account's id is stored beside the tokens (`accountId` of the pair a sign-in hands to
 * `setTokens`), ahead of them, so a tab that sees the new token sees whose it is. A refresh leaves it
 * as it stands. Pass the result to {@link createAuth} as `account` and its `guard` around the scheme.
 *
 * @example
 * ```ts
 * const account = createSessionAccount({ store, onChanged: () => location.replace("/") });
 * const auth = createAuth({ schemes: [account.guard(bearerScheme({ store, token }))], store, account });
 * ```
 */
export function createSessionAccount({ store, onChanged }: SessionAccountOptions): SessionAccount {
  let held = store.get(ACCOUNT_KEY);

  function check(): boolean {
    const stored = store.get(ACCOUNT_KEY);
    // With no token stored nobody is signed in, which is the sign-out's to tell and not a change of account.
    if (held === null || stored === held || store.get(ACCESS_TOKEN_KEY) === null) return false;
    if (onChanged() === false) {
      held = stored;
      return false;
    }
    return true;
  }

  return {
    hold(accountId) {
      held = accountId;
    },
    settle(accountId) {
      if (held !== null) return;
      held = accountId;
      // Somebody may have signed in while the answer was on its way: their account stays, and `check` finds it.
      if (store.get(ACCOUNT_KEY) === null) store.set(ACCOUNT_KEY, accountId);
    },
    check,
    guard: (scheme) => ({
      name: scheme.name,
      async getHeaders() {
        const headers = await scheme.getHeaders();
        // Asked after the headers were made: a refresh on the way to them takes its time.
        if (check()) throw new AuthError("ACCOUNT_CHANGED", "Another account signed in on this browser");
        return headers;
      },
      refresh: scheme.refresh ? () => scheme.refresh!() : undefined,
      isAuthenticated: () => scheme.isAuthenticated(),
      clear() {
        // The tokens first: a tab that saw them without their account would take them for somebody else's.
        scheme.clear();
        store.remove(ACCOUNT_KEY);
      },
      tokensChanged: () => scheme.tokensChanged?.(),
    }),
  };
}
