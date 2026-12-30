import { type ReactNode, createContext, useContext, useEffect, useState } from "react";

import type { SortState } from "./types";

/** Where the reader stood in a list, beside the filters its address holds: what they searched for, the order and the page. */
export interface ListPlace {
  readonly search: string;
  readonly sort: SortState | null;
  readonly page: number;
  /** The nodes that stood unfolded, for a tree the reader folded or unfolded. Absent for a list, and for a tree as it opened. */
  readonly expandedIds?: readonly string[];
}

/** One opening of a list: the place it was left at, and the way to keep the one it stands at now. */
export interface OpenedListPlace {
  /** The place the list was left at in this entry of the history; `undefined` for a list opened anew. */
  readonly left: ListPlace | undefined;
  /** Keeps the place for a return to the entry the list stands in. */
  readonly keep: (place: ListPlace) => void;
}

/**
 * Where an application keeps the place of a page's list, for a reader who goes to another screen and comes back.
 *
 * <p>Keep it by the entry of the history and not by the list: a list opened from the menu starts anew, and only a return
 * to an entry finds it as it was left. A search holds names and phone numbers, so keep it in memory, never in the
 * address, the history's state or a storage.
 */
export interface ListPlaceStore {
  /**
   * Called while a list renders for the first time, so it answers at once and changes nothing.
   *
   * @param list - What tells the list from another one: the controls its address was declared with. The address can have
   * moved on to another screen by the time a list renders, and a place is found again by its own list alone.
   */
  readonly open: (list: unknown) => OpenedListPlace;
}

const ListPlaceContext = createContext<ListPlaceStore | undefined>(undefined);

/** Props for {@link ListPlaceProvider}. */
export interface ListPlaceProviderProps {
  /** The store. Absent, a list that is opened again starts anew. */
  readonly store: ListPlaceStore | undefined;
  readonly children?: ReactNode;
}

/**
 * Gives the lists under it the store their place is kept in. A list takes part when it keeps its filters in the address:
 * that is the one list of a page, where a list inside a record has no entry of the history to itself. A tree takes part
 * when it is given a `placeKey`.
 */
export function ListPlaceProvider({ store, children }: ListPlaceProviderProps) {
  return <ListPlaceContext.Provider value={store}>{children}</ListPlaceContext.Provider>;
}

/**
 * The store's answer for this opening of the list, or nothing where the list takes no part or no store is given. A store
 * given later (an account read after the list was drawn) keeps the place from then on.
 */
export function useOpenedListPlace(takesPart: boolean, list: unknown): OpenedListPlace | undefined {
  const store = useContext(ListPlaceContext);
  const openFrom = (from: ListPlaceStore | undefined) => ({ store: from, opened: takesPart ? from?.open(list) : undefined });
  const [held, setHeld] = useState(() => openFrom(store));
  if (held.store === store) return held.opened;
  const next = openFrom(store);
  setHeld(next);
  return next.opened;
}

/** Keeps the place the list stands at each time it changes. */
export function useKeptListPlace(opened: OpenedListPlace | undefined, { search, sort, page, expandedIds }: ListPlace): void {
  const field = sort?.field;
  const direction = sort?.direction;
  useEffect(() => {
    opened?.keep({ search, sort: field !== undefined && direction !== undefined ? { field, direction } : null, page, expandedIds });
  }, [opened, search, field, direction, page, expandedIds]);
}
