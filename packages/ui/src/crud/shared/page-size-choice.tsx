import { type ReactNode, createContext, useCallback, useContext, useState } from "react";
import { browserStorage, type StorageArea } from "@simplix-react/headless";

/**
 * Where an application keeps how many rows a page of a list holds for a reader.
 *
 * <p>The choice is kept by the size a list starts with and not by the list: a reader who wants fifty
 * rows of one list wants them of the next, while a short list inside a record keeps its own.
 */
export interface PageSizeStore {
  /** The size kept for the lists that start with `startsWith` rows, or nothing. Read while the list renders, so it answers at once. */
  readonly read: (startsWith: number) => number | undefined;
  /** Keeps the size; `undefined` where the reader went back to the one the lists start with. */
  readonly write: (startsWith: number, size: number | undefined) => void;
}

const PageSizeContext = createContext<PageSizeStore | undefined>(undefined);

/** Props for {@link PageSizeProvider}. */
export interface PageSizeProviderProps {
  /** The store. Absent, a list holds the size for as long as it is on screen. Hold one object for one reader. */
  readonly store: PageSizeStore | undefined;
  readonly children?: ReactNode;
}

/** Gives the lists under it the store their readers' choice of a page's size is kept in. */
export function PageSizeProvider({ store, children }: PageSizeProviderProps) {
  return <PageSizeContext.Provider value={store}>{children}</PageSizeContext.Provider>;
}

/** The most rows a kept value may ask of a server, whatever was written into the storage. */
const LARGEST_KEPT = 1000;

/**
 * A store in this browser's local storage, one entry per starting size under `prefix`.
 *
 * <p>Name the prefix after the application and the account, and outside the prefix of its token
 * store: signing out clears every key under that one. An entry that is no size counts as none.
 *
 * @param prefix what the entries are kept under, as `my-app.page-size:<account id>`
 * @param storage the storage to keep them in, when it is not the browser's
 */
export function browserPageSizes(prefix: string, storage: Pick<StorageArea, "getItem" | "setItem" | "removeItem"> | undefined = browserStorage()): PageSizeStore {
  const entry = (startsWith: number) => `${prefix}:${startsWith}`;
  return {
    read: (startsWith) => {
      const kept = Number(storage?.getItem(entry(startsWith)) ?? Number.NaN);
      return Number.isInteger(kept) && kept > 0 && kept <= LARGEST_KEPT ? kept : undefined;
    },
    write: (startsWith, size) => {
      if (size === undefined) storage?.removeItem(entry(startsWith));
      else storage?.setItem(entry(startsWith), String(size));
    },
  };
}

interface HeldPageSize {
  readonly store: PageSizeStore | undefined;
  readonly size: number;
}

const heldBy = (store: PageSizeStore | undefined, startsWith: number): HeldPageSize => ({ store, size: store?.read(startsWith) ?? startsWith });

/**
 * How many rows a page of a list holds, as the reader last chose it for lists that start with
 * `initial` rows, and the way to choose another. The first `initial` a list names is the one it keeps.
 */
export function usePageSizeChoice(initial: number): readonly [number, (size: number) => void] {
  const store = useContext(PageSizeContext);
  const [startsWith] = useState(initial);
  // Read while rendering and not in an effect, so the first request already asks for the reader's size,
  // and again where the store is another one: an account that signed in.
  const [held, setHeld] = useState(() => heldBy(store, startsWith));
  let current = held;
  if (held.store !== store) {
    // Where the store goes away the size on screen stays: it is what the reader is looking at.
    current = store ? heldBy(store, startsWith) : { store, size: held.size };
    setHeld(current);
  }
  const choose = useCallback(
    (size: number) => {
      setHeld({ store, size });
      store?.write(startsWith, size === startsWith ? undefined : size);
    },
    [store, startsWith],
  );
  return [current.size, choose];
}
