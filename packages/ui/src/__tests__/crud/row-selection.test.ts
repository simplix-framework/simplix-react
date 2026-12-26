// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useCrudList, type ListHook } from "../../crud/list/use-crud-list";
import { useRowSelection } from "../../crud/list/use-row-selection";

interface Person {
  readonly id: string;
  readonly name: string;
}

const person = (id: string): Person => ({ id, name: `name ${id}` });
const PEOPLE = ["a", "b", "c", "d", "e"].map(person);
const byId = (row: Person) => row.id;
const idsOf = (rows: readonly Person[], selected: Set<number>) => [...selected].map((index) => rows[index]?.id);

describe("the selection of a list's rows by record", () => {
  it("keeps a row selected where it stands after the list was read again with a new record first", () => {
    const { result, rerender } = renderHook(({ rows }) => useRowSelection(rows, byId), { initialProps: { rows: PEOPLE.slice(0, 3) } });
    act(() => result.current.toggle(0));
    act(() => result.current.toggle(2));
    rerender({ rows: [person("new"), ...PEOPLE.slice(0, 3)] });
    expect(result.current.rows.map(byId)).toEqual(["a", "c"]);
    expect([...result.current.selected]).toEqual([1, 3]);
    expect(result.current.isSelected(0)).toBe(false);
  });

  it("lets a row go that is drawn no longer, and does not bring it back with the page", () => {
    const { result, rerender } = renderHook(({ rows }) => useRowSelection(rows, byId), { initialProps: { rows: PEOPLE.slice(0, 2) } });
    act(() => result.current.toggleAll());
    expect(result.current.rows).toHaveLength(2);
    rerender({ rows: PEOPLE.slice(2, 4) });
    expect(result.current.selected.size).toBe(0);
    rerender({ rows: PEOPLE.slice(0, 2) });
    expect(result.current.selected.size).toBe(0);
  });

  it("selects every row, and lets them all go where every one is selected", () => {
    const { result } = renderHook(() => useRowSelection(PEOPLE, byId));
    act(() => result.current.toggle(1));
    act(() => result.current.toggleAll());
    expect(result.current.rows).toHaveLength(PEOPLE.length);
    act(() => result.current.toggleAll());
    expect(result.current.rows).toHaveLength(0);
  });

  it("answers nothing for a place no row stands at", () => {
    const { result } = renderHook(() => useRowSelection(PEOPLE, byId));
    act(() => result.current.toggle(99));
    expect(result.current.rows).toHaveLength(0);
  });
});

/** A server list of {@link PEOPLE}, two to a page, sorted as it is asked. */
const usePeople: ListHook<Person> = (params) => {
  const { pagination, sort } = (params ?? {}) as { pagination?: { page: number; limit: number }; sort?: { direction: string } };
  const ordered = sort?.direction === "desc" ? [...PEOPLE].reverse() : PEOPLE;
  const from = ((pagination?.page ?? 1) - 1) * (pagination?.limit ?? 2);
  return { data: ordered.slice(from, from + (pagination?.limit ?? 2)), total: PEOPLE.length, isLoading: false, error: null };
};

describe("the selection of useCrudList", () => {
  const list = (rowId?: (row: Person) => string) => renderHook(() => useCrudList<Person>(usePeople, { defaultPageSize: 2, defaultSort: { field: "id", direction: "asc" }, rowId }));

  it.each([["by record", byId], ["by position", undefined]] as const)("names no row of the next page, %s", (_, rowId) => {
    const { result } = list(rowId);
    act(() => result.current.selection.toggleAll(result.current.data));
    expect(result.current.selection.selected.size).toBe(2);
    act(() => result.current.pagination.setPage(2));
    expect(result.current.data.map(byId)).toEqual(["c", "d"]);
    expect(result.current.selection.selected.size).toBe(0);
  });

  it("follows a selected record through a sort that keeps it on the page", () => {
    const { result } = list(byId);
    act(() => result.current.pagination.setPageSize(5));
    act(() => result.current.selection.toggle(0));
    act(() => result.current.sort.setSort("id", "desc"));
    expect(idsOf(result.current.data, result.current.selection.selected)).toEqual(["a"]);
  });

  it.each([
    ["a sort", (now: ReturnType<typeof useCrudList<Person>>) => now.sort.setSort("id", "desc")],
    ["a search", (now: ReturnType<typeof useCrudList<Person>>) => now.filters.setSearch("a")],
    ["a filter", (now: ReturnType<typeof useCrudList<Person>>) => now.filters.commitValue("name.contains", "a")],
    ["a page size", (now: ReturnType<typeof useCrudList<Person>>) => now.pagination.setPageSize(5)],
  ] as const)("lets a selection of positions go on %s", (_, change) => {
    const { result } = list();
    act(() => result.current.selection.toggle(1));
    expect(result.current.selection.isSelected(1)).toBe(true);
    act(() => change(result.current));
    expect(result.current.selection.selected.size).toBe(0);
  });
});
