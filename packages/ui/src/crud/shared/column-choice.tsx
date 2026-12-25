import { type Dispatch, type ReactNode, type SetStateAction, createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { browserStorage, type StorageArea } from "@simplix-react/headless";

/**
 * What a reader changed in a list's columns, against the look the list has by itself.
 *
 * <p>The changes and not the set of columns drawn: a column added to the list later is then drawn
 * as its screen meant it, and a column taken out of the list leaves a name nothing reads.
 */
export interface ColumnChoice {
  /** The columns the reader switched off. */
  readonly hidden: readonly string[];
  /**
   * The columns the reader switched on that the list's width had dropped, each with the width the
   * list had then. In a list much narrower than that (the same list beside an open record) the width
   * decides again: the reader asked for the column where there was a place to read it.
   */
  readonly shown: Readonly<Record<string, number>>;
}

/**
 * How much narrower than where a column was asked for a list may be and still draw it: a scrollbar
 * that came, a window dragged a little.
 */
const ASKED_SLACK = 0.9;

/** Whether a column asked for in a list `askedAt` wide is drawn in one that is `width` wide. */
export function drawnWhereAsked(askedAt: number | undefined, width: number): boolean {
  return askedAt !== undefined && width >= askedAt * ASKED_SLACK;
}

/** Where an application keeps what its readers changed in the columns of its lists. */
export interface ColumnChoiceStore {
  /** The changes kept for one list, or nothing where none are. Read while the list renders, so it answers at once. */
  readonly read: (listKey: string) => ColumnChoice | undefined;
  /** Keeps the changes of one list; `undefined` where the reader took the list's first look back. */
  readonly write: (listKey: string, choice: ColumnChoice | undefined) => void;
}

const ColumnChoiceContext = createContext<ColumnChoiceStore | undefined>(undefined);

/** Props for {@link ColumnChoiceProvider}. */
export interface ColumnChoiceProviderProps {
  /**
   * The store. Absent (the account it belongs to is not known yet, or the application keeps
   * nothing), a list holds the changes for as long as it is on screen. Hold one object for one
   * reader: every list reads its changes again when another store is given.
   */
  readonly store: ColumnChoiceStore | undefined;
  readonly children?: ReactNode;
}

/**
 * Gives the lists under it the store their readers' choice of columns is kept in. A list takes part
 * by naming itself with `listKey`; one without a name holds the choice in state alone.
 */
export function ColumnChoiceProvider({ store, children }: ColumnChoiceProviderProps) {
  return <ColumnChoiceContext.Provider value={store}>{children}</ColumnChoiceContext.Provider>;
}

/** The names a kept value holds, whatever else stands beside them. */
function names(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : [];
}

/** The widths a kept value holds by column, whatever else stands beside them. */
function widths(value: unknown): Record<string, number> {
  if (typeof value !== "object" || value === null) return {};
  return Object.fromEntries(Object.entries(value).filter((one): one is [string, number] => typeof one[1] === "number"));
}

/**
 * A store in this browser's local storage, one entry per list under `prefix`.
 *
 * <p>Name the prefix after the application and the account, and outside the prefix of its token
 * store: signing out clears every key under that one. An entry that cannot be read counts as none,
 * and where the browser refuses the storage a choice lasts as long as the list is on screen.
 *
 * @param prefix what the entries are kept under, as `my-app.columns:<account id>`
 * @param storage the storage to keep them in, when it is not the browser's
 */
export function browserColumnChoices(prefix: string, storage: Pick<StorageArea, "getItem" | "setItem" | "removeItem"> | undefined = browserStorage()): ColumnChoiceStore {
  const entry = (listKey: string) => `${prefix}:${listKey}`;
  return {
    read: (listKey) => {
      const raw = storage?.getItem(entry(listKey));
      if (!raw) return undefined;
      try {
        const kept = JSON.parse(raw) as { hidden?: unknown; shown?: unknown } | null;
        return { hidden: names(kept?.hidden), shown: widths(kept?.shown) };
      } catch {
        /* the entry is not JSON: the list's own look stands */
        return undefined;
      }
    },
    write: (listKey, choice) => {
      if (choice) storage?.setItem(entry(listKey), JSON.stringify(choice));
      else storage?.removeItem(entry(listKey));
    },
  };
}

interface HeldChoice {
  readonly store: ColumnChoiceStore | undefined;
  readonly listKey: string | undefined;
  readonly hidden: Set<string>;
  readonly shown: ReadonlyMap<string, number>;
}

function heldBy(store: ColumnChoiceStore | undefined, listKey: string | undefined): HeldChoice {
  const kept = listKey === undefined ? undefined : store?.read(listKey);
  return { store, listKey, hidden: new Set(kept?.hidden), shown: new Map(Object.entries(kept?.shown ?? {})) };
}

/** The reader's choice of one list's columns, with what the columns menu writes it through. */
export interface HeldColumnChoice {
  readonly hiddenColumns: Set<string>;
  readonly setHiddenColumns: Dispatch<SetStateAction<Set<string>>>;
  readonly shownColumns: Set<string>;
  /** Takes the columns asked for as a set; one that is new to it is drawn at every width. */
  readonly setShownColumns: Dispatch<SetStateAction<Set<string>>>;
  /** The width of the list each column was asked for at. */
  readonly shownFrom: ReadonlyMap<string, number>;
  /** Draws a column the width dropped, in a list as wide as this one is now. */
  readonly showColumn: (field: string) => void;
  /** Tells how wide the list is, for {@link showColumn}. */
  readonly reportListWidth: (width: number) => void;
}

/**
 * Holds what the reader changed in one list's columns, and keeps it in the store of
 * {@link ColumnChoiceProvider} where the list has a name.
 *
 * @param listKey the list's name among the lists of the application, or undefined for a list that keeps nothing
 */
export function useColumnChoice(listKey: string | undefined): HeldColumnChoice {
  const store = useContext(ColumnChoiceContext);
  // Read while rendering and not in an effect, so the first paint is the reader's look, and again
  // where the store or the list is another one: an account that signed in, a list that took this one's place.
  const [held, setHeld] = useState(() => heldBy(store, listKey));
  let current = held;
  if (held.store !== store || held.listKey !== listKey) {
    current = heldBy(store, listKey);
    setHeld(current);
  }
  // The menu writes both sets on one press, so each write starts from what the one before it left.
  const latest = useRef(current);
  latest.current = current;
  const change = useCallback((part: Partial<Pick<HeldChoice, "hidden" | "shown">>) => {
    const next = { ...latest.current, ...part };
    latest.current = next;
    setHeld(next);
    if (next.listKey === undefined) return;
    next.store?.write(next.listKey, next.hidden.size + next.shown.size > 0 ? { hidden: [...next.hidden], shown: Object.fromEntries(next.shown) } : undefined);
  }, []);
  const listWidth = useRef(0);
  const setHiddenColumns = useCallback(
    (action: SetStateAction<Set<string>>) => change({ hidden: typeof action === "function" ? action(latest.current.hidden) : action }),
    [change],
  );
  const setShownColumns = useCallback(
    (action: SetStateAction<Set<string>>) => {
      const from = latest.current.shown;
      const next = typeof action === "function" ? action(new Set(from.keys())) : action;
      change({ shown: new Map([...next].map((field) => [field, from.get(field) ?? 0])) });
    },
    [change],
  );
  const showColumn = useCallback((field: string) => change({ shown: new Map(latest.current.shown).set(field, Math.round(listWidth.current)) }), [change]);
  const reportListWidth = useCallback((width: number) => {
    listWidth.current = width;
  }, []);
  const shownColumns = useMemo(() => new Set(current.shown.keys()), [current.shown]);
  return { hiddenColumns: current.hidden, setHiddenColumns, shownColumns, setShownColumns, shownFrom: current.shown, showColumn, reportListWidth };
}
