// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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

  it("reads the picked row by its key alone, whatever the arg narrows the offer to", () => {
    const { useList, useSearch } = setup([{ id: "1", name: "One" }]);
    const { result } = renderHook(() => useSearch("9", { activeOnly: true }));
    const selection = useList.mock.calls.find(([params]) => "id.equals" in params);
    expect(selection?.[0]).toEqual({ "id.equals": "9", page: 0, size: 1 });
    expect(selection?.[1]).toEqual({ query: { enabled: true } });
    expect(result.current.options.map((one) => one.value)).toEqual(["9", "1"]);
  });
});
