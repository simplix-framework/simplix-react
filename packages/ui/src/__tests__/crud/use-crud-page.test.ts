// @vitest-environment jsdom
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";

import { useCrudNavigation, useCrudPageState } from "../../crud/patterns/use-crud-page";

describe("useCrudNavigation", () => {
  it("parses empty search as list view with no selected id", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() =>
      useCrudNavigation({}, onNavigate),
    );

    expect(result.current.view).toBe("list");
    expect(result.current.selectedId).toBeUndefined();
  });

  it("parses detail mode with id", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() =>
      useCrudNavigation({ id: "42" }, onNavigate),
    );

    expect(result.current.view).toBe("detail");
    expect(result.current.selectedId).toBe("42");
  });

  it("parses new mode", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() =>
      useCrudNavigation({ mode: "new" }, onNavigate),
    );

    expect(result.current.view).toBe("new");
    expect(result.current.selectedId).toBeUndefined();
  });

  it("parses edit mode with id", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() =>
      useCrudNavigation({ id: "7", mode: "edit" }, onNavigate),
    );

    expect(result.current.view).toBe("edit");
    expect(result.current.selectedId).toBe("7");
  });

  it("showList navigates to empty search (list view)", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() =>
      useCrudNavigation({ id: "42" }, onNavigate),
    );

    act(() => result.current.showList());
    expect(onNavigate).toHaveBeenCalledWith({});
  });

  it("showDetail navigates with id and detail mode", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() =>
      useCrudNavigation({}, onNavigate),
    );

    act(() => result.current.showDetail("99"));
    expect(onNavigate).toHaveBeenCalledWith({ id: "99" });
  });

  it("showNew navigates with new mode", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() =>
      useCrudNavigation({}, onNavigate),
    );

    act(() => result.current.showNew());
    expect(onNavigate).toHaveBeenCalledWith({ mode: "new" });
  });

  it("showEdit navigates with id and edit mode", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() =>
      useCrudNavigation({}, onNavigate),
    );

    act(() => result.current.showEdit("5"));
    expect(onNavigate).toHaveBeenCalledWith({ id: "5", mode: "edit" });
  });
});

describe("useCrudNavigation and the list filters", () => {
  const filters = { "status.in": ["FAILED"] };

  it("hands the address's filters over", () => {
    const { result } = renderHook(() => useCrudNavigation({ filters }, vi.fn()));
    expect(result.current.filters).toEqual(filters);
    expect(renderHook(() => useCrudNavigation({}, vi.fn())).result.current.filters).toBeUndefined();
  });

  // Opening a record from a filtered list and closing it returns to the same filtered list.
  it("carries them through every view", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() => useCrudNavigation({ tab: "t", filters }, onNavigate));
    act(() => result.current.showDetail("7"));
    expect(onNavigate).toHaveBeenLastCalledWith({ id: "7", tab: "t", filters });
    act(() => result.current.showEdit("7"));
    expect(onNavigate).toHaveBeenLastCalledWith({ id: "7", mode: "edit", tab: "t", filters });
    act(() => result.current.showNew());
    expect(onNavigate).toHaveBeenLastCalledWith({ mode: "new", tab: "t", filters });
    act(() => result.current.showList());
    expect(onNavigate).toHaveBeenLastCalledWith({ tab: "t", filters });
  });

  it("writes new filters with replace and keeps the rest of the address", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() => useCrudNavigation({ id: "7", tab: "t", filters }, onNavigate));
    act(() => result.current.setFilters({ "kind.equals": "A" }));
    expect(onNavigate).toHaveBeenCalledWith({ id: "7", tab: "t", filters: { "kind.equals": "A" } }, { replace: true });
    act(() => result.current.setFilters(undefined));
    expect(onNavigate).toHaveBeenLastCalledWith({ id: "7", tab: "t", filters: undefined }, { replace: true });
  });

  it("pushes a view change as it always did, with no second argument", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() => useCrudNavigation({ filters }, onNavigate));
    act(() => result.current.showDetail("7"));
    expect(onNavigate.mock.calls.at(-1)).toHaveLength(1);
  });

  // Back from a record that was just created opened the form again, empty, as if nothing had been saved.
  it("leaves a new form in place of its history entry, for the record it made and for the list", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() => useCrudNavigation({ mode: "new", tab: "t", filters }, onNavigate));
    act(() => result.current.showDetail("7"));
    expect(onNavigate).toHaveBeenLastCalledWith({ id: "7", tab: "t", filters }, { replace: true });
    act(() => result.current.showList());
    expect(onNavigate).toHaveBeenLastCalledWith({ tab: "t", filters }, { replace: true });
  });

  it("keeps its callbacks while the filters stay the same content", () => {
    const onNavigate = vi.fn();
    const { result, rerender } = renderHook(({ search }) => useCrudNavigation(search, onNavigate), {
      initialProps: { search: { filters: { "status.in": ["FAILED"] } } },
    });
    const first = result.current.showDetail;
    rerender({ search: { filters: { "status.in": ["FAILED"] } } });
    expect(result.current.showDetail).toBe(first);
    rerender({ search: { filters: { "status.in": ["PAUSED"] } } });
    expect(result.current.showDetail).not.toBe(first);
  });
});

describe("useCrudPageState", () => {
  function createNav(view: string, selectedId?: string) {
    return {
      view: view as "list" | "detail" | "new" | "edit",
      selectedId,
      showList: vi.fn(),
      showDetail: vi.fn(),
      showNew: vi.fn(),
      showEdit: vi.fn(),
    };
  }

  it("returns closePanel as undefined for page variant", () => {
    const nav = createNav("list");
    const { result } = renderHook(() =>
      useCrudPageState("page", nav),
    );
    expect(result.current.closePanel).toBeUndefined();
  });

  it("returns closePanel as showList for panel variant", () => {
    const nav = createNav("detail", "42");
    const { result } = renderHook(() =>
      useCrudPageState("panel", nav),
    );
    expect(result.current.closePanel).toBe(nav.showList);
  });

  it("returns closePanel as showList for dialog variant", () => {
    const nav = createNav("detail", "42");
    const { result } = renderHook(() =>
      useCrudPageState("dialog", nav),
    );
    expect(result.current.closePanel).toBe(nav.showList);
  });

  it("maps list view to empty in state", () => {
    const nav = createNav("list");
    const { result } = renderHook(() =>
      useCrudPageState("panel", nav),
    );
    expect(result.current.state.view).toBe("empty");
  });

  it("maps detail view to detail in state", () => {
    const nav = createNav("detail", "42");
    const { result } = renderHook(() =>
      useCrudPageState("panel", nav),
    );
    expect(result.current.state.view).toBe("detail");
    expect(result.current.state.selectedId).toBe("42");
  });

  it("maps new view to new in state", () => {
    const nav = createNav("new");
    const { result } = renderHook(() =>
      useCrudPageState("panel", nav),
    );
    expect(result.current.state.view).toBe("new");
    expect(result.current.state.selectedId).toBeNull();
  });

  it("provides fade transition result", () => {
    const nav = createNav("detail", "42");
    const { result } = renderHook(() =>
      useCrudPageState("panel", nav),
    );
    expect(result.current.fade).toBeDefined();
  });
});

describe("useCrudNavigation on a page without a form", () => {
  const noForms = { forms: { new: false, edit: false } };

  it("reads mode=new as the list, from the first render, and replaces the address", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() => useCrudNavigation({ mode: "new", tab: "t", filters: { "status.in": ["LOST"] } }, onNavigate, noForms));
    expect(result.current.view).toBe("list");
    expect(result.current.selectedId).toBeUndefined();
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith({ id: undefined, mode: undefined, tab: "t", filters: { "status.in": ["LOST"] } }, { replace: true });
  });

  it("reads mode=edit as the record's detail and replaces the address, keeping the record", () => {
    const onNavigate = vi.fn();
    const { result } = renderHook(() => useCrudNavigation({ id: "7", mode: "edit", tab: "t" }, onNavigate, noForms));
    expect(result.current.view).toBe("detail");
    expect(result.current.selectedId).toBe("7");
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith({ id: "7", mode: undefined, tab: "t" }, { replace: true });
  });

  it("keeps every other key of a wider address", () => {
    const onNavigate = vi.fn();
    renderHook(() => useCrudNavigation({ mode: "new", q: "card" } as { mode: "new"; q: string }, onNavigate, noForms));
    expect(onNavigate).toHaveBeenCalledWith({ id: undefined, mode: undefined, q: "card" }, { replace: true });
  });

  it("corrects once for an address, however often the page renders before the router answers", () => {
    const onNavigate = vi.fn();
    const { rerender } = renderHook(() => useCrudNavigation({ mode: "new" }, onNavigate, noForms));
    rerender();
    rerender();
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("judges each form apart: a page with a new form and no edit form opens new as addressed", () => {
    const onNavigate = vi.fn();
    const onlyNew = { forms: { edit: false } };
    expect(renderHook(() => useCrudNavigation({ mode: "new" }, onNavigate, onlyNew)).result.current.view).toBe("new");
    expect(renderHook(() => useCrudNavigation({ id: "7", mode: "edit" }, onNavigate, onlyNew)).result.current.view).toBe("detail");
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("leaves a page that draws both forms, and one that says nothing, as they were", () => {
    const onNavigate = vi.fn();
    expect(renderHook(() => useCrudNavigation({ mode: "new" }, onNavigate, { forms: { new: true, edit: true } })).result.current.view).toBe("new");
    expect(renderHook(() => useCrudNavigation({ id: "7", mode: "edit" }, onNavigate, {})).result.current.view).toBe("edit");
    expect(renderHook(() => useCrudNavigation({ id: "7", mode: "edit" }, onNavigate)).result.current.view).toBe("edit");
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("leaves the list and an open record alone", () => {
    const onNavigate = vi.fn();
    expect(renderHook(() => useCrudNavigation({}, onNavigate, noForms)).result.current.view).toBe("list");
    expect(renderHook(() => useCrudNavigation({ id: "7" }, onNavigate, noForms)).result.current.view).toBe("detail");
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
