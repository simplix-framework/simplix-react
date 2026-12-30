// @vitest-environment jsdom
/** Where the keyboard goes when a record opens beside its list, when another takes its place, and when it is closed. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string, values?: { name: string; action: string }) => (values?.action ? `${values.name} ${values.action}` : key), locale: "en", exists: () => true }),
  useLocale: () => "en",
  useGroupedFigure: () => String,
}));
let width = 1200;
vi.mock("../../crud/list/use-container-width", () => ({ useContainerWidth: () => width }));

import { Heading } from "../../primitives";
import { Dialog, DialogContent, DialogTitle } from "../../base/overlay/dialog";
import { CrudDetail } from "../../crud/detail/crud-detail";
import { CrudForm } from "../../crud/form/crud-form";
import { CrudList } from "../../crud/list/crud-list";
import type { CrudSearch } from "../../crud/patterns/crud-search";
import { ListDetail, type ListDetailVariant } from "../../crud/patterns/list-detail";
import { useCrudNavigation, useCrudPageState } from "../../crud/patterns/use-crud-page";
import type { RowActionDef } from "../../crud/shared/row-actions";
import { CrudTree } from "../../crud/tree/crud-tree";
import { UIProvider } from "../../provider/ui-provider";
import { focusAsBrowsersDo, menusLeaveByAnimation } from "../helpers/browser-focus";

interface Row {
  readonly id: string;
  readonly name: string;
  readonly children: Row[];
}
const row = (id: string): Row => ({ id, name: `Row ${id}`, children: [] });
const ROWS = [row("a"), row("b"), row("c")];

/** What a test changes behind the page's back: its address, the rows, and whether a record is being read. */
let navigate: (search: CrudSearch) => void;
let show: (next: Partial<Shown>) => void;
interface Shown {
  readonly rows: readonly Row[];
  readonly reading: boolean;
  readonly variant: ListDetailVariant | "page";
  /** Whether the form holds typed input, and so asks before it is left. */
  readonly typed: boolean;
  /** Draws the record's content anew, as a read that answered does. */
  readonly read: number;
}

function Page({ start = {}, tree = false, ...first }: { readonly start?: CrudSearch; readonly tree?: boolean } & Partial<Shown>) {
  const [search, setSearch] = useState(start);
  const [shown, setShown] = useState<Shown>({ rows: ROWS, reading: false, variant: "panel", typed: false, read: 0, ...first });
  const [asking, ask] = useState(false);
  navigate = (next) => act(() => setSearch(next));
  show = (next) => act(() => setShown((now) => ({ ...now, ...next })));
  const nav = useCrudNavigation(search, setSearch);
  const { state, fade, closePanel } = useCrudPageState(shown.variant, nav);
  const leave = () => (shown.typed ? ask(true) : nav.showList());
  const actions: RowActionDef<Row>[] = [{ type: "view", onClick: (one) => nav.showDetail(one.id) }, { type: "edit", onClick: (one) => nav.showEdit(one.id) }];
  const list = tree ? (
    <CrudTree>
      <CrudTree.Table<Row> data={[...shown.rows]} actions={actions} activeRowId={nav.selectedId} onRowClick={(one) => nav.showDetail(one.id)}>
        <CrudTree.Column<Row> field="name" header="Name" />
      </CrudTree.Table>
    </CrudTree>
  ) : (
    <CrudList>
      <CrudList.Table<Row> data={[...shown.rows]} rowId={(one) => one.id} actions={actions} activeRowId={nav.selectedId} onRowClick={(one) => nav.showDetail(one.id)} cardBreakpoint={640} cardTitle={({ row: one }) => <b>{one.name}</b>}>
        <CrudList.Column<Row> field="name" header="Name" hideable={false} />
      </CrudList.Table>
    </CrudList>
  );
  const form = (title: string): ReactNode => (
    <CrudForm onSubmit={() => nav.showDetail("n")} onClose={leave} header={<Heading level={4} as="h2">{title}</Heading>}>
      <input aria-label="Name" />
      <button type="button" onClick={() => nav.showDetail("n")}>Save</button>
    </CrudForm>
  );
  const record = (id: string): ReactNode => (
    <CrudDetail isLoading={shown.reading} onClose={closePanel} header={shown.reading ? undefined : <Heading level={4} as="h2">{`Record ${id}`}</Heading>}>
      <p key={shown.read}>What the record says</p>
      <button type="button" onClick={() => nav.showEdit(id)}>Edit it</button>
      <button type="button" onClick={() => nav.showDetail("c")}>Go to c</button>
      <button type="button" aria-haspopup="menu" aria-expanded="true">Menu that is open</button>
    </CrudDetail>
  );
  const pane = <ListDetail.ViewSwitch state={state} fade={fade} renderDetail={record} renderNew={() => form("New record")} renderEdit={(id) => form(`Edit ${id}`)} />;
  return (
    <UIProvider>
      <button type="button" onClick={nav.showNew}>Add</button>
      <input aria-label="Search" />
      {shown.variant === "page" ? (nav.view === "list" ? list : pane) : (
        <ListDetail variant={shown.variant} activePanel={nav.view === "list" ? "list" : "detail"} onClose={leave}>
          <ListDetail.List>{list}</ListDetail.List>
          <ListDetail.Detail>{pane}</ListDetail.Detail>
        </ListDetail>
      )}
      <Dialog open={asking} onOpenChange={ask}>
        <DialogContent>
          <DialogTitle>Leave without saving?</DialogTitle>
          <button type="button" onClick={() => ask(false)}>Stay</button>
          <button type="button" onClick={() => { ask(false); nav.showList(); }}>Leave</button>
        </DialogContent>
      </Dialog>
    </UIProvider>
  );
}

const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));
const button = (name: string) => screen.getByRole("button", { name });
/** What the keyboard stands on, by the name it is called by. */
const held = () => {
  const on = document.activeElement as HTMLElement;
  return on === document.body ? "the page" : (on.getAttribute("aria-label") ?? on.dataset.testid ?? on.textContent);
};
/** A press by the keyboard on a control, which a reader has moved to first. */
async function enter(control: HTMLElement): Promise<void> {
  act(() => control.focus());
  fireEvent.keyDown(control, { key: "Enter" });
  fireEvent.click(control);
  await settle();
}
/** A press by the pointer, which leaves the focus on a button and takes it from a row. */
async function point(at: HTMLElement): Promise<void> {
  fireEvent.pointerDown(at);
  act(() => (at.matches("button") ? at.focus() : (document.activeElement as HTMLElement | null)?.blur()));
  fireEvent.click(at);
  await settle();
}
const escape = async (options: KeyboardEventInit = {}) => {
  fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Escape", ...options });
  await settle();
};
/** Opens the record of a row by its 「View」, from the row's menu where the list is too narrow for its buttons. */
async function view(id: string, fromMenu = false): Promise<string> {
  if (!fromMenu) {
    await enter(button(`Row ${id} common.view`));
    return `Row ${id} common.view`;
  }
  const more = button(`Row ${id} common.moreActions`);
  act(() => more.focus());
  fireEvent.keyDown(more, { key: "Enter" });
  await settle();
  const entry = screen.getByRole("menuitem", { name: "common.view" });
  act(() => entry.focus());
  fireEvent.keyDown(entry, { key: "Enter" });
  await settle();
  // The page behind the menu is out of reach until the menu is gone, and the heading waits for that.
  expect(entry.isConnected).toBe(true);
  await menus.end();
  expect(entry.isConnected).toBe(false);
  return `Row ${id} common.moreActions`;
}

let menus: ReturnType<typeof menusLeaveByAnimation>;
let stopFocusing: () => void;
let scrolled: ReturnType<typeof vi.spyOn>;
beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= () => undefined;
});
beforeEach(() => {
  width = 1200;
  menus = menusLeaveByAnimation();
  stopFocusing = focusAsBrowsersDo();
  scrolled = vi.spyOn(HTMLElement.prototype, "focus");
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
  { shape: "a list", width: 1200, fromMenu: false, tree: false },
  { shape: "a list drawn as cards", width: 390, fromMenu: true, tree: false },
  { shape: "a tree", width: 1200, fromMenu: false, tree: true },
  { shape: "a tree too narrow for its buttons", width: 338, fromMenu: true, tree: true },
])("a record opened from $shape", ({ width: drawnAt, fromMenu, tree }) => {
  beforeEach(() => {
    width = drawnAt;
    render(<Page tree={tree} />);
  });

  it("takes the keyboard on its heading, without scrolling, and gives it back once it is closed", async () => {
    const opener = await view("b", fromMenu);
    expect(held()).toBe("Record b");
    expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
    expect(scrolled.mock.contexts.at(-1)).toBe(document.activeElement);
    expect(scrolled).toHaveBeenLastCalledWith({ preventScroll: true });
    await escape();
    expect(screen.queryByRole("heading", { name: "Record b" })).toBeNull();
    expect(held()).toBe(opener);
    await view("c", fromMenu);
    await enter(button("common.close"));
    expect(held()).toBe(`Row c ${fromMenu ? "common.moreActions" : "common.view"}`);
  });

  it("is marked as the one that is open", async () => {
    await view("b", fromMenu);
    const marked = document.querySelectorAll('[aria-current="true"]');
    expect(marked).toHaveLength(1);
    expect((marked[0] as HTMLElement).dataset.testid).toBe(tree ? "tree-row-b" : "list-row-b");
  });
});

describe("a record beside its list", () => {
  const rowOf = (id: string) => screen.getByTestId(`list-row-${id}`);

  it("takes the keyboard from a press on its row, and gives the row back what no hint opens on", async () => {
    render(<Page />);
    await point(within(rowOf("b")).getByText("Row b"));
    expect(held()).toBe("Record b");
    await point(button("common.close"));
    expect(document.activeElement).toBe(rowOf("b"));
  });

  it("waits until the record is read, unless the reader does something first", async () => {
    render(<Page reading />);
    await view("b");
    expect(held()).toBe("Row b common.view");
    show({ reading: false });
    await settle();
    expect(held()).toBe("Record b");
    await escape();
    show({ reading: true });
    await view("c");
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Tab" });
    show({ reading: false });
    await settle();
    expect(held()).toBe("Row c common.view");
  });

  it("takes no keyboard where it is only drawn: at its address, read anew, in another presentation", async () => {
    render(<Page start={{ id: "b" }} />);
    await settle();
    expect(screen.getByRole("heading", { name: "Record b" })).toBeTruthy();
    expect(held()).toBe("the page");
    show({ read: 1 });
    show({ variant: "page" });
    show({ variant: "panel" });
    show({ rows: [...ROWS] });
    await settle();
    expect(held()).toBe("the page");
  });

  it("takes none from the search that is typed in, nor when the search beside it changes", async () => {
    render(<Page />);
    await view("b");
    const search = screen.getByRole("textbox", { name: "Search" });
    act(() => search.focus());
    fireEvent.keyDown(search, { key: "x" });
    navigate({ id: "b", filters: { name: "x" } } as CrudSearch);
    show({ rows: ROWS.slice(1), read: 1 });
    await settle();
    expect(document.activeElement).toBe(search);
    navigate({ id: "c" });
    await settle();
    expect(await screen.findByRole("heading", { name: "Record c" })).toBeTruthy();
    expect(document.activeElement).toBe(search);
  });

  it("hands the keyboard on to the record that takes its place, whose row gets it back", async () => {
    render(<Page />);
    await view("b");
    await enter(button("Go to c"));
    expect((await screen.findByRole("heading", { name: "Record c" })).textContent).toBe(held());
    await escape();
    expect(held()).toBe("Row c common.view");
  });

  it("gives the keyboard to the row in its place where its own row is gone", async () => {
    render(<Page />);
    await view("b");
    show({ rows: [ROWS[0]!, ROWS[2]!] });
    await escape();
    expect(held()).toBe("Row c common.view");
  });

  it("closes on Escape alone, and not while something of its own is open or it is not in it", async () => {
    render(<Page />);
    await view("b");
    await escape({ isComposing: true });
    act(() => button("Menu that is open").focus());
    await escape();
    act(() => button("Add").focus());
    await escape();
    expect(screen.getByRole("heading", { name: "Record b" })).toBeTruthy();
    act(() => button("Edit it").focus());
    await escape();
    expect(screen.queryByRole("heading", { name: "Record b" })).toBeNull();
    expect(held()).toBe("Row b common.view");
  });
});

describe("a form beside its list", () => {
  it("opens the record it saved on its heading, and closing that leads back to what opened the form", async () => {
    render(<Page />);
    await enter(button("Add"));
    act(() => screen.getByRole("textbox", { name: "Name" }).focus());
    show({ rows: [...ROWS, row("n")] });
    await enter(button("Save"));
    expect(held()).toBe("Record n");
    await escape();
    expect(held()).toBe("Add");
  });

  it("asks what its close button asks on Escape, and gives the keyboard back once it is left", async () => {
    render(<Page typed />);
    await enter(button("Row b common.edit"));
    act(() => screen.getByRole("textbox", { name: "Name" }).focus());
    await escape();
    expect(screen.getByRole("dialog", { name: "Leave without saving?" })).toBeTruthy();
    await enter(button("Stay"));
    expect(screen.getByRole("heading", { name: "Edit b" })).toBeTruthy();
    await enter(button("common.close"));
    await enter(button("Leave"));
    expect(screen.queryByRole("heading", { name: "Edit b" })).toBeNull();
    expect(held()).toBe("Row b common.edit");
  });
});

describe("a record in the list's place", () => {
  it("takes the keyboard and gives it back to its row, which is drawn anew", async () => {
    render(<Page variant="page" />);
    await view("b");
    expect(held()).toBe("Record b");
    await escape();
    expect(held()).toBe("Row b common.view");
    await point(within(screen.getByTestId("list-row-c")).getByText("Row c"));
    expect(held()).toBe("Record c");
    fireEvent.pointerDown(document.body);
    navigate({});
    await settle();
    expect(held()).toBe("list-row-c");
  });
});

describe("a record in the place of rows that are no list's", () => {
  /** The rows of a page that draws them itself: each names itself, and a tile opens its rows in a window beside it. */
  function Lanes({ rows }: { readonly rows: readonly string[] }) {
    const [search, setSearch] = useState<CrudSearch>({});
    const nav = useCrudNavigation(search, setSearch);
    const { state, fade, closePanel } = useCrudPageState("page", nav);
    const pane = <ListDetail.ViewSwitch state={state} fade={fade} renderDetail={(id) => <CrudDetail onClose={closePanel} header={<Heading level={4} as="h2">{`Record ${id}`}</Heading>}>What it says</CrudDetail>} />;
    if (nav.view !== "list") return pane;
    return (
      <>
        <button type="button" data-focus-key="tile/late">Late</button>
        <div data-focus-key="tile/late"><button type="button" onClick={() => nav.showDetail("visit")}>Late one</button></div>
        {rows.map((one) => (
          <div key={one} data-focus-key={`lane/${one}`}>
            <button type="button" aria-label={`${one} at ${rows.indexOf(one)}`} onClick={() => nav.showDetail("visit")} />
            <button type="button" tabIndex={-1}>Axis</button>
          </div>
        ))}
      </>
    );
  }
  const draw = (rows: readonly string[]) => <UIProvider><Lanes rows={rows} /></UIProvider>;

  it.each([
    ["that row, which stands elsewhere and is called otherwise by then", ["c", "a", "b"], "b at 2"],
    ["the row in its place", ["a", "c"], "c at 1"],
    ["the last one", ["a"], "a at 0"],
  ])("gives the focus back to %s", async (_what, rows, name) => {
    const { rerender } = render(draw(["a", "b", "c"]));
    await enter(button("b at 1"));
    expect(held()).toBe("Record visit");
    rerender(draw(rows));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await settle();
    expect(held()).toBe(name);
  });

  it("gives it to what opened the window its row stood in", async () => {
    render(draw(["a"]));
    await enter(button("Late one"));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await settle();
    expect(held()).toBe("Late");
  });
});

describe("a record in a dialog", () => {
  it("is left to the dialog, which takes the keyboard and gives it back", async () => {
    render(<Page variant="dialog" />);
    const opener = await view("b");
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    await escape();
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(held()).toBe(opener);
  });
});
