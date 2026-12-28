// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { createTanstackListPlaces, type TanstackHistoryLike, type TanstackListPlaces } from "../../adapters/tanstack-router";
import { useCrudList } from "../../crud/list/use-crud-list";
import { ListPlaceProvider } from "../../crud/shared";

afterEach(() => {
  cleanup();
  total = 175;
});

/** A history that counts its entries and names its moves as TanStack Router's does. */
function memoryHistory(first: string) {
  const entries = [first];
  let index = 0;
  const listeners = new Set<(event: { action: { type: string } }) => void>();
  const say = (type: string) => listeners.forEach((listener) => listener({ action: { type } }));
  const history: TanstackHistoryLike = {
    get location() {
      return { pathname: entries[index]!.split("?")[0]!, state: { __TSR_index: index } };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return {
    history,
    push(path: string) {
      entries.splice(++index, Infinity, path);
      say("PUSH");
    },
    replace(path: string) {
      entries[index] = path;
      say("REPLACE");
    },
    go(by: number) {
      index += by;
      say(by < 0 ? "BACK" : "FORWARD");
    },
  };
}

const asked: unknown[] = [];
let total = 175;
const useRows = (params?: { pagination?: { page: number; limit: number } }) => {
  asked.push(params);
  const { page = 1, limit = 20 } = params?.pagination ?? {};
  return { data: Array.from({ length: Math.max(0, Math.min(limit, total - (page - 1) * limit)) }, (_, index) => ({ id: index })), total, isLoading: false, error: null };
};
const PEOPLE = { value: undefined, onChange: () => {}, controls: [] };
const COMPANIES = { ...PEOPLE, controls: [] };

function openList(store: TanstackListPlaces | undefined, addressed: typeof PEOPLE | undefined = PEOPLE) {
  const wrapper = ({ children }: { children: ReactNode }) => createElement(ListPlaceProvider, { store }, children);
  return renderHook(() => useCrudList(useRows as never, { defaultPageSize: 20, defaultSort: { field: "createdAt", direction: "desc" }, addressedFilters: addressed as never }), { wrapper });
}
type OpenList = ReturnType<typeof openList>;
const stands = ({ result }: OpenList) => ({ search: result.current.filters.search, sort: result.current.sort.field, direction: result.current.sort.direction, page: result.current.pagination.page });
const ANEW = { search: "", sort: "createdAt", direction: "desc", page: 1 };

/** Searches, sorts and turns to a page, in the order a reader does. */
function leaveAt(list: OpenList, search: string, page: number) {
  act(() => list.result.current.filters.setSearch(search));
  act(() => list.result.current.sort.setSort("name", "asc"));
  act(() => list.result.current.pagination.setPage(page));
}

function startAt(path = "/people") {
  const router = memoryHistory(path);
  const store = createTanstackListPlaces(router.history);
  store.follow();
  return { ...router, store };
}

describe("the place a reader left a list at", () => {
  it("is found again by going back to the list, from the first request on", () => {
    const at = startAt();
    const people = openList(at.store);
    leaveAt(people, "Olivia", 3);
    at.push("/companies");
    people.unmount();
    openList(at.store).unmount();
    at.go(-1);
    asked.length = 0;
    const again = openList(at.store);
    expect(stands(again)).toEqual({ search: "Olivia", sort: "name", direction: "asc", page: 3 });
    expect(asked[0]).toMatchObject({ filters: { _search: "Olivia" }, sort: { field: "name", direction: "asc" }, pagination: { page: 3 } });
  });

  it("is found again through the entry a record was opened in beside the list", () => {
    const at = startAt();
    const people = openList(at.store);
    leaveAt(people, "Olivia", 2);
    at.push("/people?id=1");
    at.push("/companies");
    people.unmount();
    at.go(-1);
    const again = openList(at.store);
    expect(stands(again)).toMatchObject({ search: "Olivia", page: 2 });
    // What is changed there is what stands in the entry before it too: it is one list.
    act(() => again.result.current.filters.setSearch("Maya"));
    at.go(-1);
    at.go(1);
    again.unmount();
    expect(stands(openList(at.store))).toMatchObject({ search: "Maya", page: 1 });
  });

  it("is no place of a list opened anew", () => {
    const at = startAt();
    const people = openList(at.store);
    leaveAt(people, "Olivia", 3);
    at.push("/companies");
    people.unmount();
    at.push("/people");
    expect(stands(openList(at.store))).toEqual(ANEW);
  });

  it("goes with the entries a new way drops, and with an entry another screen took", () => {
    const at = startAt("/dashboard");
    at.push("/people");
    const people = openList(at.store);
    leaveAt(people, "Olivia", 3);
    at.go(-1);
    people.unmount();
    at.push("/people");
    const anew = openList(at.store);
    expect(stands(anew)).toEqual(ANEW);
    leaveAt(anew, "Maya", 2);
    at.replace("/companies");
    anew.unmount();
    expect(stands(openList(at.store))).toEqual(ANEW);
  });

  it("is not written by a list whose screen is being left", () => {
    const at = startAt();
    openList(at.store).unmount();
    at.push("/companies");
    const companies = openList(at.store);
    at.go(-1);
    leaveAt(companies, "Acme", 4);
    companies.unmount();
    expect(stands(openList(at.store))).toEqual(ANEW);
  });

  it("is found by its own list alone, where a list was drawn after the address had moved on", () => {
    const at = startAt("/companies");
    // The people were on their way when the reader pressed back: they are drawn at the address of the companies.
    leaveAt(openList(at.store), "Olivia", 3);
    cleanup();
    expect(stands(openList(at.store, COMPANIES))).toEqual(ANEW);
  });

  it("is kept for the list of a page alone, and by a store alone", () => {
    const at = startAt();
    const wrapper = ({ children }: { children: ReactNode }) => createElement(ListPlaceProvider, { store: at.store }, children);
    const inside = renderHook(() => useCrudList(useRows as never, { defaultPageSize: 20 }), { wrapper });
    act(() => inside.result.current.filters.setSearch("Olivia"));
    cleanup();
    expect(stands(openList(at.store))).toEqual(ANEW);
    cleanup();
    leaveAt(openList(undefined), "Olivia", 3);
    cleanup();
    expect(stands(openList(undefined))).toEqual(ANEW);
  });

  it("is the last page there is, where the rows of the page left are gone by the way back", () => {
    const at = startAt();
    const people = openList(at.store);
    leaveAt(people, "Olivia", 9);
    at.push("/companies");
    people.unmount();
    total = 41;
    at.go(-1);
    const again = openList(at.store);
    expect(stands(again)).toMatchObject({ search: "Olivia", page: 3 });
    expect(again.result.current.data).toHaveLength(1);
    // The same for a row deleted on the last page, and nothing moves where nothing is left.
    total = 40;
    again.rerender();
    expect(stands(again).page).toBe(2);
    total = 0;
    again.rerender();
    expect(stands(again).page).toBe(2);
  });
});
