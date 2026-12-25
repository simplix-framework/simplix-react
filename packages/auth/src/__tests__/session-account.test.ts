// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAuth } from "../create-auth.js";
import { createCrossTabSync } from "../helpers/cross-tab-sync.js";
import { createSessionAccount } from "../helpers/session-account.js";
import { bearerScheme } from "../schemes/bearer-scheme.js";
import { memoryStore } from "../stores/memory-store.js";
import type { TokenPair, TokenStore } from "../types.js";

/** One tab of an application: its own account and schemes over the store every tab shares. */
function tab(store: TokenStore, { onChanged = vi.fn(), refreshFn }: { onChanged?: () => boolean | void; refreshFn?: () => Promise<TokenPair> } = {}) {
  const sent: (string | undefined)[] = [];
  const account = createSessionAccount({ store, onChanged });
  const scheme = account.guard(bearerScheme({ store, token: () => store.get("access_token"), refresh: refreshFn ? { refreshFn } : undefined }));
  const auth = createAuth({
    schemes: [scheme],
    store,
    account,
    fetchFn: (async (_path: string, options?: RequestInit) => {
      sent.push((options?.headers as Record<string, string>)?.Authorization);
      return {};
    }) as never,
  });
  return { account, scheme, auth, sent, onChanged };
}

const ANNA = { accessToken: "token-anna", refreshToken: "refresh-anna", accountId: "anna" };
const BORIS = { accessToken: "token-boris", refreshToken: "refresh-boris", accountId: "boris" };

describe("createSessionAccount", () => {
  let store: TokenStore;
  beforeEach(() => {
    store = memoryStore();
  });

  it("sends nothing under the tokens of somebody who signed in in another tab", async () => {
    const first = tab(store);
    first.auth.setTokens(ANNA);
    await first.auth.fetchFn("/visits");
    tab(store).auth.setTokens(BORIS);

    await expect(first.auth.fetchFn("/calls/1/answer", { method: "POST" })).rejects.toMatchObject({ code: "ACCOUNT_CHANGED" });
    expect(first.sent).toEqual(["Bearer token-anna"]);
    expect(first.onChanged).toHaveBeenCalledOnce();
  });

  it("goes on under the tokens another tab refreshed, and under a new sign-in of the same account", async () => {
    const first = tab(store);
    first.auth.setTokens(ANNA);
    const second = tab(store, { refreshFn: async () => ({ accessToken: "token-anna-2", refreshToken: "refresh-anna-2" }) });
    await second.scheme.refresh?.();
    await first.auth.fetchFn("/visits");
    second.auth.setTokens({ ...ANNA, accessToken: "token-anna-3" });
    await first.auth.fetchFn("/visits");
    expect(first.sent).toEqual(["Bearer token-anna-2", "Bearer token-anna-3"]);
    expect(first.onChanged).not.toHaveBeenCalled();
  });

  it("takes a page loaded with the tokens for the account they were issued to", async () => {
    tab(store).auth.setTokens(ANNA);
    const reloaded = tab(store);
    tab(store).auth.setTokens(BORIS);
    await expect(reloaded.auth.fetchFn("/visits")).rejects.toMatchObject({ code: "ACCOUNT_CHANGED" });
  });

  it("finds a sign-in that does not say whose it is, too", () => {
    const first = tab(store);
    first.auth.setTokens(ANNA);
    tab(store).auth.setTokens({ accessToken: "token-unknown" });
    expect(store.get("account_id")).toBeNull();
    expect(first.account.check()).toBe(true);
  });

  it("leaves a sign-out to be told as one, and stands for the next account after it", () => {
    const first = tab(store);
    first.auth.setTokens(ANNA);
    tab(store).auth.clear();
    expect(first.account.check()).toBe(false);
    first.auth.clear();
    expect(store.get("account_id")).toBeNull();
    first.auth.setTokens(BORIS);
    expect(first.account.check()).toBe(false);
    expect(first.onChanged).not.toHaveBeenCalled();
  });

  it("keeps the page's account when its tokens are cleared without a sign-out, so whoever signs in next is judged by it", () => {
    const first = tab(store);
    first.auth.setTokens(ANNA);
    first.scheme.clear();
    expect(first.account.check()).toBe(false);
    tab(store).auth.setTokens(ANNA);
    expect(first.account.check()).toBe(false);
    tab(store).auth.setTokens(BORIS);
    expect(first.account.check()).toBe(true);
  });

  it("names the account of a session stored without one from the first answer that does", () => {
    store.set("access_token", "token-old");
    const first = tab(store);
    first.account.settle("anna");
    expect(store.get("account_id")).toBe("anna");
    // An answer read later names nobody else.
    first.account.settle("boris");
    expect(store.get("account_id")).toBe("anna");
    tab(store).auth.setTokens(BORIS);
    expect(first.account.check()).toBe(true);
  });

  it("finds the account that signed in while the first answer was on its way", () => {
    store.set("access_token", "token-old");
    const first = tab(store);
    tab(store).auth.setTokens(BORIS);
    first.account.settle("anna");
    expect(store.get("account_id")).toBe("boris");
    expect(first.account.check()).toBe(true);
  });

  it("goes on as the new account where the page says that it draws nothing of the old one", async () => {
    const first = tab(store, { onChanged: () => false });
    first.auth.setTokens(ANNA);
    tab(store).auth.setTokens(BORIS);
    await first.auth.fetchFn("/links/check");
    expect(first.sent).toEqual(["Bearer token-boris"]);
  });

  it("stores the account ahead of the token, so no tab sees a token without whose it is", () => {
    const written: string[] = [];
    const watched: TokenStore = { ...store, set: (key, value) => (written.push(key), store.set(key, value)) };
    tab(watched).auth.setTokens(ANNA);
    expect(written.indexOf("account_id")).toBeLessThan(written.indexOf("access_token"));
  });
});

describe("a refresh that ends after the session did", () => {
  it("stores nothing over the tokens of whoever signed in meanwhile, nor after a sign-out", async () => {
    for (const next of [BORIS, null]) {
      const store = memoryStore();
      let answer: (pair: TokenPair) => void = () => undefined;
      const first = tab(store, { refreshFn: () => new Promise((resolve) => (answer = resolve)) });
      first.auth.setTokens(ANNA);
      const refreshing = first.scheme.refresh?.();
      await Promise.resolve();
      const other = tab(store);
      if (next) other.auth.setTokens(next);
      else other.auth.clear();
      answer({ accessToken: "token-anna-late", refreshToken: "refresh-anna-late" });
      await refreshing;
      expect(store.get("access_token")).toBe(next?.accessToken ?? null);
    }
  });
});

describe("a tab that comes back into sight", () => {
  it("is asked, since a frozen tab is not told what was stored meanwhile", () => {
    const onWake = vi.fn();
    const sync = createCrossTabSync({ storageKey: "access_token", onExternalLogout: vi.fn(), onExternalTokenUpdate: vi.fn(), onWake });
    sync.start();
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(onWake).not.toHaveBeenCalled();
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(onWake).toHaveBeenCalledOnce();
    sync.stop();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(onWake).toHaveBeenCalledOnce();
    visibility.mockRestore();
  });
});
