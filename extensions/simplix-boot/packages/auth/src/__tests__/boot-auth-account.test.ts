import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStore, type TokenStore } from "@simplix-react/auth";

import { createBootAuth } from "../boot-auth.js";
import { wrapEnvelope } from "../envelope.js";

/** The server: it issues a token named by who signed in, and says of a token whose it is. */
function server({ userInfo = true }: { userInfo?: boolean } = {}) {
  const sent: string[] = [];
  const fetchFn = vi.fn(async (path: string, options?: RequestInit) => {
    const headers = (options?.headers ?? {}) as Record<string, string>;
    const soon = new Date(Date.now() + 3_600_000).toISOString();
    if (path.endsWith("/auth/token/issue")) {
      const name = atob((headers.Authorization ?? "").replace("Basic ", "")).split(":")[0]!;
      return { accessToken: `token-${name}`, refreshToken: `refresh-${name}`, accessTokenExpiry: soon, refreshTokenExpiry: soon };
    }
    const name = (headers.Authorization ?? "").replace("Bearer token-", "");
    if (path.endsWith("/me")) {
      if (!userInfo) throw new TypeError("Failed to fetch");
      return wrapEnvelope({ userId: `id-${name}` });
    }
    sent.push(`${path} as ${name}`);
    return wrapEnvelope(null);
  });
  return { fetchFn, sent };
}

function tab(store: TokenStore, api: ReturnType<typeof server>, onAccountChanged: () => boolean | void = vi.fn()) {
  const onExternalLogout = vi.fn();
  const boot = createBootAuth({
    store,
    storePrefix: "t:",
    userInfoEndpoint: "/me",
    fetchFn: api.fetchFn as never,
    autoSchedule: false,
    activityAware: false,
    accountIdOf: (me) => (me as { userId?: string }).userId,
    onAccountChanged,
    onExternalLogout,
  });
  const signIn = async (name: string) => boot.auth.setTokens(await boot.authClient.loginFn(name, "secret"));
  return { ...boot, signIn, onAccountChanged, onExternalLogout };
}

/** What the browser tells the other tabs once a tab stored or removed the token. */
const tellTabs = (newValue: string | null) => browser.dispatchEvent(Object.assign(new Event("storage"), { key: "t:access_token", newValue }));

let browser = new EventTarget();

describe("createBootAuth with accountIdOf", () => {
  let store: TokenStore;
  beforeEach(() => {
    store = memoryStore();
    // A window and a document as far as the tabs listen to them.
    browser = new EventTarget();
    vi.stubGlobal("window", browser);
    vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks the server whose tokens the sign-in was issued, and keeps the id with them", async () => {
    const first = tab(store, server());
    await first.signIn("anna");
    expect(store.get("account_id")).toBe("id-anna");
  });

  it("leaves the page once another tab signs in as somebody else, and sends nothing in between", async () => {
    const api = server();
    const first = tab(store, api);
    await first.signIn("anna");
    await tab(store, api).signIn("boris");

    await expect(first.bootMutator("/calls/1/answer", { method: "POST" })).rejects.toMatchObject({ code: "ACCOUNT_CHANGED" });
    expect(first.getToken()).toBeNull();
    expect(api.sent).toEqual([]);
    tellTabs("token-boris");
    expect(first.onAccountChanged).toHaveBeenCalled();
    expect(first.onExternalLogout).not.toHaveBeenCalled();
  });

  it("says nothing of a refresh, nor of the same account signing in again", async () => {
    const api = server();
    const first = tab(store, api);
    await first.signIn("anna");
    store.set("access_token", "token-anna");
    tellTabs("token-anna");
    await tab(store, api).signIn("anna");
    tellTabs("token-anna");
    await first.bootMutator("/visits", { method: "GET" });
    expect(api.sent).toEqual(["/visits as anna"]);
    expect(first.onAccountChanged).not.toHaveBeenCalled();
  });

  it("tells a sign-out elsewhere as before, and does not sign out who came after it", async () => {
    const api = server();
    const first = tab(store, api);
    await first.signIn("anna");
    store.clear();
    tellTabs(null);
    expect(first.onExternalLogout).toHaveBeenCalledOnce();

    await first.signIn("anna");
    store.clear();
    await tab(store, api).signIn("boris");
    // The news of the sign-out comes late, as to a tab the browser had frozen.
    tellTabs(null);
    expect(store.get("access_token")).toBe("token-boris");
    expect(first.onAccountChanged).toHaveBeenCalled();
    expect(first.onExternalLogout).toHaveBeenCalledOnce();
  });

  it("stands with a sign-in whose account could not be read, and is told it by the page's first read", async () => {
    const first = tab(store, server({ userInfo: false }));
    await first.signIn("anna");
    expect(store.get("account_id")).toBeNull();
    first.settleAccount("id-anna");
    expect(store.get("account_id")).toBe("id-anna");
    await tab(store, server()).signIn("boris");
    expect(first.getToken()).toBeNull();
  });

  it("does not clear the next person's tokens when a refresh of the account before is refused", async () => {
    const api = server();
    const first = tab(store, api);
    await first.signIn("anna");
    const refused = Object.assign(new Error("HTTP 401"), { status: 401 });
    let refuse: () => void = () => undefined;
    api.fetchFn.mockImplementationOnce(() => new Promise((_resolve, reject) => (refuse = () => reject(refused))));
    const asked = first.bootMutator("/visits", { method: "GET" });
    await vi.waitFor(() => expect(api.fetchFn).toHaveBeenCalledWith("/visits", expect.anything()));

    await tab(store, api).signIn("boris");
    api.fetchFn.mockRejectedValue(refused);
    refuse();
    await expect(asked).rejects.toBeDefined();
    expect(store.get("access_token")).toBe("token-boris");
  });
});

describe("createBootAuth without accountIdOf", () => {
  it("takes every changed token for a refresh and asks for no account", async () => {
    const store = memoryStore();
    const api = server();
    const boot = createBootAuth({ store, storePrefix: "t:", fetchFn: api.fetchFn as never, autoSchedule: false, activityAware: false, crossTabSync: false });
    expect(await boot.authClient.loginFn("anna", "secret")).not.toHaveProperty("accountId");
    expect(api.fetchFn).toHaveBeenCalledOnce();
  });
});
