// @vitest-environment jsdom
/** Where the focus goes when the control that held it leaves with what a command changed. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type ReactNode, useRef, useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string, values?: { name: string; action: string }) => (values?.action ? `${values.name} ${values.action}` : key), locale: "en", exists: () => true }),
  useLocale: () => "en",
  useGroupedFigure: () => String,
}));
vi.mock("../../crud/list/use-container-width", () => ({ useContainerWidth: () => 1200 }));

import { Button } from "../../base/controls/button";
import { Dialog, DialogContent, DialogTitle } from "../../base/overlay/dialog";
import { CrudDetail } from "../../crud/detail/crud-detail";
import { CrudList } from "../../crud/list/crud-list";
import type { CrudSearch } from "../../crud/patterns/crud-search";
import { ListDetail } from "../../crud/patterns/list-detail";
import { useCrudNavigation, useCrudPageState } from "../../crud/patterns/use-crud-page";
import { useScreenFocus } from "../../hooks/use-screen-focus";
import { Heading } from "../../primitives";
import { UIProvider } from "../../provider/ui-provider";
import { focusAsBrowsersDo } from "../helpers/browser-focus";

/** The element a console draws its screens in, with what stands around it. */
function Screen({ children }: { readonly children: ReactNode }) {
  const region = useRef<HTMLElement>(null);
  useScreenFocus(region);
  return (
    <UIProvider>
      <button type="button">Menu</button>
      <main ref={region}>
        <h1>Requests</h1>
        {children}
      </main>
    </UIProvider>
  );
}

/** The browser goes on after the press: what the press itself changed is drawn, and the server answers later. */
const later = (milliseconds = 0) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, milliseconds))));
/** What the server answers changes the page outside of any press. */
const answered = async (change: () => void) => {
  await later();
  act(change);
  await later();
};
const button = (name: string) => screen.getByRole("button", { name });
const held = () => {
  const on = document.activeElement as HTMLElement;
  return on === document.body ? "the page" : (on.getAttribute("aria-label") ?? on.textContent);
};
async function press(name: string): Promise<void> {
  const control = button(name);
  act(() => control.focus());
  fireEvent.keyDown(control, { key: "Enter" });
  fireEvent.click(control);
  await later();
}

let atKeyboard: boolean;
let stopFocusing: () => void;
let moved: ReturnType<typeof vi.spyOn>;
beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= () => undefined;
});
beforeEach(() => {
  atKeyboard = true;
  stopFocusing = focusAsBrowsersDo();
  moved = vi.spyOn(HTMLElement.prototype, "focus");
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
    return selector === ":focus-visible" ? atKeyboard && this === document.activeElement : matches.call(this, selector);
  });
});
afterEach(() => {
  cleanup();
  stopFocusing();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("a request that is decided on its record", () => {
  interface Row {
    readonly id: string;
  }
  let read: (ids: readonly string[]) => void;
  let decided: (closes: boolean) => void;
  let redraw: (verb: boolean, reading?: boolean) => void;

  /** The requests that wait, and the record of one, whose 「Reject」 asks for a reason first. */
  function Inbox() {
    const [search, setSearch] = useState<CrudSearch>({});
    const [ids, setIds] = useState<readonly string[]>(["a", "b", "c"]);
    const [asking, ask] = useState(false);
    const [{ verb, reading }, draw] = useState({ verb: true, reading: false });
    const nav = useCrudNavigation(search, setSearch);
    const { state, fade, closePanel } = useCrudPageState("panel", nav);
    read = setIds;
    redraw = (next, underWay = false) => draw({ verb: next, reading: underWay });
    decided = (closes) => {
      ask(false);
      if (closes) nav.showList();
    };
    return (
      <Screen>
        <ListDetail activePanel={nav.view === "list" ? "list" : "detail"}>
          <ListDetail.List>
            <CrudList>
              <CrudList.Table<Row> data={ids.map((id) => ({ id }))} rowId={(one) => one.id} actions={[{ type: "view", onClick: (one) => nav.showDetail(one.id) }]} activeRowId={nav.selectedId}>
                <CrudList.Column<Row> field="id" header="Request" hideable={false} />
              </CrudList.Table>
            </CrudList>
          </ListDetail.List>
          <ListDetail.Detail>
            <ListDetail.ViewSwitch
              state={state}
              fade={fade}
              renderDetail={(id) => (
                <CrudDetail isLoading={reading} onClose={closePanel} header={reading ? undefined : <Heading level={4} as="h2">{`Request ${id}`}</Heading>}>
                  {verb ? <Button onClick={() => ask(true)}>Reject</Button> : <p>Rejected</p>}
                  <Button>Print</Button>
                  <Dialog open={asking} onOpenChange={ask}>
                    <DialogContent>
                      <DialogTitle>Reject the request</DialogTitle>
                      <Button>Confirm</Button>
                    </DialogContent>
                  </Dialog>
                </CrudDetail>
              )}
            />
          </ListDetail.Detail>
        </ListDetail>
      </Screen>
    );
  }
  const ask = async () => {
    render(<Inbox />);
    await press("b common.view");
    expect(held()).toBe("Request b");
    await press("Reject");
    await press("Confirm");
  };

  it.each([["the list is read after the record closed", true], ["the list is read first", false]])("gives the focus to the row in its place (%s)", async (_, after) => {
    await ask();
    if (!after) await answered(() => read(["a", "c"]));
    await answered(() => decided(true));
    if (after) {
      expect(held()).toBe("b common.view");
      await answered(() => read(["a", "c"]));
    }
    expect(held()).toBe("c common.view");
  });

  it("gives it to the heading of the list once none waits any more", async () => {
    await ask();
    await answered(() => decided(true));
    await answered(() => read([]));
    // The next rows may still be on their way; the first key that is pressed goes on from the heading.
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(held()).toBe("Requests");
  });

  it.each([["before the dialog closes", true], ["once the dialog is closed", false]])("gives it to the heading of the record that offers the verb no more (redrawn %s)", async (_, before) => {
    await ask();
    if (before) await answered(() => redraw(false));
    await answered(() => decided(false));
    if (!before) {
      expect(held()).toBe("Reject");
      await answered(() => redraw(false));
    }
    expect(held()).toBe("Request b");
    expect(moved).toHaveBeenLastCalledWith({ preventScroll: true });
  });

  it("waits while the record is read anew", async () => {
    await ask();
    await answered(() => decided(false));
    await answered(() => redraw(false, true));
    expect(held()).toBe("the page");
    await answered(() => redraw(false));
    expect(held()).toBe("Request b");
  });

  it("leaves a focus alone that somebody moved meanwhile", async () => {
    await ask();
    await answered(() => decided(false));
    act(() => button("Menu").focus());
    await answered(() => redraw(false));
    expect(held()).toBe("Menu");
    act(() => (document.activeElement as HTMLElement).blur());
    await answered(() => redraw(true));
    expect(held()).toBe("the page");
  });
});

describe("a page that stays after its save", () => {
  let save: () => void;
  /** A settings form, which is drawn anew over what it stored; its save may be held until something changes. */
  function Settings({ heldUntilChange = false }: { readonly heldUntilChange?: boolean }) {
    const [{ round, saving, changed }, set] = useState({ round: 0, saving: false, changed: true });
    save = () => set((now) => ({ round: now.round + 1, saving: false, changed: false }));
    return (
      <Screen>
        <form key={round} onSubmit={(event) => event.preventDefault()}>
          <label>
            Period
            <input defaultValue={round} />
          </label>
          <Button>Revert</Button>
          <Button loading={saving} loadingText="Saving" disabled={heldUntilChange && !changed} onClick={() => set((now) => ({ ...now, saving: true }))}>Save</Button>
        </form>
      </Screen>
    );
  }

  it.each([["", false], [", which is held until something changes", true]])("keeps the focus on its save button%s", async (_, heldUntilChange) => {
    render(<Settings heldUntilChange={heldUntilChange} />);
    const before = button("Save");
    await press("Save");
    expect(document.activeElement).toBe(before);
    expect(before.textContent).toBe("Saving");
    await answered(() => save());
    expect(before.isConnected).toBe(false);
    expect(document.activeElement).toBe(button("Save"));
    expect((button("Save") as HTMLButtonElement).disabled).toBe(false);
    expect(button("Save").getAttribute("aria-disabled")).toBe(heldUntilChange ? "true" : null);
    // Once it is left it is a button that is off as any other.
    act(() => button("Revert").focus());
    expect((button("Save") as HTMLButtonElement).disabled).toBe(heldUntilChange);
  });

  it("keeps it on the field a save was sent from", async () => {
    render(<Settings />);
    const field = screen.getByLabelText("Period");
    act(() => field.focus());
    fireEvent.keyDown(field, { key: "Enter" });
    await answered(() => save());
    expect(field.isConnected).toBe(false);
    expect(document.activeElement).toBe(screen.getByLabelText("Period"));
  });
});

describe("a control that leaves the screen", () => {
  let change: (next: ReactNode) => void;
  function Free({ first }: { readonly first: ReactNode }) {
    const [drawn, draw] = useState(first);
    change = draw;
    return <Screen>{drawn}</Screen>;
  }
  const lines = (...names: string[]) => <section><h2>To do</h2>{names.length > 0 ? <div>{names.map((name) => <button key={name} type="button" data-part="task">{name}</button>)}</div> : <p>Nothing</p>}</section>;

  it("hands the focus to the line in its place, and to the heading over an emptied list", async () => {
    render(<Free first={lines("One", "Two", "Three")} />);
    act(() => button("Two").focus());
    await answered(() => change(lines("One", "Three")));
    expect(held()).toBe("Three");
    await answered(() => change(lines("One")));
    expect(held()).toBe("One");
    await answered(() => change(lines()));
    await later(1100);
    expect(held()).toBe("To do");
  });

  it("gives a reader with a pointer the row itself", async () => {
    const rows = (...names: string[]) => <ul>{names.map((name) => <li key={name}><button type="button">{name}</button></li>)}</ul>;
    render(<Free first={rows("One", "Two")} />);
    atKeyboard = false;
    act(() => button("One").focus());
    await answered(() => change(rows("Two")));
    expect(document.activeElement).toBe(button("Two").parentElement);
  });

  it("gives it to the heading of the screen that took its place", async () => {
    render(<Free first={<button type="button">Open</button>} />);
    act(() => button("Open").focus());
    await answered(() => {
      window.history.replaceState(null, "", "/other");
      change(<button type="button">Open</button>);
      change(<div><button type="button">Open</button></div>);
    });
    expect(held()).toBe("Requests");
  });

  it("is left to the browser where the press itself took it away, or its form stands", async () => {
    render(<Free first={<div><button type="button" onClick={() => change(<p>The whole text</p>)}>Show all</button></div>} />);
    await press("Show all");
    expect(held()).toBe("the page");
    cleanup();
    render(<Free first={<form><button type="button">Remove</button><input aria-label="Name" /></form>} />);
    act(() => button("Remove").focus());
    await answered(() => change(<form><input aria-label="Name" /></form>));
    expect(held()).toBe("the page");
  });

  it("stands again where the same control is drawn anew in a form that stands", async () => {
    render(<Free first={<form><Button>Save</Button></form>} />);
    act(() => button("Save").focus());
    await answered(() => change(<form><Button disabled disabledReason="Nothing changed">Save</Button></form>));
    expect(document.activeElement).toBe(button("Save"));
  });
});
