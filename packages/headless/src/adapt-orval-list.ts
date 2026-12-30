import { buildSearchableParams, type SearchableListParams } from "./build-searchable-params";
import type { ListHook, ListHookResult } from "./list-types";

/**
 * Loose hook shape that accepts any Orval-generated list hook.
 * Orval hooks have concretely typed params / return that are incompatible
 * with generic signatures due to contravariance.
 * We use `any` at this adapter boundary intentionally.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrvalListHookLike = (params?: any, options?: any) => {
  data: unknown;
  isLoading: boolean;
  error: unknown;
  /** React Query `fetchStatus === "paused"`. Absent on non-React-Query hooks. */
  isPaused?: boolean;
  /** React Query consecutive failed attempts. Absent on non-React-Query hooks. */
  failureCount?: number;
  /** React Query `isPlaceholderData`: the page kept from the request before. Absent on non-React-Query hooks. */
  isPlaceholderData?: boolean;
  /** React Query `fetchStatus`, which tells a kept page being replaced from one whose read is turned off. Absent on non-React-Query hooks. */
  fetchStatus?: string;
  /** React Query `dataUpdatedAt`: when the data was read. Absent on non-React-Query hooks. */
  dataUpdatedAt?: number;
  /** React Query `refetch`. Absent on non-React-Query hooks. */
  refetch?: () => unknown;
};

/**
 * Default: no cache for CRUD pages — always fetch fresh data. While the request for a changed
 * filter, sort or page is in flight the list keeps the page it has (React Query's
 * `keepPreviousData`, written out so this package needs no React Query import): dropped, the list
 * read as loading, its rows went blank and its total read 「-」 between two counts it knew.
 */
const DEFAULT_QUERY_OPTIONS: Record<string, unknown> = {
  staleTime: 0,
  gcTime: 0,
  placeholderData: <D>(previous: D | undefined): D | undefined => previous,
};

/**
 * The query meta a list read carries: its failure is drawn by the list itself (the list engine's
 * `emptyReason` is `"error"`, which the list table draws as its error state), so an app's global
 * error dialog leaves it alone. Told twice, the reader dismisses the modal to reach the sentence
 * underneath it. A caller that wants the dialog as well passes `meta: { suppressErrorDialog: false }`.
 */
export const LIST_READ_META = { suppressErrorDialog: true } as const;

export interface AdaptOrvalListOptions {
  /** Extra query options forwarded to Orval's second argument (`{ query: {...} }`).
   *  Merged with defaults (`staleTime: 0, gcTime: 0`, the previous page kept as placeholder data,
 *  `meta: LIST_READ_META`); a `meta` given here
   *  is merged over {@link LIST_READ_META}. */
  queryOptions?: Record<string, unknown>;
  /** Transform filter key-value pairs before sending to the API.
   *  Use this to convert generic filter formats to backend-specific formats
   *  (e.g., searchable-jpa BETWEEN operator, date format conversion). */
  transformFilters?: (filters: Record<string, unknown>) => Record<string, unknown>;
  /** The `field.operator` key the list's free text is sent under; see `buildSearchableParams`. */
  searchKey?: string;
}

/**
 * Adapt an Orval-generated list hook to the {@link ListHook} interface
 * expected by a list state machine in `"server"` mode (the web `useCrudList`
 * page model).
 *
 * @remarks
 * Handles the following conversions (via {@link buildSearchableParams}):
 * - Page: 1-based to 0-based (Spring Data).
 * - Size: `pagination.limit` to `size`.
 * - Sort: `{ field, direction }` to `["field.direction"]`.
 * - Response: Spring Data Page (`content`, `totalElements`) to `ListHookResult`.
 *
 * React Query's `isPaused` and `failureCount` are forwarded unchanged so the
 * list can tell a stalled or retrying query apart from an empty result.
 *
 * `isPlaceholderData` says that the page is the one of the request before, kept
 * while the request for a changed filter, sort or page is in flight. A query that
 * is turned off keeps such a page as well and replaces it with nothing, so it is
 * not reported.
 *
 * `answeredAt` says when the rows were read where a later read of them failed. React
 * Query keeps the answer of the read before beside the error, and a list that does
 * not say so draws old rows as today's.
 *
 * @typeParam T - Row data type.
 * @param useApiHook - Orval-generated list query hook.
 * @param options - Optional query configuration (e.g. cache overrides).
 * @returns A {@link ListHook} compatible with `useCrudList`.
 *
 * @example
 * ```ts
 * const useListPetsAdapted = adaptOrvalList<Pet>(useGetPets);
 * const list = useCrudList(useListPetsAdapted, { stateMode: "server" });
 * ```
 */
export function adaptOrvalList<T>(
  useApiHook: OrvalListHookLike,
  options?: AdaptOrvalListOptions,
): ListHook<T> {
  const given = options?.queryOptions;
  const queryOpts = { ...DEFAULT_QUERY_OPTIONS, ...given, meta: { ...LIST_READ_META, ...(given?.meta as Record<string, unknown> | undefined) } };

  return (params?: Record<string, unknown>): ListHookResult<T> => {
    const apiParams = buildSearchableParams(params as SearchableListParams | undefined, {
      transformFilters: options?.transformFilters,
      searchKey: options?.searchKey,
    });

    const query = useApiHook(apiParams, { query: queryOpts });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const page = query.data as any;

    return {
      data: page?.content as T[] | undefined,
      total: page?.totalElements as number | undefined,
      isLoading: query.isLoading,
      error: query.error as Error | null,
      isPaused: query.isPaused,
      failureCount: query.failureCount,
      // `fetchStatus` is asked for only over a kept page: React Query draws a reader of it again at
      // the start and the end of every background read.
      isPlaceholderData: query.isPlaceholderData ? query.fetchStatus !== "idle" : query.isPlaceholderData,
      // Asked for only where a later read failed, for the same reason.
      answeredAt: query.error && page !== undefined ? query.dataUpdatedAt : undefined,
      refetch: query.refetch,
    };
  };
}
