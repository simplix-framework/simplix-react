// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";

import { adaptOrvalList } from "../adapt-orval-list";
import { SEARCHABLE_KEYWORD_PARAM } from "../build-searchable-params";

function createMockOrvalHook(responseData: unknown) {
  return vi.fn().mockReturnValue({
    data: responseData,
    isLoading: false,
    error: null,
  });
}

describe("adaptOrvalList", () => {
  it("marks its read as one whose failure the list draws, so the global error dialog leaves it alone", () => {
    const useApiHook = createMockOrvalHook({ content: [], totalElements: 0 });
    renderHook(() => adaptOrvalList(useApiHook)({ pagination: { type: "offset", page: 1, limit: 10 } }));
    expect(useApiHook.mock.calls[0]?.[1]).toEqual({ query: expect.objectContaining({ meta: { suppressErrorDialog: true } }) });
  });

  it("merges a caller's meta over the list's own, so a caller can ask for the dialog too", () => {
    const useApiHook = createMockOrvalHook({ content: [], totalElements: 0 });
    const options = { queryOptions: { meta: { suppressErrorDialog: false, source: "tile" } } };
    renderHook(() => adaptOrvalList(useApiHook, options)({ pagination: { type: "offset", page: 1, limit: 10 } }));
    expect(useApiHook.mock.calls[0]?.[1]).toEqual({ query: expect.objectContaining({ meta: { suppressErrorDialog: false, source: "tile" }, staleTime: 0 }) });
  });

  it("converts 1-based page to 0-based page", () => {
    const useApiHook = createMockOrvalHook({ content: [], totalElements: 0 });
    const useAdapted = adaptOrvalList(useApiHook);

    renderHook(() => useAdapted({ pagination: { type: "offset", page: 3, limit: 10 } }));

    expect(useApiHook).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, size: 10 }),
      expect.any(Object),
    );
  });

  it("converts sort to Spring Data format", () => {
    const useApiHook = createMockOrvalHook({ content: [], totalElements: 0 });
    const useAdapted = adaptOrvalList(useApiHook);

    renderHook(() =>
      useAdapted({
        pagination: { type: "offset", page: 1, limit: 10 },
        sort: { field: "name", direction: "desc" },
      }),
    );

    expect(useApiHook).toHaveBeenCalledWith(
      expect.objectContaining({ sort: ["name.desc"] }),
      expect.any(Object),
    );
  });

  it("extracts content and totalElements from Spring Data Page response", () => {
    const items = [{ id: 1, name: "A" }, { id: 2, name: "B" }];
    const useApiHook = createMockOrvalHook({
      content: items,
      totalElements: 42,
    });
    const useAdapted = adaptOrvalList<{ id: number; name: string }>(useApiHook);

    const { result } = renderHook(() => useAdapted({ pagination: { type: "offset", page: 1, limit: 10 } }));

    expect(result.current.data).toEqual(items);
    expect(result.current.total).toBe(42);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("passes undefined to hook when no params", () => {
    const useApiHook = createMockOrvalHook(undefined);
    const useAdapted = adaptOrvalList(useApiHook);

    renderHook(() => useAdapted());

    expect(useApiHook).toHaveBeenCalledWith(
      {},
      expect.any(Object),
    );
  });

  it("includes filter values in params (excluding _search and empty values)", () => {
    const useApiHook = createMockOrvalHook({ content: [], totalElements: 0 });
    const useAdapted = adaptOrvalList(useApiHook);

    renderHook(() =>
      useAdapted({
        pagination: { type: "offset", page: 1, limit: 10 },
        filters: {
          _search: "test",
          "status.equals": "active",
          "name.contains": "",
          "role.in": undefined,
          "tags.in": [],
        },
      }),
    );

    const callArgs = useApiHook.mock.calls[0][0];
    expect(callArgs["status.equals"]).toBe("active");
    expect(callArgs._search).toBeUndefined();
    expect(callArgs["name.contains"]).toBeUndefined();
    expect(callArgs["role.in"]).toBeUndefined();
    expect(callArgs["tags.in"]).toBeUndefined();
  });

  it("sends the search text under the searchKey it is given", () => {
    const useApiHook = createMockOrvalHook({ content: [], totalElements: 0 });
    const useAdapted = adaptOrvalList(useApiHook, { searchKey: SEARCHABLE_KEYWORD_PARAM });

    renderHook(() =>
      useAdapted({ pagination: { type: "offset", page: 1, limit: 10 }, filters: { _search: "  kim ", "status.equals": "active" } }),
    );

    const callArgs = useApiHook.mock.calls[0][0];
    expect(callArgs.keyword).toBe("kim");
    expect(callArgs["status.equals"]).toBe("active");
    expect(callArgs._search).toBeUndefined();
  });

  it("passes default staleTime, gcTime and list-read meta query options", () => {
    const useApiHook = createMockOrvalHook(undefined);
    const useAdapted = adaptOrvalList(useApiHook);

    renderHook(() => useAdapted());

    expect(useApiHook).toHaveBeenCalledWith(
      expect.anything(),
      { query: { staleTime: 0, gcTime: 0, placeholderData: expect.any(Function), meta: { suppressErrorDialog: true } } },
    );
  });

  it("merges custom query options with defaults", () => {
    const useApiHook = createMockOrvalHook(undefined);
    const useAdapted = adaptOrvalList(useApiHook, {
      queryOptions: { staleTime: 5000, refetchOnWindowFocus: true },
    });

    renderHook(() => useAdapted());

    expect(useApiHook).toHaveBeenCalledWith(
      expect.anything(),
      { query: { staleTime: 5000, gcTime: 0, placeholderData: expect.any(Function), refetchOnWindowFocus: true, meta: { suppressErrorDialog: true } } },
    );
  });

  it("applies transformFilters when provided", () => {
    const useApiHook = createMockOrvalHook({ content: [], totalElements: 0 });
    const transformFilters = vi.fn((filters: Record<string, unknown>) => ({
      ...filters,
      transformed: true,
    }));
    const useAdapted = adaptOrvalList(useApiHook, { transformFilters });

    renderHook(() =>
      useAdapted({
        pagination: { type: "offset", page: 1, limit: 10 },
        filters: { "status.equals": "active" },
      }),
    );

    expect(transformFilters).toHaveBeenCalledWith({ "status.equals": "active" });
    const callArgs = useApiHook.mock.calls[0][0];
    expect(callArgs.transformed).toBe(true);
  });

  it("handles loading state from hook", () => {
    const useApiHook = vi.fn().mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    });
    const useAdapted = adaptOrvalList(useApiHook);

    const { result } = renderHook(() => useAdapted());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBeUndefined();
  });

  it("handles error state from hook", () => {
    const err = new Error("fetch failed");
    const useApiHook = vi.fn().mockReturnValue({
      data: undefined,
      isLoading: false,
      error: err,
    });
    const useAdapted = adaptOrvalList(useApiHook);

    const { result } = renderHook(() => useAdapted());

    expect(result.current.error).toBe(err);
  });

  it("forwards the paused fetch state from the hook", () => {
    const useApiHook = vi.fn().mockReturnValue({
      data: undefined,
      isLoading: false,
      error: null,
      isPaused: true,
      failureCount: 1,
    });
    const useAdapted = adaptOrvalList(useApiHook);

    const { result } = renderHook(() => useAdapted());

    expect(result.current.isPaused).toBe(true);
    expect(result.current.failureCount).toBe(1);
  });

  it("leaves the fetch state undefined for hooks that do not report it", () => {
    const useApiHook = createMockOrvalHook({ content: [], totalElements: 0 });
    const useAdapted = adaptOrvalList(useApiHook);

    const { result } = renderHook(() => useAdapted());

    expect(result.current.isPaused).toBeUndefined();
    expect(result.current.failureCount).toBeUndefined();
  });
});

describe("adaptOrvalList while a changed request is in flight", () => {
  it("keeps the page it has as placeholder data, so the rows and the total do not go blank", () => {
    const useApiHook = vi.fn().mockReturnValue({ data: undefined, isLoading: false, error: null });
    adaptOrvalList(useApiHook)({});
    const placeholder = (useApiHook.mock.calls[0]?.[1] as { query: { placeholderData: (previous: unknown) => unknown } }).query.placeholderData;
    const page = { content: [{ id: 1 }], totalElements: 3 };
    expect(placeholder(page)).toBe(page);
  });

  const reported = (state: Record<string, unknown>) =>
    renderHook(() =>
      adaptOrvalList(() => ({ data: { content: [{ id: 1 }], totalElements: 3 }, isLoading: false, error: null, ...state }))(),
    ).result.current.isPlaceholderData;

  it("says that the page is the one of the request before, a request waiting for the network included", () => {
    expect(reported({ isPlaceholderData: true, fetchStatus: "fetching" })).toBe(true);
    expect(reported({ isPlaceholderData: true, fetchStatus: "paused" })).toBe(true);
    expect(reported({ isPlaceholderData: true })).toBe(true);
  });

  it("does not say so of the page a read that is turned off keeps, which nothing is on its way to replace", () => {
    expect(reported({ isPlaceholderData: true, fetchStatus: "idle" })).toBe(false);
  });

  it("does not say so of an answer read again in the background, and says nothing for a hook that does not tell", () => {
    expect(reported({ isPlaceholderData: false, fetchStatus: "fetching" })).toBe(false);
    expect(reported({})).toBeUndefined();
  });

  it("asks for the state of the fetch over a kept page alone, so a background read draws the list no more than before", () => {
    const asked = vi.fn();
    const answer = (isPlaceholderData: boolean) => ({
      data: { content: [], totalElements: 0 },
      isLoading: false,
      error: null,
      isPlaceholderData,
      get fetchStatus() {
        asked();
        return "fetching";
      },
    });
    renderHook(() => adaptOrvalList(() => answer(false))());
    expect(asked).not.toHaveBeenCalled();
    renderHook(() => adaptOrvalList(() => answer(true))());
    expect(asked).toHaveBeenCalled();
  });
});

describe("adaptOrvalList after a read that failed over an earlier answer", () => {
  const page = { content: [{ id: 1 }], totalElements: 3 };
  const reported = (state: Record<string, unknown>) =>
    renderHook(() => adaptOrvalList(() => ({ data: page, isLoading: false, error: null, dataUpdatedAt: 1000, ...state }))()).result.current;

  it("says when the rows it keeps were read, with their total", () => {
    const list = reported({ error: new Error("no answer") });
    expect(list).toMatchObject({ data: page.content, total: 3, answeredAt: 1000 });
  });

  it("says nothing of rows the last read answered, nor of a failure with no rows", () => {
    expect(reported({}).answeredAt).toBeUndefined();
    expect(reported({ data: undefined, error: new Error("no answer"), dataUpdatedAt: 0 }).answeredAt).toBeUndefined();
  });

  it("asks for the moment after a failure alone, so a background read draws the list no more than before", () => {
    const asked = vi.fn();
    const answer = (error: Error | null) => ({
      data: page,
      isLoading: false,
      error,
      get dataUpdatedAt() {
        asked();
        return 1000;
      },
    });
    renderHook(() => adaptOrvalList(() => answer(null))());
    expect(asked).not.toHaveBeenCalled();
    renderHook(() => adaptOrvalList(() => answer(new Error("no answer")))());
    expect(asked).toHaveBeenCalled();
  });
});
