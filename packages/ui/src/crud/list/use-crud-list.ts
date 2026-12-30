import { useCallback, useMemo, useRef, useState } from "react";

import { matchesFilter, resolveEmptyReason, type ListHook, type ListHookResult } from "@simplix-react/headless";

import { useKeptListPlace, useOpenedListPlace } from "../shared/list-place";
import { usePageSizeChoice } from "../shared/page-size-choice";
import type { EmptyReason, SortState } from "../shared/types";
import type { AddressedFilters } from "./addressed-filters";
import { initialAddressedFilters, useAddressedFilters } from "./use-addressed-filters";
import { useRowSelection } from "./use-row-selection";

const EMPTY_FILTERS: Record<string, unknown> = {};

/** The key of a row whose record the list was given no key for: where it stands. */
const positionOf = (_row: unknown, index: number): string => String(index);

export type { ListHook, ListHookResult } from "@simplix-react/headless";

/**
 * Configuration options for the {@link useCrudList} hook.
 *
 * @typeParam T - The row type, which `rowId` reads.
 */
export interface UseCrudListOptions<T = never> {
  /** Whether filtering/sorting/pagination is handled by the server or client. Defaults to `"server"`. */
  stateMode?: "server" | "client";
  /** Whether filter changes apply immediately or require an explicit `apply()` call. Defaults to `"deferred"`. */
  filterMode?: "immediate" | "deferred";
  /** Maximum number of rows to display. */
  maxRows?: number;
  /** Initial sort field and direction. */
  defaultSort?: SortState;
  /** Initial page size. Defaults to `10`. Under a `PageSizeProvider` the size the reader last chose for lists of this one stands in its place. */
  defaultPageSize?: number;
  /** Initial filter values. */
  defaultFilters?: Record<string, unknown>;
  /**
   * Keeps the committed filters in the page's address instead of in the list alone.
   *
   * <p>A list opened with filters in its address applies them as its starting state, the filter bar
   * draws them as active badges and the first request carries them. Each change the reader commits
   * is handed to {@link AddressedFilters.onChange}, which writes it into the address, and an address
   * that changes under the list (a link, Back) is adopted by it. With this absent the filters live
   * in the list and nothing is written anywhere.
   *
   * <p>`defaultFilters` stand only where the address names no filters.
   */
  addressedFilters?: AddressedFilters;
  /**
   * What the list is narrowed to from outside — a tab, a chip row, a parent record.
   *
   * <p><b>Pass this whenever something other than the list's own filters decides which records it
   * asks for.</b> The page index is state the list keeps, and a narrowing that arrives from
   * outside changes how many pages there are without touching it: a reader on page 5 of 활성 who
   * presses 정지 asks the server for page 5 of three rows and is given nothing. The total in the
   * toolbar comes from the same response and is right, so the screen states a count over an empty
   * table — the one shape a reader reads as a broken list rather than as an empty one.
   *
   * <p>Changing it returns the list to the first page and clears the selection, which is about the
   * rows that were there rather than the ones now. Any stable string will do: the tab's key, or
   * the forced parameters serialised.
   */
  scopeKey?: string;
  /**
   * The key of a row's record, the same `CrudList.Table` takes. The selection is then kept by it: a
   * row that moved stays selected where it stands now, and one that is drawn no longer is let go.
   *
   * <p>Without it the list cannot tell one record from another. A selection is then of positions, and
   * is let go whenever the page, the page size, the sort, the search or a filter changes. Rows that
   * move when the same list is read again are not seen, so a list that acts on its selected rows
   * names the key.
   */
  rowId?: (row: T) => string;
}

/** Filter state returned by {@link useCrudList}. */
export interface CrudListFilters {
  search: string;
  setSearch: (value: string) => void;
  /** Pending (draft) filter values — used by popover form fields. */
  values: Record<string, unknown>;
  setValue: (key: string, value: unknown) => void;
  setValues: (updates: Record<string, unknown>) => void;
  setAll: (filters: { search: string; values: Record<string, unknown> }) => void;
  clear: () => void;
  apply: () => void;
  isPending: boolean;
  /**
   * Whether the list's first page is still in flight — no rows and no total
   * have arrived yet. `CrudList.FilterBar` reads it to hold the total-count
   * badge in its unknown state instead of stating `Total 0`, which a reader
   * takes as "there is nothing here". Stays `false` on a refetch that already
   * has data, so paging does not blank a known count.
   */
  isLoading?: boolean;
  /** Committed (applied) filter values — used by badges, URL sync, and queries. */
  committedValues: Record<string, unknown>;
  /** Update a single filter in both pending and committed state, triggering a re-query. */
  commitValue: (key: string, value: unknown) => void;
  /** Update multiple filters in both pending and committed state, triggering a re-query. */
  commitValues: (updates: Record<string, unknown>) => void;
}

/** Sort state returned by {@link useCrudList}. */
export interface CrudListSort {
  field: string | null;
  direction: "asc" | "desc";
  setSort: (field: string, direction: "asc" | "desc") => void;
  toggleSort: (field: string) => void;
}

/** Pagination state returned by {@link useCrudList}. */
export interface CrudListPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
}

/** Selection state returned by {@link useCrudList}. */
export interface CrudListSelection<T> {
  /** Where the selected rows stand on the page that is drawn. */
  selected: Set<number>;
  toggle: (index: number) => void;
  toggleAll: (data: T[]) => void;
  clear: () => void;
  isSelected: (index: number) => boolean;
}

/** Complete state returned by {@link useCrudList}. */
export interface UseCrudListResult<T> {
  data: T[];
  isLoading: boolean;
  error: Error | null;
  /**
   * Whether the underlying query is in flight but stalled (React Query
   * `fetchStatus === "paused"`). Such a query reports `isLoading: false` and
   * `error: null`; consult this before treating an empty `data` as "no data".
   */
  isPaused: boolean;
  /**
   * Consecutive failed fetch attempts on the underlying query. Greater than `0`
   * with `error === null` means a retry is pending.
   */
  failureCount: number;
  /**
   * Whether the rows are still the answer to the question before: a filter, a search, a sort or a page
   * was changed and the new request has not answered. Reading the same thing again is not that, and
   * neither is a read that failed or is held back. The rows stay meanwhile, so a list that says nothing
   * is read as the answer; hand it to `busy` of `CrudList.Table` once the wait can be noticed.
   */
  isReadingAnew?: boolean;
  /**
   * Whether the total is still the one of the question before as well. A page turned or a column sorted
   * leaves the total as it is, so this stays `false` for them.
   */
  isCountingAnew?: boolean;
  filters: CrudListFilters;
  sort: CrudListSort;
  pagination: CrudListPagination;
  selection: CrudListSelection<T>;
  emptyReason: EmptyReason | null;
  /**
   * When the rows were read, in milliseconds, where a later read of them failed (`error` beside rows): the rows stay, and
   * a list that says nothing is read as today's. Absent while the last read answered, and where the list hook does not say.
   */
  answeredAt?: number;
  /**
   * Reads the list again, for `onRetry` of `CrudList.Table`; absent where the list hook offers no `refetch`. It answers what
   * `refetch` does, so a control that asks can say how long it waits.
   */
  retry?: () => unknown;
}

/**
 * State management hook for CRUD list views.
 *
 * @remarks
 * Handles filtering, sorting, pagination, and row selection with
 * support for both server-side and client-side data processing.
 * In `"server"` mode, filter/sort/pagination params are forwarded to the list hook.
 * In `"client"` mode, all processing happens in-memory.
 *
 * This is the **headless escape hatch** for the list view: it returns the full
 * data/filter/sort/pagination/selection state so a consumer can render any
 * markup they want and still drive it with the framework's list engine — total
 * control without forking. This guarantee is **list-only**; the form and tree
 * views have no single equivalent hook, so their ceiling for deep customization
 * is per-instance slots / render-props (e.g. {@link ListTableSlots}), not a
 * headless hook.
 *
 * @typeParam T - Row data type.
 * @param useList - Data fetching hook (e.g. Orval-generated `useListPets`).
 * @param options - Configuration for state mode, defaults, and filter behavior.
 * @returns Unified state object for data, filters, sort, pagination, selection, and empty detection.
 *
 * @example
 * ```ts
 * const list = useCrudList(useListPets, {
 *   stateMode: "server",
 *   defaultPageSize: 20,
 *   defaultSort: { field: "name", direction: "asc" },
 * });
 *
 * // Use in CrudList component
 * <CrudList.Table data={list.data} sort={list.sort} ... />
 * <CrudList.Pagination {...list.pagination} ... />
 * ```
 */
export function useCrudList<T>(
  useList: ListHook<T>,
  options?: UseCrudListOptions<T>,
): UseCrudListResult<T> {
  const {
    stateMode = "server",
    filterMode = "deferred",
    defaultSort,
    defaultPageSize = 10,
    defaultFilters,
    addressedFilters,
    scopeKey,
    rowId,
  } = options ?? {};

  const isImmediate = filterMode === "immediate";

  // The list a page keeps in its address opens as the reader left it, where they come back to it.
  const opened = useOpenedListPlace(addressedFilters !== undefined, addressedFilters?.controls);
  const left = opened?.left;

  // ── Filter state ──
  const [search, setSearch] = useState(left?.search ?? "");
  const [initialFilters] = useState(() =>
    addressedFilters ? initialAddressedFilters(addressedFilters, defaultFilters) : (defaultFilters ?? EMPTY_FILTERS),
  );
  const [pendingFilterValues, setPendingFilterValues] = useState(initialFilters);
  const [committedFilterValues, setCommittedFilterValues] = useState(initialFilters);

  const setFilterValue = useCallback((key: string, value: unknown) => {
    const updater = (prev: Record<string, unknown>) => ({ ...prev, [key]: value });
    setPendingFilterValues(updater);
    if (isImmediate) {
      setCommittedFilterValues(updater);
      setPage(1);
    }
  }, [isImmediate]);

  const setFilterValuesBatch = useCallback((updates: Record<string, unknown>) => {
    const updater = (prev: Record<string, unknown>) => ({ ...prev, ...updates });
    setPendingFilterValues(updater);
    if (isImmediate) {
      setCommittedFilterValues(updater);
      setPage(1);
    }
  }, [isImmediate]);

  const clearFilters = useCallback(() => {
    setSearch("");
    setPendingFilterValues({});
    setCommittedFilterValues({});
    setPage(1);
  }, []);

  const setAllFilters = useCallback((state: { search: string; values: Record<string, unknown> }) => {
    setSearch(state.search);
    setPendingFilterValues(state.values);
    setCommittedFilterValues(state.values);
  }, []);

  const applyFilters = useCallback(() => {
    setCommittedFilterValues(pendingFilterValues);
    setPage(1);
  }, [pendingFilterValues]);

  const commitFilterValue = useCallback((key: string, value: unknown) => {
    const updater = (prev: Record<string, unknown>) => ({ ...prev, [key]: value });
    setPendingFilterValues(updater);
    setCommittedFilterValues(updater);
    setPage(1);
  }, []);

  const commitFilterValuesBatch = useCallback((updates: Record<string, unknown>) => {
    const updater = (prev: Record<string, unknown>) => ({ ...prev, ...updates });
    setPendingFilterValues(updater);
    setCommittedFilterValues(updater);
    setPage(1);
  }, []);

  const filtersPending = !isImmediate && pendingFilterValues !== committedFilterValues;

  const setSearchWithReset = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  // ── Sort state ──
  const startingSort = left ? left.sort : defaultSort;
  const [sortField, setSortField] = useState<string | null>(startingSort?.field ?? null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">(
    startingSort?.direction ?? "asc",
  );

  const setSort = useCallback((field: string, direction: "asc" | "desc") => {
    setSortField(field);
    setSortDirection(direction);
  }, []);

  const toggleSort = useCallback(
    (field: string) => {
      if (sortField === field) {
        setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setSortField(field);
        setSortDirection("asc");
      }
    },
    [sortField],
  );

  // ── Pagination state ──
  const [page, setPage] = useState(left?.page ?? 1);
  const [pageSize, setPageSize] = usePageSizeChoice(defaultPageSize);

  // Whether what this render sees ends the selection, which is about the rows that were there. Told
  // to it below, once the rows are known.
  let selectionEnds = false;

  // The page belongs to the scope it was turned to. Kept across a change of scope it addresses a
  // page of a different result set: the request comes back empty and the total that comes back
  // with it is correct, so the screen states a count over no rows and nothing contradicts it.
  // Done during the render that sees the new scope rather than in an effect, so the request never
  // goes out with the stale page — an effect would fetch the empty page first and correct after.
  const scopeSeen = useRef(scopeKey);
  if (scopeSeen.current !== scopeKey) {
    scopeSeen.current = scopeKey;
    if (page !== 1) setPage(1);
    selectionEnds = true;
  }

  // The address owns the filters when the page says so: one that changes under the list is adopted
  // here, on the first page and with the selection cleared like any other change of the set.
  useAddressedFilters({
    addressed: addressedFilters,
    committed: committedFilterValues,
    adopt: (values) => {
      setPendingFilterValues(values);
      setCommittedFilterValues(values);
      setPage(1);
      selectionEnds = true;
    },
  });

  useKeptListPlace(opened, { search, sort: sortField === null ? null : { field: sortField, direction: sortDirection }, page });

  // ── Build query params ──
  const listParams = useMemo(() => {
    if (stateMode === "client") return undefined;

    const params: Record<string, unknown> = {};

    const filters: Record<string, unknown> = { ...committedFilterValues };
    if (search) filters._search = search;
    if (Object.keys(filters).length > 0) params.filters = filters;

    if (sortField) {
      params.sort = { field: sortField, direction: sortDirection };
    }

    params.pagination = {
      type: "offset" as const,
      page,
      limit: pageSize,
    };

    return params;
  }, [stateMode, committedFilterValues, search, sortField, sortDirection, page, pageSize]);

  // ── Data fetching ──
  const queryResult = useList(
    stateMode === "server" ? listParams : undefined,
  );

  // ── What the kept rows answer ──
  // A search, a filter or a scope decides which rows there are, and with them the total; a page and a
  // sort decide only which of them are drawn. A request changed by neither was changed by something
  // the list does not see, whose total is taken as unknown.
  const asked = { search, filters: committedFilterValues, scopeKey, drawn: `${page}|${pageSize}|${sortField}|${sortDirection}` };
  const answered = useRef(asked);
  const isReadingAnew = queryResult.isPlaceholderData ?? false;
  if (!isReadingAnew) answered.current = asked;
  const isCountingAnew =
    isReadingAnew &&
    (answered.current.search !== search ||
      answered.current.filters !== committedFilterValues ||
      answered.current.scopeKey !== scopeKey ||
      answered.current.drawn === asked.drawn);

  // ── Client-side processing ──
  const processedData = useMemo(() => {
    const raw = queryResult.data ?? [];

    if (stateMode === "server") return raw;

    // Client-side: filter, sort, paginate locally
    let filtered = raw;

    // Apply search filter
    if (search) {
      const lowerSearch = search.toLowerCase();
      filtered = filtered.filter((item) => {
        const record = item as Record<string, unknown>;
        return Object.values(record).some(
          (val) => typeof val === "string" && val.toLowerCase().includes(lowerSearch),
        );
      });
    }

    // Apply filter values
    for (const [key, val] of Object.entries(committedFilterValues)) {
      // A filter bar commits `field.operator` keys and a chip row commits arrays; both narrow the
      // rows here exactly as a server reading the same key would.
      filtered = filtered.filter((item) => matchesFilter(item as Record<string, unknown>, key, val));
    }

    // Apply sort
    if (sortField) {
      filtered = [...filtered].sort((a, b) => {
        const aRecord = a as Record<string, unknown>;
        const bRecord = b as Record<string, unknown>;
        const aVal = aRecord[sortField];
        const bVal = bRecord[sortField];
        if (aVal === bVal) return 0;
        if (aVal == null) return 1;
        if (bVal == null) return -1;
        const cmp = aVal < bVal ? -1 : 1;
        return sortDirection === "asc" ? cmp : -cmp;
      });
    }

    return filtered;
  }, [queryResult.data, stateMode, search, committedFilterValues, sortField, sortDirection]);

  // ── Compute total and paginate (client mode) ──
  const total = stateMode === "client"
    ? processedData.length
    : (queryResult.total ?? queryResult.data?.length ?? 0);

  const paginatedData = useMemo(() => {
    if (stateMode === "server") return processedData;

    const start = (page - 1) * pageSize;
    return processedData.slice(start, start + pageSize);
  }, [stateMode, processedData, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // The rows of the last page can be gone by the time it is read: deleted one by one, or since the reader left the list.
  // The answer then holds no row and a total that says there are some, which reads as a list with nothing in it.
  const isSettled = !queryResult.isLoading && !queryResult.error && !isReadingAnew;
  if (isSettled && paginatedData.length === 0 && total > 0 && page > totalPages) setPage(totalPages);

  // ── Selection ──
  const selection = useRowSelection(paginatedData, rowId ?? positionOf);
  // Positions name other records once anything decides anew which rows are drawn, or in what order.
  const selectedUnder = useRef(asked);
  const before = selectedUnder.current;
  selectedUnder.current = asked;
  if (!rowId && (before.search !== asked.search || before.filters !== asked.filters || before.drawn !== asked.drawn)) selectionEnds = true;
  if (selectionEnds && selection.selected.size > 0) selection.clear();

  // ── Empty reason detection ──
  const isPaused = queryResult.isPaused ?? false;
  const failureCount = queryResult.failureCount ?? 0;

  const emptyReason = useMemo((): EmptyReason | null => resolveEmptyReason({
    hasRows: paginatedData.length > 0,
    isLoading: queryResult.isLoading,
    error: queryResult.error,
    isPaused,
    failureCount,
    hasSearch: !!search,
    hasFilters: Object.values(committedFilterValues).some(
      (v) => v !== undefined && v !== null && v !== "",
    ),
  }), [
    paginatedData.length,
    queryResult.isLoading,
    queryResult.error,
    isPaused,
    failureCount,
    search,
    committedFilterValues,
  ]);

  const { refetch } = queryResult;
  const retry = useMemo(() => (refetch ? () => refetch() : undefined), [refetch]);

  return {
    data: paginatedData,
    isLoading: queryResult.isLoading,
    error: queryResult.error,
    isPaused,
    failureCount,
    isReadingAnew,
    isCountingAnew,
    filters: {
      isLoading: queryResult.isLoading,
      search,
      setSearch: setSearchWithReset,
      values: pendingFilterValues,
      setValue: setFilterValue,
      setValues: setFilterValuesBatch,
      setAll: setAllFilters,
      clear: clearFilters,
      apply: applyFilters,
      isPending: filtersPending,
      committedValues: committedFilterValues,
      commitValue: commitFilterValue,
      commitValues: commitFilterValuesBatch,
    },
    sort: {
      field: sortField,
      direction: sortDirection,
      setSort,
      toggleSort,
    },
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
      setPage,
      setPageSize,
    },
    selection: {
      selected: selection.selected,
      toggle: selection.toggle,
      toggleAll: selection.toggleAll,
      clear: selection.clear,
      isSelected: selection.isSelected,
    },
    emptyReason,
    answeredAt: queryResult.answeredAt,
    retry,
  };
}
