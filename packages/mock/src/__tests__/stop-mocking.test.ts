import { afterEach, describe, expect, it, vi } from "vitest";
import { stopMocking } from "../stop-mocking.js";

afterEach(() => vi.unstubAllGlobals());

const worker = { active: { scriptURL: "https://app.example.test/mockServiceWorker.js" }, unregister: async () => true };

describe("stopMocking", () => {
  it("does not stop the start of an app in a browser that refuses the question", async () => {
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistrations: () => Promise.reject(new DOMException("The user denied permission to use Service Worker.", "SecurityError")),
      },
    });
    await expect(stopMocking({ storePrefix: "app:" })).resolves.toBe(false);
  });

  it("drops the tokens under the prefix alone, beside a stale worker", async () => {
    const kept = new Map([["app:access_token", "mock"], ["other", "1"], ["app:refresh_token", "mock"]]);
    vi.stubGlobal("navigator", { serviceWorker: { getRegistrations: async () => [worker], controller: null } });
    vi.stubGlobal("localStorage", {
      get length() {
        return kept.size;
      },
      key: (index: number) => [...kept.keys()][index] ?? null,
      removeItem: (key: string) => void kept.delete(key),
    });
    await expect(stopMocking({ storePrefix: "app:" })).resolves.toBe(false);
    expect([...kept.keys()]).toEqual(["other"]);
  });
});
