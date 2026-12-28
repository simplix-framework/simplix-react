// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createEntityFacet } from "../../crud/entity/entity-facet";
import { createEntitySearch } from "../../crud/entity/entity-search";

interface Row {
  id: string;
  name: string;
}

type Params = Record<string, unknown>;

interface Offer {
  activeOnly?: boolean;
}

const page = (rows: Row[]) => ({ data: { content: rows, totalElements: rows.length }, isLoading: false });

function setup(rows: Row[]) {
  const useList = vi.fn((_params: Params, _options?: { query?: { enabled?: boolean } }) => page(rows));
  const useSearch = createEntitySearch<Row, Params, ReturnType<typeof page>, Offer | undefined>({
    useList,
    searchParams: (query, offer) => ({ "name.contains": query || undefined, ...(offer?.activeOnly ? { "active.equals": true } : {}), page: 0, size: 20 }),
    selectionParams: (value) => ({ "id.equals": value, page: 0, size: 1 }),
    getValue: (row) => row.id,
    getLabel: (row) => row.name,
  });
  return { useList, useSearch };
}

describe("createEntitySearch", () => {
  it("hands the caller arg to the search params, so the server narrows the page", () => {
    const { useList, useSearch } = setup([{ id: "1", name: "One" }]);
    renderHook(() => useSearch("", { activeOnly: true }));
    expect(useList.mock.calls[0]?.[0]).toEqual({ "name.contains": undefined, "active.equals": true, page: 0, size: 20 });
  });

  it("asks for the whole directory when the caller gives no arg", () => {
    const { useList, useSearch } = setup([{ id: "1", name: "One" }]);
    renderHook(() => useSearch(""));
    expect(useList.mock.calls[0]?.[0]).toEqual({ "name.contains": undefined, page: 0, size: 20 });
  });

  it("carries a sentence under the name for the rows that have one", () => {
    const useSearch = createEntitySearch<Row, Params, ReturnType<typeof page>>({
      useList: () => page([{ id: "1", name: "One" }, { id: "2", name: "Two" }, { id: "3", name: "Three" }]),
      searchParams: () => ({ page: 0 }),
      selectionParams: (value) => ({ "id.equals": value }),
      getValue: (row) => row.id,
      getLabel: (row) => row.name,
      getDescription: (row) => (row.id === "1" ? " For a delivery " : row.id === "2" ? "" : null),
    });
    expect(renderHook(() => useSearch("")).result.current.options).toEqual([
      { label: "One", value: "1", description: "For a delivery" },
      { label: "Two", value: "2" },
      { label: "Three", value: "3" },
    ]);
  });

  it("reads the picked row by its key alone, whatever the arg narrows the offer to", () => {
    const { useList, useSearch } = setup([{ id: "1", name: "One" }]);
    const { result } = renderHook(() => useSearch("9", { activeOnly: true }));
    const selection = useList.mock.calls.find(([params]) => "id.equals" in params);
    expect(selection?.[0]).toEqual({ "id.equals": "9", page: 0, size: 1 });
    expect(selection?.[1]).toEqual({ query: { enabled: true, meta: { suppressErrorDialog: true } } });
    expect(result.current.options.map((one) => one.value)).toEqual(["9", "1"]);
  });

  it("holds what is picked before a search, and leaves it out of an answer that does not find it", async () => {
    vi.useFakeTimers();
    try {
      const { useSearch } = setup([{ id: "1", name: "One" }]);
      const { result } = renderHook(() => useSearch("9"));
      expect(result.current.options.map((one) => one.value)).toEqual(["9", "1"]);
      act(() => result.current.onSearch("one"));
      // Held back until the reader pauses: the rows are those of the search before.
      expect(result.current.loading).toBe(true);
      act(() => void vi.advanceTimersByTime(1000));
      expect(result.current.loading).toBe(false);
      expect(result.current.options.map((one) => one.value)).toEqual(["1"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("goes on naming what is picked while its row is asked for by its id", () => {
    const list = vi.fn((params: Params) => ("id.equals" in params ? { data: { content: [] as Row[], totalElements: 0 }, isLoading: true } : page(rows)));
    let rows: Row[] = [{ id: "123456789", name: "Nine" }];
    const useSearch = createEntitySearch<Row, Params, ReturnType<typeof page>>({
      useList: list,
      searchParams: () => ({ page: 0 }),
      selectionParams: (value) => ({ "id.equals": value }),
      getValue: (row) => row.id,
      getLabel: (row) => row.name,
    });
    const { result, rerender } = renderHook(({ value }) => useSearch(value), { initialProps: { value: "123456789" } });
    rows = [{ id: "1", name: "One" }];
    rerender({ value: "123456789" });
    expect(result.current.options[0]).toEqual({ label: "Nine", value: "123456789" });
    rerender({ value: "987654321" });
    expect(result.current.options[0]?.label).not.toBe("Nine");
  });
});

describe("why the options of a picker could not be read", () => {
  const refusal = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });
  type Read = { data: { content: Row[] } | undefined; isLoading: boolean; isError?: boolean; error?: unknown; refetch?: () => void };

  function hooks(read: Read, useEnabled?: () => boolean) {
    const useList = vi.fn((_params: Params, _options?: { query?: { enabled?: boolean; meta?: Record<string, unknown> } }) => read);
    const common = { useList, getValue: (row: Row) => row.id, getLabel: (row: Row) => row.name, useEnabled };
    const useSearch = createEntitySearch<Row, Params, Read>({ ...common, searchParams: () => ({ page: 0 }), selectionParams: (value) => ({ "id.equals": value }) });
    const useFacet = createEntityFacet<Row, Params, Read>({ ...common, idField: "id", searchParams: () => ({ page: 0 }), selectionParams: (values) => ({ "id.in": values }) });
    const search = renderHook(() => useSearch("")).result.current;
    const facet = renderHook(() => useFacet({ values: {}, committedValues: {} } as Parameters<typeof useFacet>[0])).result.current;
    return { useList, answers: [search, facet] };
  }

  it("is the account's permission, with no request sent, where the gate is closed", () => {
    const { useList, answers } = hooks({ data: undefined, isLoading: false }, () => false);
    expect(answers.map((one) => one.unread)).toEqual(["denied", "denied"]);
    expect(useList.mock.calls.every(([, options]) => options?.query?.enabled === false)).toBe(true);
  });

  it("is the permission for a list the server refused, and a failure for one that broke, asked again on a retry", () => {
    expect(hooks({ data: undefined, isLoading: false, isError: true, error: refusal(403) }).answers.map((one) => one.unread)).toEqual(["denied", "denied"]);
    const refetch = vi.fn();
    const broken = hooks({ data: undefined, isLoading: false, isError: true, error: refusal(500), refetch }).answers;
    expect(broken.map((one) => one.unread)).toEqual(["failed", "failed"]);
    broken[1]?.retry?.();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("is nothing for an empty list, or for one whose later read failed over an answer it holds", () => {
    expect(hooks({ data: { content: [] }, isLoading: false }).answers.map((one) => one.unread)).toEqual([undefined, undefined]);
    expect(hooks({ data: { content: [] }, isLoading: false, isError: true, error: refusal(500) }).answers.map((one) => one.unread)).toEqual([undefined, undefined]);
  });

  it("keeps an app's error dialog away from a read the control tells of itself", () => {
    const { useList } = hooks({ data: { content: [] }, isLoading: false });
    expect(useList.mock.calls.every(([, options]) => options?.query?.meta?.suppressErrorDialog === true)).toBe(true);
  });
});
