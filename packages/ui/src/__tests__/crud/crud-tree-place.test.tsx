// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  /** The node the page was opened at, and the one the reader is at. */
  readonly revealed?: string | null;
  readonly at?: string | null;
}
const tree = (store: ListPlaceStore | undefined, { units = UNITS, revealed, at, ...named }: Opened = {}) => (
  <ListPlaceProvider store={store}>
    <CrudTree placeKey="unit" {...named}>
      <CrudTree.Toolbar count={1}>
        <CrudTree.Search />
        <CrudTree.ExpandToggle />
      </CrudTree.Toolbar>
      <CrudTree.Table<Unit> data={units} tree={{ initialExpandedDepth: 2, initialRevealedId: revealed, revealedId: at }} searchFields={["name"]}>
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
    render(tree(undefined, { revealed: "gone", at: "gone" }));
    expect(rows()).toBe(OPENS_AT);
  });
});

describe("the node the reader is at", () => {
  /** The nodes with one more under `parent`. */
  const within = (parent: string, child: Unit, units: Unit[] = UNITS): Unit[] =>
    units.map((one) => ({ ...one, children: [...within(parent, child, one.children), ...(one.id === parent ? [child] : [])] }));
  /** Leaves a tree with e folded and the first levels open beside it. */
  const leftFolded = () => {
    const at = startAt("/units");
    render(tree(at.store));
    press("e");
    at.push("/units?id=new");
    cleanup();
    at.push("/units");
    return at;
  };

  it("is in sight over the folds of a reader who comes back, which stand elsewhere", () => {
    const at = leftFolded();
    // d has had no node under it, so nobody could have unfolded it.
    render(tree(at.store, { units: within("d", unit("new")), at: "new" }));
    expect(rows()).toBe("a b c d new e g h");
  });

  it("is in sight once the tree that is read again holds it, and once it was moved, and is folded away by the reader alone", () => {
    const at = leftFolded();
    const { rerender } = render(tree(at.store, { at: "new" }));
    const left = "a b c e g h";
    expect(rows()).toBe(left);
    const made = within("e", unit("new"));
    rerender(tree(at.store, { units: made, at: "new" }));
    expect(rows()).toBe("a b c e f new g h");
    press("e");
    rerender(tree(at.store, { units: [...made], at: "new" }));
    expect(rows()).toBe(left);
    rerender(tree(at.store, { units: within("d", unit("new")), at: "new" }));
    expect(rows()).toBe("a b c d new e g h");
  });

  it("is in sight when it is named after the tree holds it", () => {
    const at = leftFolded();
    const units = within("e", unit("new"));
    const { rerender } = render(tree(at.store, { units }));
    expect(rows()).toBe("a b c e g h");
    rerender(tree(at.store, { units, at: "new" }));
    expect(rows()).toBe("a b c e f new g h");
  });

  it("stays folded away where the reader folded it and comes back to the page opened at it, until it is moved", () => {
    const at = leftFolded();
    const { rerender } = render(tree(at.store, { units: [], revealed: "f", at: "f" }));
    rerender(tree(at.store, { revealed: "f", at: "f" }));
    expect(rows()).toBe("a b c e g h");
    const moved = within("d", unit("f"), [unit("a", unit("b", unit("c", unit("d"))), unit("e")), unit("g", unit("h"))]);
    rerender(tree(at.store, { units: moved, revealed: "f", at: "f" }));
    expect(rows()).toBe("a b c d f e g h");
  });

  describe("and its row", () => {
    const original = Element.prototype.scrollIntoView;
    const scrolls = vi.fn();
    /** The rows that were scrolled to since the last look, by the nearest edge and clear of the table's head. */
    const scrolledTo = () => {
      const ids = scrolls.mock.contexts.map((row) => (row as HTMLElement).dataset.testid!.replace("tree-row-", ""));
      for (const [how] of scrolls.mock.calls) expect(how).toEqual({ block: "nearest" });
      for (const row of scrolls.mock.contexts) expect((row as HTMLElement).style.scrollMarginTop).toBe("32px");
      scrolls.mockClear();
      return ids;
    };
    beforeEach(() => {
      Element.prototype.scrollIntoView = scrolls;
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this.tagName === "THEAD" ? 32 : 0;
      });
    });
    afterEach(() => {
      Element.prototype.scrollIntoView = original;
      vi.restoreAllMocks();
      scrolls.mockClear();
    });

    it("is scrolled to once, when it is made and when it is moved, and not as the tree is read again or folded", () => {
      const { rerender } = render(tree(undefined));
      const made = within("e", unit("new"));
      rerender(tree(undefined, { units: made, at: "new" }));
      expect(scrolledTo()).toEqual(["new"]);
      rerender(tree(undefined, { units: [...made], at: "new" }));
      press("e");
      press("e");
      expect(rows()).toContain("new");
      expect(scrolledTo()).toEqual([]);
      rerender(tree(undefined, { units: within("d", unit("new")), at: "new" }));
      expect(rows()).toBe("a b c d new e f g h");
      expect(scrolledTo()).toEqual(["new"]);
    });

    it("is scrolled to once the tree holds it, which may be after it was named", () => {
      const { rerender } = render(tree(undefined));
      rerender(tree(undefined, { at: "new" }));
      expect(scrolledTo()).toEqual([]);
      rerender(tree(undefined, { units: within("c", unit("new")), at: "new" }));
      expect(scrolledTo()).toEqual(["new"]);
    });

    it("stays where it is while the tree is drawn at it, folded or read late, until it is moved", () => {
      const at = leftFolded();
      const { rerender } = render(tree(at.store, { units: [], revealed: "f", at: "f" }));
      rerender(tree(at.store, { revealed: "f", at: "f" }));
      press("e");
      expect(rows()).toContain("e f");
      expect(scrolledTo()).toEqual([]);
      const moved = within("d", unit("f"), [unit("a", unit("b", unit("c", unit("d"))), unit("e")), unit("g", unit("h"))]);
      rerender(tree(at.store, { units: moved, revealed: "f", at: "f" }));
      expect(scrolledTo()).toEqual(["f"]);
    });

    it("is scrolled to where the tree is opened anew at it, and left alone once the reader comes back", () => {
      const at = startAt("/units?id=d");
      const { rerender } = render(tree(at.store, { units: [], revealed: "d", at: "d" }));
      rerender(tree(at.store, { revealed: "d", at: "d" }));
      expect(scrolledTo()).toEqual(["d"]);
      at.push("/people");
      cleanup();
      at.back();
      render(tree(at.store, { revealed: "d", at: "d" }));
      expect(rows()).toContain("c d");
      expect(scrolledTo()).toEqual([]);
      // Nothing keeps a place of this tree, so nobody can tell the two apart.
      cleanup();
      render(tree(undefined, { revealed: "d", at: "d" }));
      expect(scrolledTo()).toEqual([]);
    });

    describe("while the page takes its shape", () => {
      let watched: { readonly around: Element[]; readonly resized: () => void }[];
      /** A box changes its size, as the one the tree scrolls in does while the record beside it is drawn. */
      const resize = (box: Element) => watched.filter(({ around }) => around.includes(box)).forEach(({ resized }) => resized());
      beforeEach(() => {
        watched = [];
        vi.stubGlobal("ResizeObserver", class {
          readonly #watch: { around: Element[]; resized: () => void };
          constructor(resized: () => void) {
            this.#watch = { around: [], resized };
            watched.push(this.#watch);
          }
          observe = (box: Element) => void this.#watch.around.push(box);
          unobserve = () => {};
          disconnect = () => void (this.#watch.around = []);
        });
      });
      afterEach(() => void vi.unstubAllGlobals());

      const openedAt = (id: string) => {
        const at = startAt(`/units?id=${id}`);
        const page = (revealed: string) => <div data-testid="box">{tree(at.store, { revealed: id, at: revealed })}</div>;
        const { rerender, unmount } = render(page(id));
        expect(scrolledTo()).toEqual([id]);
        return { goTo: (other: string) => rerender(page(other)), unmount };
      };
      const box = () => screen.getByTestId("box");

      it("is brought back when the box it scrolls in or the table changes its size", () => {
        openedAt("d");
        resize(box());
        resize(document.querySelector("table")!);
        expect(scrolledTo()).toEqual(["d", "d"]);
      });

      it.each(["wheel", "touchstart", "pointerdown", "keydown"])("is left to the reader once they act (%s)", (act) => {
        openedAt("d");
        window.dispatchEvent(new Event(act));
        resize(box());
        expect(scrolledTo()).toEqual([]);
      });

      it("gives way to the next node, and to a tree that goes away", () => {
        const { goTo, unmount } = openedAt("d");
        goTo("h");
        expect(scrolledTo()).toEqual(["h"]);
        resize(box());
        expect(scrolledTo()).toEqual(["h"]);
        const held = box();
        unmount();
        resize(held);
        expect(scrolledTo()).toEqual([]);
      });
    });

    it("is not scrolled to later on where a search had left it out", () => {
      const { rerender } = render(tree(undefined));
      fireEvent.change(search(), { target: { value: "unit h" } });
      rerender(tree(undefined, { units: within("e", unit("new")), at: "new" }));
      expect(rows()).toBe("g h");
      fireEvent.change(search(), { target: { value: "" } });
      expect(rows()).toContain("new");
      expect(scrolledTo()).toEqual([]);
    });
  });

  describe("and the focus in its row", () => {
    const button = (id: string) => screen.getByTestId(`tree-row-${id}`).querySelector("button")!;
    /** The node whose row holds the focus. */
    const heldBy = () => document.activeElement?.closest<HTMLElement>("tr")?.dataset.testid?.replace("tree-row-", "");
    const without = (id: string, units: Unit[] = UNITS): Unit[] => units.filter((one) => one.id !== id).map((one) => ({ ...one, children: without(id, one.children) }));

    /** Whether the reader is at the keyboard, which a browser tells by the control that shows the focus. */
    let atKeyboard: boolean;
    beforeEach(() => {
      atKeyboard = true;
      const matches = Element.prototype.matches;
      vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
        return selector === ":focus-visible" ? atKeyboard && this === document.activeElement : matches.call(this, selector);
      });
    });
    afterEach(() => void vi.restoreAllMocks());

    it.each([
      ["further down", "h"],
      ["further up", "b"],
      ["under a node that was folded", "c"],
      ["under a node that held none", "d"],
    ])("goes with a row that moves %s", (_, parent) => {
      const { rerender } = render(tree(undefined, { at: "e" }));
      const moved = button("e");
      moved.focus();
      const elsewhere = within(parent, unit("e", unit("f")), without("e"));
      rerender(tree(undefined, { units: elsewhere, at: "e" }));
      expect(rows().split(" ")).toContain("e");
      expect(document.activeElement).toBe(moved);
      expect(button("e")).toBe(moved);
    });

    it("goes to the row that stands in the place of one that was taken out, and to the last one behind the end", () => {
      const { rerender } = render(tree(undefined));
      button("b").focus();
      rerender(tree(undefined, { units: without("b") }));
      expect(rows()).toBe("a e f g h");
      expect(heldBy()).toBe("e");
      press("e");
      button("g").focus();
      rerender(tree(undefined, { units: without("g", without("b")) }));
      expect(rows()).toBe("a e");
      expect(heldBy()).toBe("e");
    });

    it("goes to no other row for a reader with a pointer", () => {
      atKeyboard = false;
      const { rerender } = render(tree(undefined));
      button("b").focus();
      rerender(tree(undefined, { units: without("b") }));
      expect(document.activeElement).toBe(document.body);
    });

    it("is left where it is when another row goes, and when the reader stands outside the tree", () => {
      const { rerender } = render(tree(undefined));
      button("g").focus();
      rerender(tree(undefined, { units: without("b") }));
      expect(heldBy()).toBe("g");
      search().focus();
      rerender(tree(undefined, { units: without("g") }));
      expect(document.activeElement).toBe(search());
    });
  });

  it("leaves a tree nobody folded with its new records open, and so once a node was taken out", () => {
    const at = startAt("/units");
    const { rerender } = render(tree(at.store, { units: [...UNITS, unit("i", unit("j"))] }));
    rerender(tree(at.store, { units: [...UNITS, unit("i")] }));
    at.push("/units?mode=new");
    cleanup();
    at.push("/units");
    render(tree(at.store, { units: [...UNITS, unit("k", unit("l"))] }));
    expect(rows()).toBe(`${OPENS_AT} k l`);
  });
});
