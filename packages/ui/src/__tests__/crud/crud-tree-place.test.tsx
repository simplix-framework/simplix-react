// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createTanstackListPlaces, type TanstackHistoryLike } from "../../adapters/tanstack-router";
import { ListPlaceProvider, type ListPlaceStore } from "../../crud/shared";
import { CrudTree } from "../../crud/tree";

vi.mock("@simplix-react/i18n/react", () => ({ useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }) }));

afterEach(cleanup);

interface Unit {
  readonly id: string;
  readonly name: string;
  readonly children: Unit[];
}
const unit = (id: string, ...children: Unit[]): Unit => ({ id, name: `Unit ${id}`, children });
/** a > b > c > d, with e beside b and f under e; g stands alone with h under it. */
const UNITS = [unit("a", unit("b", unit("c", unit("d"))), unit("e", unit("f"))), unit("g", unit("h"))];

/** The history of a router: where the reader stands, and the ways they go. */
function startAt(first: string) {
  const entries = [first];
  let index = 0;
  const listeners = new Set<(event: { action: { type: string } }) => void>();
  const history: TanstackHistoryLike = {
    get location() {
      return { pathname: entries[index]!.split("?")[0]!, state: { __TSR_index: index } };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  const store = createTanstackListPlaces(history);
  store.follow();
  return {
    store,
    push(path: string) {
      entries.splice(++index, Infinity, path);
      listeners.forEach((listener) => listener({ action: { type: "PUSH" } }));
    },
    back() {
      index -= 1;
      listeners.forEach((listener) => listener({ action: { type: "BACK" } }));
    },
  };
}

interface Opened {
  readonly placeKey?: string | undefined;
  readonly units?: Unit[];
  readonly revealed?: string | null;
}
const tree = (store: ListPlaceStore | undefined, { units = UNITS, revealed, ...named }: Opened = {}) => (
  <ListPlaceProvider store={store}>
    <CrudTree placeKey="unit" {...named}>
      <CrudTree.Toolbar count={1}>
        <CrudTree.Search />
        <CrudTree.ExpandToggle />
      </CrudTree.Toolbar>
      <CrudTree.Table<Unit> data={units} tree={{ initialExpandedDepth: 2, initialRevealedId: revealed }} searchFields={["name"]}>
        <CrudTree.Column<Unit> field="name" header="Name" />
      </CrudTree.Table>
    </CrudTree>
  </ListPlaceProvider>
);
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-testid^="tree-row-"]')].map((row) => row.dataset.testid!.replace("tree-row-", "")).join(" ");
const press = (id: string) => fireEvent.click(screen.getByTestId(`tree-row-${id}`).querySelector("button")!);
const search = () => screen.getByRole<HTMLInputElement>("searchbox");
const OPENS_AT = "a b c e f g h";

describe("the nodes a reader left a tree with", () => {
  it("stand as they were once the record that took the tree's place is closed, by a button or by going back", () => {
    const at = startAt("/units");
    render(tree(at.store));
    expect(rows()).toBe(OPENS_AT);
    press("c");
    press("g");
    press("e");
    expect(rows()).toBe("a b c d e g");
    for (const close of [() => at.push("/units"), at.back]) {
      at.push("/units?id=d");
      cleanup();
      close();
      render(tree(at.store));
      expect(rows()).toBe("a b c d e g");
    }
  });

  it("stand as they were after another screen, and anew where the tree is opened from the menu", () => {
    const at = startAt("/units");
    render(tree(at.store));
    fireEvent.click(screen.getByRole("button", { name: "tree.collapseAll" }));
    expect(rows()).toBe("a g");
    at.push("/people");
    cleanup();
    at.back();
    render(tree(at.store));
    expect(rows()).toBe("a g");
    at.push("/people");
    cleanup();
    at.push("/units");
    render(tree(at.store));
    expect(rows()).toBe(OPENS_AT);
  });

  it("come back while the tree is still being read, and with what the reader searched for", () => {
    const at = startAt("/units");
    render(tree(at.store));
    press("c");
    fireEvent.change(search(), { target: { value: "unit f" } });
    expect(rows()).toBe("a e f");
    at.push("/units?id=f");
    cleanup();
    at.push("/units");
    const { rerender } = render(tree(at.store, { units: [] }));
    rerender(tree(at.store));
    expect(search().value).toBe("unit f");
    expect(rows()).toBe("a e f");
    fireEvent.change(search(), { target: { value: "" } });
    expect(rows()).toBe("a b c d e f g h");
  });

  it("are not kept of a tree nobody folded, whose new records open as the first ones did", () => {
    const at = startAt("/units");
    render(tree(at.store));
    press("g");
    press("g");
    at.push("/units?mode=new");
    cleanup();
    at.push("/units");
    render(tree(at.store, { units: [...UNITS, unit("i", unit("j"))] }));
    expect(rows()).toBe(`${OPENS_AT} i j`);
  });

  it.each([
    ["the key of another tree", true, "unit", "place"],
    ["no key", true, undefined, undefined],
    ["no store", false, "unit", "unit"],
  ])("are not found by a tree with %s", (_, stored, left, opened) => {
    const at = startAt("/units");
    const store = stored ? at.store : undefined;
    render(tree(store, { placeKey: left }));
    press("g");
    expect(rows()).toBe("a b c e f g");
    cleanup();
    render(tree(store, { placeKey: opened }));
    expect(rows()).toBe(OPENS_AT);
  });
});

describe("the node a tree is opened at", () => {
  it("is in sight however deep it stands, and what stood open for it stays with the reader", () => {
    const at = startAt("/units?id=d");
    const { rerender } = render(tree(at.store, { units: [], revealed: "d" }));
    rerender(tree(at.store, { revealed: "d" }));
    expect(rows()).toBe("a b c d e f g h");
    at.push("/units?id=h");
    cleanup();
    at.push("/units");
    render(tree(at.store, { revealed: "h" }));
    expect(rows()).toBe("a b c d e f g h");
  });

  it("does not unfold what the reader had folded", () => {
    const at = startAt("/units");
    render(tree(at.store));
    press("b");
    at.push("/units?id=c");
    cleanup();
    at.push("/units");
    render(tree(at.store, { revealed: "d" }));
    expect(rows()).toBe("a b e f g h");
  });

  it("is passed over where the tree does not hold it", () => {
    render(tree(undefined, { revealed: "gone" }));
    expect(rows()).toBe(OPENS_AT);
  });
});
