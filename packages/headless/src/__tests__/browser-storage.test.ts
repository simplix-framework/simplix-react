// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Module = typeof import("../browser-storage");
type GlobalName = "localStorage" | "sessionStorage";

/** A window whose storage is a getter that throws, as a browser told to block site data hands it out. */
function refuseReading(name: GlobalName) {
  vi.spyOn(globalThis, name, "get").mockImplementation(() => {
    throw new DOMException("Access is denied for this document.", "SecurityError");
  });
}

/** A storage that is handed out, reads, and refuses every write (a full one, an old private window). */
function refuseWriting() {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  });
}

/** The module fresh, since what a page holds in memory and the answer it was given last for the page. */
let storage: Module;

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  vi.resetModules();
  storage = await import("../browser-storage");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("browserStorage", () => {
  it("reads and writes the browser's storage of the kind asked for", () => {
    storage.browserStorage()?.setItem("a", "1");
    storage.browserStorage("session")?.setItem("b", "2");
    expect(localStorage.getItem("a")).toBe("1");
    expect(sessionStorage.getItem("b")).toBe("2");
    expect(storage.browserStorage()?.getItem("a")).toBe("1");
    expect(storage.browserStorage()?.length).toBe(1);
    expect(storage.browserStorage()?.key(0)).toBe("a");
    storage.browserStorage()?.removeItem("a");
    expect(localStorage.getItem("a")).toBeNull();
  });

  it("answers one object, which a hook can name in its dependencies", () => {
    expect(storage.browserStorage()).toBe(storage.browserStorage());
    expect(storage.pageStorage("session")).toBe(storage.pageStorage("session"));
  });

  it("answers undefined where reading the name itself throws", () => {
    refuseReading("localStorage");
    expect(storage.browserStorage()).toBeUndefined();
    expect(storage.browserStorage("session")).toBeDefined();
  });

  it("answers undefined where the browser hands out null", () => {
    vi.spyOn(globalThis, "localStorage", "get").mockReturnValue(null as unknown as Storage);
    expect(storage.browserStorage()).toBeUndefined();
  });

  it("keeps nothing and does not throw where the write is refused", () => {
    refuseWriting();
    const area = storage.browserStorage();
    expect(() => area?.setItem("a", "1")).not.toThrow();
    expect(area?.getItem("a")).toBeNull();
  });
});

describe("pageStorage", () => {
  it("keeps in the browser's storage and holds nothing of its own while that works", () => {
    const area = storage.pageStorage();
    area.setItem("a", "1");
    expect(localStorage.getItem("a")).toBe("1");
    localStorage.removeItem("a");
    expect(area.getItem("a")).toBeNull();
  });

  it.each([
    ["the name cannot be read", () => refuseReading("localStorage")],
    ["the write is refused", refuseWriting],
  ])("holds the value for the page where %s, and every reader of the storage sees it", (_, refuse) => {
    refuse();
    storage.pageStorage().setItem("token", "abc");
    const other = storage.pageStorage();
    expect(other.getItem("token")).toBe("abc");
    expect(other.length).toBe(1);
    expect(other.key(0)).toBe("token");
    expect(storage.pageStorage("session").getItem("token")).toBeNull();
    other.removeItem("token");
    expect(storage.pageStorage().getItem("token")).toBeNull();
  });

  it("does not leave the value kept before a refused write to come back after a reload", () => {
    localStorage.setItem("token", "old");
    refuseWriting();
    const area = storage.pageStorage();
    area.setItem("token", "new");
    expect(area.getItem("token")).toBe("new");
    expect(area.length).toBe(1);
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("holds nothing outside a page, whose memory several readers would share", () => {
    refuseReading("localStorage");
    vi.stubGlobal("document", undefined);
    storage.pageStorage().setItem("token", "abc");
    expect(storage.pageStorage().getItem("token")).toBeNull();
  });
});

describe("storageRefused", () => {
  it("is false where the storage keeps what is written, and leaves nothing behind", () => {
    expect(storage.storageRefused()).toBe(false);
    expect(storage.storageRefused("session")).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it("is true where the name cannot be read, for that storage alone", () => {
    refuseReading("sessionStorage");
    expect(storage.storageRefused("session")).toBe(true);
    expect(storage.storageRefused()).toBe(false);
  });

  it("is true where the write is refused", () => {
    refuseWriting();
    expect(storage.storageRefused()).toBe(true);
  });

  it("turns true when a write had to be held in memory after the first answer", () => {
    expect(storage.storageRefused()).toBe(false);
    refuseWriting();
    storage.pageStorage().setItem("token", "abc");
    expect(storage.storageRefused()).toBe(true);
  });

  it("is false outside a page, where no browser was asked", () => {
    vi.stubGlobal("document", undefined);
    refuseReading("localStorage");
    expect(storage.storageRefused()).toBe(false);
  });
});
