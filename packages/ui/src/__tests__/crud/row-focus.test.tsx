// @vitest-environment jsdom
/** Where the keyboard goes when a row is deleted through its own confirmation: the row that takes its place, never the page. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string, values?: { name: string; action: string }) => (values?.action ? `${values.name} ${values.action}` : key), locale: "en", exists: () => true }),
  useLocale: () => "en",
  useGroupedFigure: () => String,
}));
let width = 1200;
vi.mock("../../crud/list/use-container-width", () => ({ useContainerWidth: () => width }));

import { useCrudDeleteWired } from "../../crud/delete";
import { CrudList } from "../../crud/list/crud-list";
import { ConfirmDialog } from "../../crud/shared/confirm-dialog";
import type { RowActionDef } from "../../crud/shared/row-actions";
import { CrudTree } from "../../crud/tree/crud-tree";
import { Dialog, DialogContent, DialogTitle } from "../../base/overlay/dialog";
import { UIProvider } from "../../provider/ui-provider";
import { focusAsBrowsersDo, menusLeaveByAnimation } from "../helpers/browser-focus";

interface Row {
  readonly id: string;
  readonly name: string;
  readonly children: Row[];
}
const row = (id: string, ...children: Row[]): Row => ({ id, name: `Row ${id}`, children });
const ROWS = [row("a"), row("b"), row("c")];
const without = (id: string, rows: readonly Row[]): Row[] => rows.filter((one) => one.id !== id).map((one) => ({ ...one, children: without(id, one.children) }));

interface Shown {
  readonly rows: Row[];
  readonly actions: RowActionDef<Row>[];
  readonly reading?: boolean;
}
const list = ({ rows, actions, reading = false }: Shown, cardBreakpoint = 640): ReactNode => (
  <CrudList>
    <CrudList.Table<Row> data={rows} rowId={(one) => one.id} actions={actions} isLoading={reading} emptyReason={rows.length > 0 || reading ? null : "no-data"} cardBreakpoint={cardBreakpoint} cardTitle={({ row: one }) => <b>{one.name}</b>}>
      <CrudList.Column<Row> field="name" header="Name" hideable={false} />
    </CrudList.Table>
  </CrudList>
);
const tableAlways = (shown: Shown) => list(shown, 0);
const tree = ({ rows, actions }: Shown): ReactNode => (
  <CrudTree>
    <CrudTree.Table<Row> data={rows} actions={actions}>
      <CrudTree.Column<Row> field="name" header="Name" />
    </CrudTree.Table>
  </CrudTree>
);

/** The server: the delete under way, and the rows the next read answers. */
let answer: { readonly taken: () => void; readonly refused: () => void };
let read: (rows: Row[], reading?: boolean) => void;
/** Opens the window that tells what the server refused, as an application draws it over everything else. */
let refuse: (open: boolean) => void;

function Page({ draw, rows: first }: { readonly draw: (shown: Shown) => ReactNode; readonly rows: Row[] }) {
  const [{ rows, reading }, show] = useState<{ readonly rows: Row[]; readonly reading: boolean }>({ rows: first, reading: false });
  read = (next, underWay = false) => act(() => show({ rows: next, reading: underWay }));
  const { requestDelete, deleteDialog } = useCrudDeleteWired({
    deleteMutation: { mutate: (_id, options) => { answer = { taken: () => options?.onSuccess?.(), refused: () => options?.onError?.(new Error("still referred to")) }; }, mutateAsync: vi.fn(), isPending: false },
    labels: { title: (target) => `Delete ${target.name}?`, description: () => "It is gone for good.", cancel: "Cancel", delete: "Delete", deleting: "Deleting" },
  });
  const ask = (one: Row) => requestDelete({ id: one.id, name: one.name });
  const [refusal, setRefusal] = useState(false);
  refuse = setRefusal;
  return (
    <UIProvider>
      <input aria-label="Search" />
      {draw({ rows, reading, actions: [{ type: "view", onClick: vi.fn() }, { type: "delete", onClick: ask }] })}
      {deleteDialog}
      <Dialog open={refusal} onOpenChange={setRefusal}>
        <DialogContent>
          <DialogTitle>Still referred to</DialogTitle>
          <button type="button" onClick={() => setRefusal(false)}>OK</button>
        </DialogContent>
      </Dialog>
    </UIProvider>
  );
}

const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));
const button = (name: string) => screen.getByRole("button", { name });
/** The control the keyboard stands on: its name, with the row it belongs to. */
const held = () => (document.activeElement === document.body ? "the page" : document.activeElement?.getAttribute("aria-label"));
async function press(control: HTMLElement): Promise<void> {
  act(() => control.focus());
  fireEvent.click(control);
  await settle();
}

/** The opener of a row's confirmation, which is asked by the row's own button or from its menu. */
async function askFor(id: string, fromMenu: boolean): Promise<string> {
  if (!fromMenu) {
    await press(button(`Row ${id} common.delete`));
    return `Row ${id} common.delete`;
  }
  const more = button(`Row ${id} common.moreActions`);
  act(() => more.focus());
  fireEvent.keyDown(more, { key: "Enter" });
  await settle();
  const entry = screen.getByRole("menuitem", { name: "common.delete" });
  act(() => entry.focus());
  fireEvent.keyDown(entry, { key: "Enter" });
  await settle();
  // The confirmation opens over a menu that is still leaving, and holds the focus the menu hands to its button.
  expect(entry.isConnected).toBe(true);
  await menus.end();
  expect(entry.isConnected).toBe(false);
  return `Row ${id} common.moreActions`;
}

let atKeyboard: boolean;
let menus: ReturnType<typeof menusLeaveByAnimation>;
let stopFocusing: () => void;
beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});
beforeEach(() => {
  width = 1200;
  atKeyboard = true;
  menus = menusLeaveByAnimation();
  stopFocusing = focusAsBrowsersDo();
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
    return selector === ":focus-visible" ? atKeyboard && this === document.activeElement : matches.call(this, selector);
  });
  // jsdom lays nothing out: a table needs 536px drawn in full, and what holds it is as wide as it is said to be.
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => width);
  vi.spyOn(HTMLTableElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLTableElement) {
    return { width: this.closest("[data-narrow]") ? width : 536 } as DOMRect;
  });
});
afterEach(() => {
  cleanup();
  menus.stop();
  stopFocusing();
  vi.restoreAllMocks();
});

describe.each([
  { shape: "a list", draw: list, width: 1200, fromMenu: false },
  { shape: "a list too narrow for its buttons, from the row's menu", draw: tableAlways, width: 390, fromMenu: true },
  { shape: "a list drawn as cards, from the row's menu", draw: list, width: 390, fromMenu: true },
  { shape: "a tree", draw: tree, width: 1200, fromMenu: false },
  { shape: "a tree too narrow for its buttons, from the row's menu", draw: tree, width: 338, fromMenu: true },
])("the confirmation of a delete in $shape", ({ draw, width: drawnAt, fromMenu }) => {
  /** The first control of a row, which the keyboard goes to. */
  const first = (id: string) => `Row ${id} ${fromMenu ? "common.moreActions" : "common.view"}`;
  const ask = async (id: string, rows = ROWS) => {
    width = drawnAt;
    render(<Page draw={draw} rows={rows} />);
    const opener = await askFor(id, fromMenu);
    expect(document.activeElement).toBe(button("Cancel"));
    return opener;
  };

  it.each([["b", "c"], ["c", "b"]])("gives the keyboard to the next row or the last one once row %s is gone", async (id, next) => {
    const opener = await ask(id);
    await press(button("Delete"));
    act(() => answer.taken());
    await settle();
    expect(held()).toBe(opener);
    read(without(id, ROWS));
    expect(held()).toBe(first(next));
  });

  it("gives it back to what was pressed when the delete is given up or refused", async () => {
    const opener = await ask("b");
    await press(button("Cancel"));
    expect(held()).toBe(opener);
    await askFor("b", fromMenu);
    await press(button("Delete"));
    act(() => answer.refused());
    await settle();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(held()).toBe(opener);
  });

  it("gives it back once the refusal is closed that opened before the confirmation went away", async () => {
    const opener = await ask("b");
    await press(button("Delete"));
    act(() => refuse(true));
    act(() => button("OK").focus());
    act(() => answer.refused());
    await settle();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(document.activeElement).toBe(button("OK"));
    await press(button("OK"));
    expect(held()).toBe(opener);
  });

  it("moves it to no other row for a reader with a pointer", async () => {
    atKeyboard = false;
    await ask("b");
    await press(button("Delete"));
    act(() => answer.taken());
    await settle();
    read(without("b", ROWS));
    expect(held()).toBe("the page");
  });
});

describe("the last page of a list, whose only row was deleted", () => {
  const emptied = async () => {
    render(<Page draw={list} rows={[row("z")]} />);
    await askFor("z", false);
    await press(button("Delete"));
    act(() => answer.taken());
    await settle();
    // The page before is asked for, and nothing but its grey shapes is drawn meanwhile.
    read([], true);
    expect(held()).toBe("the page");
  };

  it("hands the keyboard to the first row of the page before", async () => {
    await emptied();
    read(ROWS);
    expect(held()).toBe("Row a common.view");
    act(() => (document.activeElement as HTMLElement).blur());
    read(without("a", ROWS));
    expect(held()).toBe("the page");
  });

  it("leaves it where the reader put it meanwhile", async () => {
    await emptied();
    act(() => screen.getByLabelText("Search").focus());
    read(ROWS);
    expect(held()).toBe("Search");
    act(() => (document.activeElement as HTMLElement).blur());
    read(without("a", ROWS));
    expect(held()).toBe("the page");
  });
});

it("skips the heading of a group, which holds nothing to press", async () => {
  const grouped = ({ rows, actions }: Shown) => (
    <CrudList>
      <CrudList.Table<Row> data={rows} rowId={(one) => one.id} actions={actions} emptyReason={null} groupBy={{ of: (one) => (one.id < "c" ? "early" : "late") }}>
        <CrudList.Column<Row> field="name" header="Name" hideable={false} />
      </CrudList.Table>
    </CrudList>
  );
  render(<Page draw={grouped} rows={ROWS} />);
  await askFor("b", false);
  await press(button("Delete"));
  act(() => answer.taken());
  await settle();
  read(without("b", ROWS));
  expect(held()).toBe("Row c common.view");
});

it("names the button that opens a node by its row, which the keyboard may be handed to", () => {
  const { rerender } = render(<UIProvider>{tree({ rows: [row("a", row("b"))], actions: [] })}</UIProvider>);
  fireEvent.click(button("Row a tree.collapse"));
  expect(button("Row a tree.expand")).toBeTruthy();
  rerender(<UIProvider><CrudTree><CrudTree.Table<Row> data={[row("a", row("b"))]} rowName={() => "Head office"}><CrudTree.Column<Row> field="name" header="Name" /></CrudTree.Table></CrudTree></UIProvider>);
  expect(button("Head office tree.expand")).toBeTruthy();
});

it("leaves the keyboard with what took it while a confirmation goes away, as a field that was refused", async () => {
  function Form() {
    const [asked, setAsked] = useState(false);
    const answered = () => {
      setAsked(false);
      queueMicrotask(() => document.getElementById("day")!.focus());
    };
    return (
      <>
        <input id="day" aria-label="Day" />
        <button type="button" aria-label="Save" onClick={() => setAsked(true)} />
        <ConfirmDialog open={asked} onOpenChange={setAsked} title="Save?" confirmLabel="Yes" onConfirm={answered} />
      </>
    );
  }
  render(<Form />);
  await press(button("Save"));
  await press(button("Yes"));
  expect(held()).toBe("Day");
});
