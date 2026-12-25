// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { adaptForcedList, forcedScope, pendingForced } from "../../crud/entity/forced-list";
import type { OrvalListHookLike } from "../../crud/list/adapt-orval-list";
import { useCrudList } from "../../crud/list/use-crud-list";

interface Row {
  id: string;
}

/** A generated hook over React Query: a query that is not enabled has read nothing and is not loading. */
function serverOf(rows: Row[], extra: Record<string, unknown> = {}) {
  return vi.fn<OrvalListHookLike>((_params, options) =>
    (options as { query?: { enabled?: boolean } } | undefined)?.query?.enabled === false
      ? { data: undefined, isLoading: false, error: null }
      : { data: { content: rows, totalElements: rows.length }, isLoading: false, error: null, ...extra },
  );
}

function listUnder(forced: Record<string, unknown>, server = serverOf([{ id: "1" }]), options?: { queryOptions: { enabled: boolean } }) {
  return renderHook(() => useCrudList<Row>(adaptForcedList<Row>(server, forced, options), { scopeKey: forcedScope(forced) })).result.current;
}

describe("a list held by a forced value it does not have", () => {
  it("is loading while the value is being read, its total included", () => {
    const list = listUnder(pendingForced({ "siteId.equals": undefined }));
    expect(list.isLoading).toBe(true);
    expect(list.filters.isLoading).toBe(true);
    expect(list.emptyReason).toBeNull();
  });

  it("is empty and settled where there is no value to come", () => {
    const list = listUnder({ "siteId.equals": undefined });
    expect(list.isLoading).toBe(false);
    expect(list.filters.isLoading).toBe(false);
    expect(list.emptyReason).toBe("no-data");
  });

  it("asks the server for nothing in either case", () => {
    for (const forced of [pendingForced({ "siteId.equals": undefined }), { "siteId.equals": undefined }]) {
      const server = serverOf([{ id: "1" }]);
      listUnder(forced, server);
      expect(server.mock.calls.every(([, options]) => options?.query?.enabled === false)).toBe(true);
    }
  });

  it("keeps no page of the request before, whatever the held query still holds", () => {
    const kept = vi.fn<OrvalListHookLike>(() => ({
      data: { content: [{ id: "1" }], totalElements: 1 },
      isLoading: false,
      error: null,
      isPlaceholderData: true,
    }));
    const list = listUnder({ "siteId.equals": undefined }, kept);
    expect(list.data).toEqual([]);
    expect(list.isReadingAnew).toBe(false);
  });

  it("answers as the server does once the value is there", () => {
    const list = listUnder({ "siteId.equals": "s1" });
    expect(list.data).toEqual([{ id: "1" }]);
    expect(list.pagination.total).toBe(1);
  });
});

describe("a list held for another reason", () => {
  it("stays settled where the caller turned its read off", () => {
    expect(listUnder({ "visitorId.equals": "v1" }, serverOf([]), { queryOptions: { enabled: false } }).isLoading).toBe(false);
  });

  it("stays unavailable where the read is paused offline", () => {
    const list = listUnder({ "visitorId.equals": "v1" }, serverOf([], { isPaused: true }));
    expect(list.isLoading).toBe(false);
    expect(list.emptyReason).toBe("unavailable");
  });
});

describe("pendingForced", () => {
  it("is kept by a spread copy, and is no parameter", () => {
    const forced = { ...pendingForced({ "siteId.equals": undefined }) };
    expect(listUnder(forced).isLoading).toBe(true);
    expect(Object.keys(forced)).toEqual(["siteId.equals"]);
    expect(forcedScope(forced)).toBe(forcedScope({ "siteId.equals": undefined }));
  });
});
