// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Auth = typeof import("../index.js");

function refuseReading() {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    vi.spyOn(globalThis, name, "get").mockImplementation(() => {
      throw new DOMException("Access is denied for this document.", "SecurityError");
    });
  }
}

function refuseWriting() {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  });
}

let auth: Auth;

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  vi.resetModules();
  auth = await import("../index.js");
});

afterEach(() => vi.restoreAllMocks());

describe.each([
  ["reading the storage throws", refuseReading],
  ["every write is refused", refuseWriting],
])("a sign-in where %s", (_, refuse) => {
  it("is held for the life of the page by the two web stores", () => {
    refuse();
    for (const create of [auth.localStorageStore, auth.sessionStorageStore]) {
      const store = create("app:");
      store.set("access_token", "abc");
      expect(store.get("access_token")).toBe("abc");
      // Another part of the page that opened the same store reads the same sign-in.
      expect(create("app:").get("access_token")).toBe("abc");
      expect(create("other:").get("access_token")).toBeNull();
      store.clear();
      expect(create("app:").get("access_token")).toBeNull();
    }
    expect(auth.storageRefused()).toBe(true);
    expect(auth.storageRefused("session")).toBe(true);
  });

  it("is held by the store that answers to stay-signed-in, whatever was chosen", () => {
    refuse();
    const { rememberMeStore, setRemembered, isRemembered } = auth.createRememberMe("app");
    for (const remember of [true, false]) {
      setRemembered(remember);
      expect(isRemembered()).toBe(false);
      const store = rememberMeStore("app:");
      store.set("access_token", "abc");
      expect(store.get("access_token")).toBe("abc");
      store.clear();
      expect(store.get("access_token")).toBeNull();
    }
  });

  it("does not leave for an issuer whose answer could not be matched on the way back", async () => {
    refuse();
    const navigate = vi.fn();
    const client = auth.createOidcClient({
      issuer: "https://id.example.test",
      clientId: "app",
      redirectUri: "https://app.example.test/callback",
      navigate,
      fetchFn: async () =>
        new Response(JSON.stringify({ authorization_endpoint: "https://id.example.test/auth", token_endpoint: "https://id.example.test/token" })),
    });
    await expect(client.signIn()).rejects.toMatchObject({ code: "SIGN_IN_FAILED", signInFailure: "storage-refused" });
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("a sign-in where the storage works", () => {
  it("is kept by the browser and nothing is said to be refused", () => {
    auth.localStorageStore("app:").set("access_token", "abc");
    auth.sessionStorageStore("app:").set("access_token", "def");
    expect(localStorage.getItem("app:access_token")).toBe("abc");
    expect(sessionStorage.getItem("app:access_token")).toBe("def");
    expect(auth.storageRefused()).toBe(false);
  });
});

describe("the refresh lock where the browser refuses it", () => {
  const pair = { accessToken: "new", refreshToken: "r2" };

  it("refreshes without the lock, which refused before it ran anything", async () => {
    const request = vi.fn(() => Promise.reject(new DOMException("Access to the Locks API is denied in this context.", "SecurityError")));
    vi.stubGlobal("navigator", { locks: { request } });
    vi.resetModules();
    auth = await import("../index.js");
    const store = auth.memoryStore();
    const refreshFn = vi.fn(async () => pair);
    const scheme = auth.bearerScheme({ store, token: () => store.get("access_token"), refresh: { refreshFn, lockName: "app" } });
    await scheme.refresh?.();
    expect(request).toHaveBeenCalledOnce();
    expect(refreshFn).toHaveBeenCalledOnce();
    expect(store.get("access_token")).toBe("new");
    vi.unstubAllGlobals();
  });

  it("does not refresh twice when the refresh itself failed under the lock", async () => {
    vi.stubGlobal("navigator", { locks: { request: (_name: string, run: () => Promise<unknown>) => run() } });
    vi.resetModules();
    auth = await import("../index.js");
    const store = auth.memoryStore();
    const refreshFn = vi.fn(async () => {
      throw new Error("refused");
    });
    const scheme = auth.bearerScheme({ store, token: () => store.get("access_token"), refresh: { refreshFn, lockName: "app" } });
    await expect(scheme.refresh?.()).rejects.toBeDefined();
    expect(refreshFn).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});
