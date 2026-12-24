// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { useSyncExternalStore, type ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import type { CrudForms, CrudNavigateOptions, CrudSearch } from "../../crud/patterns/crud-search";
import { ListDetailViewSwitch } from "../../crud/patterns/list-detail-view-switch";
import { useCrudNavigation, useCrudPageState } from "../../crud/patterns/use-crud-page";

afterEach(cleanup);

/** A history of addresses that records each move as a push or a replace, as a browser's does. */
function createHistory(initial: CrudSearch) {
  const entries: CrudSearch[] = [initial];
  let index = 0;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  return {
    entries,
    get current() {
      return entries[index] as CrudSearch;
    },
    navigate(search: CrudSearch, options?: CrudNavigateOptions) {
      // A router drops a key that holds no value, so the address never spells `mode=undefined`.
      const next = Object.fromEntries(Object.entries(search).filter(([, value]) => value !== undefined)) as CrudSearch;
      if (options?.replace) entries[index] = next;
      else {
        entries.splice(index + 1);
        entries.push(next);
        index += 1;
      }
      notify();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** A list page as a generated page composes it: the list, and the pane the view switch fills. */
function Page({ history, forms, renderNew, renderEdit }: { history: ReturnType<typeof createHistory>; forms?: CrudForms; renderNew?: () => ReactNode; renderEdit?: (id: string) => ReactNode }) {
  const search = useSyncExternalStore(history.subscribe, () => history.current);
  const nav = useCrudNavigation(search, history.navigate, { forms });
  const { state, fade } = useCrudPageState("panel", nav);
  return (
    <>
      <div data-testid="view">{nav.view}</div>
      <div data-testid="pane">
        <ListDetailViewSwitch state={state} fade={fade} renderDetail={(id) => <p>Record {id}</p>} renderNew={renderNew} renderEdit={renderEdit} />
      </div>
    </>
  );
}

const pane = () => screen.getByTestId("pane");
const view = () => screen.getByTestId("view").textContent;

describe("a list page that draws no form", () => {
  const noForms = { new: false, edit: false };

  it("opens the list for ?mode=new, with no pane, and corrects the address in place", () => {
    const history = createHistory({ mode: "new", tab: "cards" });
    render(<Page history={history} forms={noForms} />);
    expect(view()).toBe("list");
    expect(pane().innerHTML).toBe("");
    expect(history.current).toEqual({ tab: "cards" });
    // Replaced, not pushed: Back leaves the page instead of returning to the address that drew nothing.
    expect(history.entries).toHaveLength(1);
  });

  it("opens the record for ?id=…&mode=edit and corrects the address in place", async () => {
    const history = createHistory({ id: "7", mode: "edit" });
    render(<Page history={history} forms={noForms} />);
    await act(async () => undefined);
    expect(view()).toBe("detail");
    expect(pane().textContent).toBe("Record 7");
    expect(history.current).toEqual({ id: "7" });
    expect(history.entries).toHaveLength(1);
  });

  it("never draws an empty pane for a view it was moved to after it opened", async () => {
    const history = createHistory({ id: "7" });
    render(<Page history={history} forms={noForms} />);
    await act(async () => undefined);
    act(() => history.navigate({ id: "7", mode: "edit" }));
    expect(pane().textContent).toBe("Record 7");
    expect(history.current).toEqual({ id: "7" });
    act(() => history.navigate({ mode: "new" }));
    expect(view()).toBe("list");
    expect(history.current).toEqual({});
  });
});

describe("a list page that draws its forms", () => {
  it("opens them as addressed and moves no address", () => {
    const fresh = createHistory({ mode: "new" });
    render(<Page history={fresh} renderNew={() => <p>New form</p>} renderEdit={(id) => <p>Edit {id}</p>} />);
    expect(pane().textContent).toBe("New form");
    expect(fresh.current).toEqual({ mode: "new" });
    cleanup();
    const edit = createHistory({ id: "7", mode: "edit" });
    render(<Page history={edit} renderNew={() => <p>New form</p>} renderEdit={(id) => <p>Edit {id}</p>} />);
    expect(pane().textContent).toBe("Edit 7");
    expect(edit.current).toEqual({ id: "7", mode: "edit" });
    expect(edit.entries).toHaveLength(1);
  });
});
