import { useCallback, useEffect, useMemo, useRef } from "react";

import type { CrudForms, CrudNavigateOptions, CrudSearch, CrudSearchFilters, CrudView } from "./crud-search";
import type { ListDetailVariant } from "./list-detail";
import type { UseFadeTransitionResult } from "./use-fade-transition";
import type { UseListDetailStateResult } from "./use-list-detail-state";

import { addressedFiltersKey } from "../list/addressed-filters";
import { buildCrudSearch, drawnCrudView, parseCrudSearch } from "./crud-search";
import { useFadeTransition } from "./use-fade-transition";
import { useRecordFocus } from "./use-record-focus";

// ── useCrudNavigation ──

/** Return type of {@link useCrudNavigation}. */
export interface UseCrudNavigationResult {
  view: CrudView;
  selectedId: string | undefined;
  showList: () => void;
  showDetail: (id: string) => void;
  showNew: () => void;
  showEdit: (id: string) => void;
  /** The list filters the address carries, or `undefined` when it names none. */
  filters: CrudSearchFilters | undefined;
  /**
   * Writes the list filters into the address, keeping everything else in it (record, mode, tab).
   * The navigation replaces the current history entry, so narrowing a list does not fill the
   * history; pass `undefined` to clear them.
   */
  setFilters: (filters: CrudSearchFilters | undefined) => void;
}

/** Options for {@link useCrudNavigation}. */
export interface CrudNavigationOptions {
  /**
   * The forms the page draws; left out, the page draws both.
   *
   * <p>A page that draws no form for a view never opens it. An address that names such a view is
   * read as the view the page can draw (`new` as the list, `edit` as the record's detail), from
   * the first render on, and the address is corrected to match. The correction replaces the
   * history entry, so Back does not return to the address that could not be drawn.
   */
  forms?: CrudForms;
}

/**
 * Parses CRUD search params and returns memoized navigation callbacks.
 *
 * <p>Leaving the new form, for the record it made or for the list, replaces its history entry: Back
 * from a record that was just created opens the list the reader came from, not the form, empty, again.
 *
 * <p>A page that has no new form or no edit form says so in `options.forms`, so an address naming
 * that form opens the list or the record instead of an empty pane:
 *
 * @example
 * ```tsx
 * const nav = useCrudNavigation(search, onNavigate, { forms: { new: false, edit: false } });
 * const { view, selectedId, showList, showDetail } = nav;
 * ```
 */
export function useCrudNavigation<S extends CrudSearch>(
  search: S,
  /**
   * Where to go.
   *
   * <p>Typed in the caller's own search rather than in {@link CrudSearch}: a screen whose address
   * carries more than the record (which explanation is open, which tab) hands over a handler
   * that reads that wider shape, and a parameter fixed at the narrow one refuses it.
   *
   * <p>The second argument says how the router should record the move. A handler that takes one
   * argument still fits: it pushes, as it always did.
   */
  onNavigate: (search: S, options?: CrudNavigateOptions) => void,
  options?: CrudNavigationOptions,
): UseCrudNavigationResult {
  const addressed = parseCrudSearch(search);
  // What the page draws, which is what the address names unless the page has no form for it.
  const view = drawnCrudView(addressed.view, options?.forms);
  const selectedId = view === "list" ? undefined : addressed.selectedId;

  // The address still names the form the page cannot draw: it is rewritten to the view drawn, once
  // for each such address, in place of the history entry. Everything else in it stays.
  const corrected = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (view === addressed.view) {
      corrected.current = undefined;
      return;
    }
    const dead = `${addressed.view}:${addressed.selectedId ?? ""}`;
    if (corrected.current === dead) return;
    corrected.current = dead;
    onNavigate({ ...search, id: selectedId, mode: undefined }, { replace: true });
  }, [view, addressed.view, addressed.selectedId, selectedId, onNavigate, search]);

  const tab = search.tab;
  // Held by content, so a router that hands over a new object with the same filters does not
  // change the callbacks below.
  const filtersKey = addressedFiltersKey(search.filters);
  // The key stands for the content of `search.filters`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filters = useMemo(() => search.filters, [filtersKey]);
  // A new form that was left is over: its entry holds nothing to go back to.
  const leavesNewForm = addressed.view === "new";
  const leave = useCallback(
    (next: CrudSearch) => (leavesNewForm ? onNavigate(next as S, { replace: true }) : onNavigate(next as S)),
    [leavesNewForm, onNavigate],
  );
  const showList = useCallback(() => leave(buildCrudSearch("list", undefined, tab, filters)), [leave, tab, filters]);
  const showDetail = useCallback((id: string) => leave(buildCrudSearch("detail", id, tab, filters)), [leave, tab, filters]);
  const showNew = useCallback(() => onNavigate(buildCrudSearch("new", undefined, tab, filters) as S), [onNavigate, tab, filters]);
  const showEdit = useCallback((id: string) => onNavigate(buildCrudSearch("edit", id, tab, filters) as S), [onNavigate, tab, filters]);
  const setFilters = useCallback(
    (next: CrudSearchFilters | undefined) => onNavigate({ ...search, filters: next }, { replace: true }),
    [onNavigate, search],
  );

  return { view, selectedId, showList, showDetail, showNew, showEdit, filters, setFilters };
}

// ── useCrudPageState ──

/** Return type of {@link useCrudPageState}. */
export interface UseCrudPageStateResult {
  state: UseListDetailStateResult;
  fade: UseFadeTransitionResult;
  closePanel: (() => void) | undefined;
}

/**
 * Composes fade transition and list-detail state from navigation result.
 *
 * <p>The state carries what moves the keyboard with the record (`pane`): a record the reader opens beside the list or in its
 * place takes the focus on its heading, `Escape` in it closes it, and closing it gives the focus back to what it was opened from.
 *
 * @example
 * ```tsx
 * const nav = useCrudNavigation(search, onNavigate);
 * const { state, fade, closePanel } = useCrudPageState(variant, nav);
 * ```
 */
export function useCrudPageState(
  variant: ListDetailVariant | "page",
  nav: Pick<UseCrudNavigationResult, "view" | "selectedId" | "showList" | "showDetail" | "showNew" | "showEdit">,
): UseCrudPageStateResult {
  const { view, selectedId, showList, showDetail, showNew, showEdit } = nav;

  const fade = useFadeTransition({
    active: view === "detail",
    targetId: selectedId ?? null,
  });
  const pane = useRecordFocus({ view, selectedId, displayedId: fade.displayedId, close: showList });

  const state: UseListDetailStateResult = {
    selectedId: selectedId ?? null,
    view: view === "list" ? "empty" : view,
    showDetail,
    showList,
    showNew,
    showEdit,
    pane,
  };

  const closePanel = variant === "page" ? undefined : showList;

  return { state, fade, closePanel };
}
