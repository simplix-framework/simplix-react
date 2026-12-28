/** Which of the browser's two storages: `local`, kept on this machine, or `session`, kept for this tab. */
export type BrowserStorageKind = "local" | "session";

/** The calls of the Web Storage API, so a product or a test can hand in a storage of its own. */
export interface StorageArea {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const GLOBAL_NAME = { local: "localStorage", session: "sessionStorage" } as const;
const PROBE_KEY = "simplix:storage-probe";

/** What a refused write kept, per storage, until the page is left. One map per storage, so two stores over one key read one value. */
const held: Record<BrowserStorageKind, Map<string, string>> = { local: new Map(), session: new Map() };

/** The answer of {@link storageRefused}, asked once per page: a browser applies the setting when it loads one. */
const refused: Partial<Record<BrowserStorageKind, boolean>> = {};

/**
 * A page, and not a server render or a native app: the one place values may be held in memory. A
 * server's memory is shared by the requests it answers, and would hand one reader's sign-in to the
 * next.
 */
const inPage = (): boolean => typeof document !== "undefined";

/**
 * The browser's own object, or undefined.
 *
 * `localStorage` is a getter of the window. In a browser told to block site data ("block all
 * cookies", some in-app browsers) reading the name throws a `SecurityError`, `typeof localStorage`
 * included, so the name is spelled inside this `try` and nowhere else.
 */
function ask(kind: BrowserStorageKind): StorageArea | undefined {
  try {
    return (globalThis as { localStorage?: StorageArea; sessionStorage?: StorageArea })[GLOBAL_NAME[kind]] ?? undefined;
  } catch {
    return undefined;
  }
}

/** Runs one call of a storage; a call the browser refuses answers `otherwise`. */
function attempt<T>(call: () => T, otherwise: T): T {
  try {
    return call();
  } catch {
    return otherwise;
  }
}

/** The browser's storage behind calls that never throw. One object per storage, so a hook may name it in its dependencies. */
const quiet = (kind: BrowserStorageKind): StorageArea => ({
  get length() {
    return attempt(() => ask(kind)?.length ?? 0, 0);
  },
  key: (index) => attempt(() => ask(kind)?.key(index) ?? null, null),
  getItem: (key) => attempt(() => ask(kind)?.getItem(key) ?? null, null),
  setItem: (key, value) => attempt(() => ask(kind)?.setItem(key, value), undefined),
  removeItem: (key) => attempt(() => ask(kind)?.removeItem(key), undefined),
});

const QUIET: Record<BrowserStorageKind, StorageArea> = { local: quiet("local"), session: quiet("session") };

/**
 * The browser's storage for something the page can do without: a preference, a column width, a
 * folded panel. Undefined where there is none (a server render, a native app) or where the browser
 * refuses to hand it out, and no call on it throws: a refused read answers `null` and a refused
 * write keeps nothing, so the choice lasts as long as the state that holds it.
 *
 * What a reader cannot do without (a sign-in) goes through {@link pageStorage}.
 *
 * @param kind - `local` (the default) or `session`
 * @returns the storage, the same object on every call, or undefined
 */
export function browserStorage(kind: BrowserStorageKind = "local"): StorageArea | undefined {
  return ask(kind) ? QUIET[kind] : undefined;
}

/** The browser's storage with what it refuses held in memory. */
const holding = (kind: BrowserStorageKind): StorageArea => {
  const kept = QUIET[kind];
  const memory = held[kind];
  /** Every key a reader of this storage can read: the kept ones first, then the held ones. */
  const keys = (): string[] => {
    const all = Array.from({ length: kept.length }, (_, index) => kept.key(index));
    return [...all.filter((key): key is string => key !== null && !memory.has(key)), ...memory.keys()];
  };
  return {
    get length() {
      return keys().length;
    },
    key: (index) => keys()[index] ?? null,
    getItem: (key) => memory.get(key) ?? kept.getItem(key),
    setItem(key, value) {
      const written = attempt(() => {
        const area = ask(kind);
        area?.setItem(key, value);
        return area !== undefined;
      }, false);
      if (written) {
        memory.delete(key);
        return;
      }
      // The value kept before this one would come back after a reload as if it were the last.
      kept.removeItem(key);
      if (!inPage()) return;
      memory.set(key, value);
      refused[kind] = true;
    },
    removeItem(key) {
      memory.delete(key);
      kept.removeItem(key);
    },
  };
};

const HOLDING: Record<BrowserStorageKind, StorageArea> = { local: holding("local"), session: holding("session") };

/**
 * The browser's storage for something the page cannot do without, which is a sign-in: a value the
 * browser refuses to keep is held in memory until the page is left or reloaded, so the reader goes
 * on working and signs in again after a reload. {@link storageRefused} says when that is the case,
 * so an application can tell its reader.
 *
 * No call throws. Outside a page (a server render, a native app) nothing is held in memory: what
 * the storage refuses there is not kept.
 *
 * @param kind - `local` (the default) or `session`
 * @returns the storage, the same object on every call, so every caller of one kind reads the same values
 */
export function pageStorage(kind: BrowserStorageKind = "local"): StorageArea {
  return HOLDING[kind];
}

/**
 * Whether the browser refuses to keep what this page writes: it blocks site data, hands out no
 * storage, or refuses the write (a full storage reads the same). A sign-in then lasts until the
 * page is reloaded, which an application says to its reader where it matters.
 *
 * False outside a page (a server render, a native app), where no browser was asked. Asked once per
 * page with a probe write, and true from the first write {@link pageStorage} had to hold in memory.
 *
 * @param kind - `local` (the default) or `session`
 */
export function storageRefused(kind: BrowserStorageKind = "local"): boolean {
  if (!inPage()) return false;
  refused[kind] ??= !attempt(() => {
    const area = ask(kind);
    if (!area) return false;
    area.setItem(PROBE_KEY, "1");
    area.removeItem(PROBE_KEY);
    return true;
  }, false);
  return refused[kind] === true;
}
