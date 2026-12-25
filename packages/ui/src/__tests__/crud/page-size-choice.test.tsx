// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { useCrudList } from "../../crud/list/use-crud-list";
import { browserPageSizes, PageSizeProvider, type PageSizeStore } from "../../crud/shared";

function storage() {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

const limits: number[] = [];
const useRows = (params?: { pagination?: { limit?: number } }) => {
  limits.push(params?.pagination?.limit ?? 0);
  return { data: [], isLoading: false, error: null };
};

function list(store: PageSizeStore | undefined, defaultPageSize: number) {
  const held = { store };
  const wrapper = ({ children }: { children: ReactNode }) => createElement(PageSizeProvider, { store: held.store }, children);
  return { held, ...renderHook(() => useCrudList(useRows as never, { defaultPageSize }), { wrapper }) };
}

describe("the size of a list's page", () => {
  it("is the one the reader chose in another list that starts with as many rows, from the first request on", () => {
    const area = storage();
    const store = browserPageSizes("app.page-size:u1", area);
    const first = list(store, 20);
    act(() => first.result.current.pagination.setPageSize(50));
    expect(first.result.current.pagination.pageSize).toBe(50);
    first.unmount();
    limits.length = 0;
    expect(list(store, 20).result.current.pagination.pageSize).toBe(50);
    expect(new Set(limits)).toEqual(new Set([50]));
    expect(list(store, 10).result.current.pagination.pageSize).toBe(10);
  });

  it("keeps nothing once the reader goes back to the size the lists start with", () => {
    const area = storage();
    const { result } = list(browserPageSizes("p", area), 20);
    act(() => result.current.pagination.setPageSize(100));
    expect([...area.kept]).toEqual([["p:20", "100"]]);
    act(() => result.current.pagination.setPageSize(20));
    expect(area.kept.size).toBe(0);
  });

  it("is read again where another account's store is given, and stays where there is none", () => {
    const area = storage();
    area.setItem("p:20", "50");
    const { result, rerender, held } = list(undefined, 20);
    act(() => result.current.pagination.setPageSize(30));
    expect(result.current.pagination.pageSize).toBe(30);
    held.store = browserPageSizes("p", area);
    rerender();
    expect(result.current.pagination.pageSize).toBe(50);
    held.store = undefined;
    rerender();
    expect(result.current.pagination.pageSize).toBe(50);
  });

  it("takes no size from an entry that holds none", () => {
    const area = storage();
    for (const bad of ["", "0", "-5", "1.5", "many", "100000"]) {
      area.setItem("p:20", bad);
      expect(browserPageSizes("p", area).read(20), bad).toBeUndefined();
    }
  });
});
