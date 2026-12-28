import { useCallback, useMemo, useState } from "react";

import { LIST_READ_META, adaptOrvalGet, useDebouncedValue } from "@simplix-react/headless";

import { shortEntityId, type EntityOption } from "./entity-options";
import { optionsUnread, retryOptions, type OptionsUnread } from "./options-read";

/** How long the operator must stop typing before the query reaches the server. */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Params stand-in while nothing is picked. The selection request is disabled in
 * that case, and a page of zero rows is rejected by the searchable contract anyway.
 */
const NO_SELECTION = "";

/** One page of a searchable list read. */
interface EntityPage<TItem> {
  content?: TItem[];
  totalElements?: number;
}

/** What a search hook hands to a server-searched picker. */
export interface EntitySearch {
  /** The current result page — not the whole directory — with the pick at its head. */
  options: EntityOption[];
  /** Whether the typed search is not answered yet: held back until the reader pauses, or in flight. */
  loading: boolean;
  /** True when the server holds more matches than the fetched page. */
  hasMore: boolean;
  /** Receives the operator's search text; debounced before it reaches the server. */
  onSearch: (query: string) => void;
  /** Why the list could not be read; undefined where it was answered or is on its way. */
  unread?: OptionsUnread;
  /** Asks again for a read that failed. */
  retry?: () => void;
}

/** Configuration for {@link createEntitySearch}. */
export interface EntitySearchConfig<
  TItem,
  TParams,
  TQuery extends { data: unknown; isLoading: boolean },
  TArg,
> {
  /** The domain's Orval list hook (called unconditionally inside the returned hook). */
  useList: (params: TParams, options?: { query?: { enabled?: boolean; meta?: Record<string, unknown> } }) => TQuery;
  /**
   * Params for one page of search results. Include `page` and `size` together, the
   * label sort, and the `<field>.contains` key the typed text goes into. An empty
   * query must still return a page, so the operator sees something before typing.
   * Receives the caller arg, so one hook serves pickers that offer different parts of the
   * directory (only the active rows, only the rows of one kind) and the server narrows the page.
   */
  searchParams: (query: string, arg: TArg) => TParams;
  /**
   * Params that fetch exactly the picked row, so its label survives a search that has
   * moved on. Only called with a non-empty id.
   */
  selectionParams: (value: string) => TParams;
  /**
   * A second axis asked in parallel, for a directory whose display name has no single
   * searchable column — a person stored as separate family and given name columns.
   * Both pages merge, de-duplicated by id. Omit it when one column carries the whole
   * name; searchable params AND together, so a second axis cannot be folded into the
   * first.
   */
  alternateSearchParams?: (query: string, arg: TArg) => TParams;
  /** FK id per row; rows whose value is empty are dropped. */
  getValue: (item: TItem) => string | undefined;
  /** Display label per row; receives the caller arg so it can add discriminators. */
  getLabel: (item: TItem, arg: TArg) => string;
  /** A sentence under the name in the open list, for records a name alone does not tell apart; empty draws none. */
  getDescription?: (item: TItem, arg: TArg) => string | null | undefined;
  /** Optional row predicate (exclude-self, active-only). */
  filter?: (item: TItem, arg: TArg) => boolean;
  /**
   * Optional gate hook: false for an account that may not read the list. No request is sent then
   * and the hook answers `unread: "denied"`, which the picker says to its reader.
   */
  useEnabled?: () => boolean;
}

const ALWAYS_ENABLED = () => true;

/**
 * Builds a server-searched options hook for an FK entity list — the loader behind a
 * form picker over a directory that outgrows one page.
 *
 * <p>Its eager sibling {@link createEntityOptions} fetches the whole set once, which is
 * right for a bounded catalogue and wrong for a ledger: past the batch size the option
 * list is silently short and a row that exists cannot be found. This one asks the server
 * per query instead, and resolves the picked id separately so a selection keeps its name
 * once the search text moves past it.
 *
 * <p>A read that fails is told by the picker (`unread`, with `retry`), so the requests carry the
 * meta that keeps an app's global error dialog away from them.
 *
 * <p>The list-filter counterpart is {@link createEntityFacet}; the two differ only in that
 * a filter picks several ids and a form picks one.
 *
 * @returns A `useXSearch(value, arg?)` hook yielding the picker's option props.
 */
export function createEntitySearch<
  TItem,
  TParams,
  TQuery extends { data: unknown; isLoading: boolean },
  TArg = void,
>(
  cfg: EntitySearchConfig<TItem, TParams, TQuery, TArg>,
): (value: string, arg?: TArg) => EntitySearch {
  const resolvedUseEnabled = cfg.useEnabled ?? ALWAYS_ENABLED;
  const alternateSearchParams = cfg.alternateSearchParams;

  return function useEntitySearch(value: string, arg?: TArg): EntitySearch {
    const enabled = resolvedUseEnabled();
    const [typed, setTyped] = useState("");
    const query = useDebouncedValue(typed.trim(), SEARCH_DEBOUNCE_MS);
    const a = arg as TArg;

    const primaryQuery = adaptOrvalGet<EntityPage<TItem>, TQuery>(
      cfg.useList(cfg.searchParams(query, a), { query: { enabled, meta: LIST_READ_META } }),
    );
    const alternateQuery = adaptOrvalGet<EntityPage<TItem>, TQuery>(
      cfg.useList((alternateSearchParams ?? cfg.searchParams)(query, a), {
        query: { enabled: enabled && !!alternateSearchParams, meta: LIST_READ_META },
      }),
    );

    const primaryRows = primaryQuery.data?.content;
    const alternateRows = alternateSearchParams ? alternateQuery.data?.content : undefined;

    const rows = useMemo(() => {
      const merged: TItem[] = [];
      const seen = new Set<string>();
      for (const item of [...(primaryRows ?? []), ...(alternateRows ?? [])]) {
        const id = cfg.getValue(item);
        if (!id || seen.has(id)) continue;
        if (cfg.filter && !cfg.filter(item, a)) continue;
        seen.add(id);
        merged.push(item);
      }
      return merged;
      // `cfg` is stable across renders (created once by the factory).
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [primaryRows, alternateRows, a]);

    // The picked row keeps its name when the first page does not hold it, otherwise editing a record
    // blanks the field it was about to leave untouched. It is no answer to a typed search that does not
    // find it: at the head of one, Enter picked it again in place of the record found. The field keeps
    // the name of what is picked by itself then.
    const selectedInRows = !!value && rows.some((item) => cfg.getValue(item) === value);
    const selectionQuery = adaptOrvalGet<EntityPage<TItem>, TQuery>(
      cfg.useList(cfg.selectionParams(value || NO_SELECTION), {
        query: { enabled: enabled && !!value && !selectedInRows, meta: LIST_READ_META },
      }),
    );
    const selectedRow = selectionQuery.data?.content?.[0];

    // The name last read for what is picked. A page that no longer holds the row asks for it by its id,
    // and the id would stand in place of a name the reader has just seen.
    const pickedRow = value ? (rows.find((item) => cfg.getValue(item) === value) ?? selectedRow) : undefined;
    const pickedLabel = pickedRow ? cfg.getLabel(pickedRow, a) : undefined;
    const [named, setNamed] = useState<{ readonly value: string; readonly label: string } | null>(null);
    if (pickedLabel !== undefined && (named?.value !== value || named.label !== pickedLabel)) setNamed({ value, label: pickedLabel });
    const selectedLabel = pickedLabel ?? (named?.value === value ? named.label : shortEntityId(value));

    const options = useMemo<EntityOption[]>(() => {
      const base = rows.map((item): EntityOption => {
        const description = cfg.getDescription?.(item, a)?.trim();
        return { label: cfg.getLabel(item, a), value: cfg.getValue(item)!, ...(description ? { description } : {}) };
      });
      if (value && !selectedInRows && query === "") {
        base.unshift({ label: selectedLabel, value });
      }
      return base;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rows, value, selectedInRows, selectedLabel, a, query]);

    const hasMore =
      (primaryQuery.data?.totalElements ?? 0) > (primaryRows?.length ?? 0) ||
      (!!alternateSearchParams &&
        (alternateQuery.data?.totalElements ?? 0) > (alternateRows?.length ?? 0));

    const onSearch = useCallback((next: string) => setTyped(next), []);

    // The picked row's own read is not among them: its name falls back to its id and the list stands.
    const reads = [primaryQuery, alternateQuery];

    return {
      options,
      loading: typed.trim() !== query || primaryQuery.isLoading || alternateQuery.isLoading || selectionQuery.isLoading,
      hasMore,
      onSearch,
      unread: optionsUnread(enabled, reads),
      retry: () => retryOptions(reads),
    };
  };
}
