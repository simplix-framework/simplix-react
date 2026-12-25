// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

let mockContainerWidth = 1200;
vi.mock("../../crud/list/use-container-width", () => ({
  useContainerWidth: () => mockContainerWidth,
}));

import type { CrudListFilters } from "../../crud/list/use-crud-list";
import { FilterBar } from "../../crud/filters/filter-bar";
import { CrudList } from "../../crud/list/crud-list";
import { browserColumnChoices, ColumnChoiceProvider, type ColumnChoice, type ColumnChoiceStore } from "../../crud/shared";

afterEach(() => {
  cleanup();
  mockContainerWidth = 1200;
});

const state: CrudListFilters = {
  search: "",
  values: {},
  committedValues: {},
  setSearch: vi.fn(),
  setValue: vi.fn(),
  setValues: vi.fn(),
  commitValue: vi.fn(),
  commitValues: vi.fn(),
  setAll: vi.fn(),
  clear: vi.fn(),
  apply: vi.fn(),
  isPending: false,
};

const data = [{ id: 1, name: "Alice", email: "alice@example.test", note: "kept" }];

const list = () => (
  <CrudList>
    <FilterBar filters={[]} state={state} />
    <CrudList.Table data={data}>
      <CrudList.Column field="name" header="Name" />
      <CrudList.Column field="email" header="Email" minTableWidth={800} />
      <CrudList.Column field="note" header="Note" minTableWidth={1000} />
    </CrudList.Table>
  </CrudList>
);

/** A computed column has no field, so it is known by its id. */
const computedList = () => (
  <CrudList>
    <FilterBar filters={[]} state={state} />
    <CrudList.Table data={data}>
      <CrudList.Column field="name" header="Name" />
      <CrudList.Column<(typeof data)[number]> id="contact" header="Contact" minTableWidth={800}>
        {({ row }) => `${row.name} <${row.email}>`}
      </CrudList.Column>
    </CrudList.Table>
  </CrudList>
);

function openMenu() {
  fireEvent.keyDown(screen.getByLabelText("list.toggleColumns"), { key: "Enter" });
}

const boxes = () => screen.getAllByRole("menuitemcheckbox").map((item) => `${item.textContent}:${item.getAttribute("aria-checked")}`);
const press = (name: string) => fireEvent.click(screen.getByRole("menuitemcheckbox", { name }));
const resetEntry = () => screen.queryByRole("menuitem", { name: "list.resetColumns" });

/** A store that answers from memory, with every write it was given. */
function memoryStore(kept: Record<string, ColumnChoice> = {}) {
  const entries = new Map(Object.entries(kept));
  const writes: [string, ColumnChoice | undefined][] = [];
  const store: ColumnChoiceStore = {
    read: (listKey) => entries.get(listKey),
    write: (listKey, choice) => {
      writes.push([listKey, choice]);
      if (choice) entries.set(listKey, choice);
      else entries.delete(listKey);
    },
  };
  return { store, entries, writes };
}

const namedList = (store: ColumnChoiceStore | undefined, listKey: string | undefined = "people") => (
  <ColumnChoiceProvider store={store}>
    <CrudList listKey={listKey}>
      <FilterBar filters={[]} state={state} />
      <CrudList.Table data={data}>
        <CrudList.Column field="name" header="Name" hideable={false} />
        <CrudList.Column field="email" header="Email" minTableWidth={800} />
        <CrudList.Column field="note" header="Note" minTableWidth={1000} />
      </CrudList.Table>
    </CrudList>
  </ColumnChoiceProvider>
);

describe("the columns menu", () => {
  it("offers every declared column, with the ones the width dropped unchecked", () => {
    mockContainerWidth = 520;
    render(list());
    // Neither tiered column is drawn at this width.
    expect(screen.queryByText("alice@example.test")).toBeNull();
    openMenu();
    const items = screen.getAllByRole("menuitemcheckbox");
    expect(items.map((item) => item.textContent)).toEqual(["Name", "Email", "Note"]);
    expect(items.map((item) => item.getAttribute("aria-checked"))).toEqual(["true", "false", "false"]);
  });

  it("draws a dropped column once the reader switches it on, and hands it back when switched off", () => {
    mockContainerWidth = 520;
    render(list());
    openMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Email" }));
    expect(screen.getByText("alice@example.test")).toBeTruthy();
    // Only the column asked for is brought back.
    expect(screen.queryByText("kept")).toBeNull();
    expect(screen.getByRole("menuitemcheckbox", { name: "Email" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Email" }));
    expect(screen.queryByText("alice@example.test")).toBeNull();
    // Handed back to the width, not hidden: a wider list draws it as it did before the two presses.
    expect(screen.queryByRole("menuitem", { name: "list.resetColumns" })).toBeNull();
  });

  it("lists a drawn column checked and lets the reader hide it", () => {
    mockContainerWidth = 1200;
    render(list());
    openMenu();
    expect(screen.getAllByRole("menuitemcheckbox").map((item) => item.getAttribute("aria-checked"))).toEqual(["true", "true", "true"]);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Email" }));
    expect(screen.queryByText("alice@example.test")).toBeNull();
    expect(screen.getByText("kept")).toBeTruthy();
  });

  it("offers a column that has no field by its id, and draws it when switched on at a narrow width", () => {
    mockContainerWidth = 520;
    render(computedList());
    expect(screen.queryByText("Alice <alice@example.test>")).toBeNull();
    openMenu();
    expect(screen.getAllByRole("menuitemcheckbox").map((item) => `${item.textContent}:${item.getAttribute("aria-checked")}`)).toEqual(["Name:true", "Contact:false"]);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Contact" }));
    expect(screen.getByText("Alice <alice@example.test>")).toBeTruthy();
  });

  it("stays open while columns are pressed, and gives the first look back through its last entry", () => {
    render(list());
    openMenu();
    expect(resetEntry()).toBeNull();
    press("Email");
    press("Note");
    expect(boxes()).toEqual(["Name:true", "Email:false", "Note:false"]);
    const entries = [...document.querySelectorAll("[role=menuitemcheckbox], [role=menuitem]")];
    expect(entries.at(-1)).toBe(resetEntry());
    fireEvent.click(resetEntry()!);
    expect(screen.getByText("alice@example.test")).toBeTruthy();
    expect(screen.getByText("kept")).toBeTruthy();
    // The entry is an act of its own and closes the menu; opened again, it has nothing to give back.
    expect(screen.queryByRole("menu")).toBeNull();
    openMenu();
    expect(resetEntry()).toBeNull();
  });

  it("puts the entry away once the reader has pressed every change back", () => {
    render(list());
    openMenu();
    press("Email");
    expect(resetEntry()).not.toBeNull();
    press("Email");
    expect(resetEntry()).toBeNull();
  });

  it("hides a column the reader had asked for at a narrow width once it is switched off where it fits", () => {
    const { store, writes } = memoryStore({ people: { hidden: [], shown: { email: 520 } } });
    render(namedList(store));
    openMenu();
    expect(boxes()).toEqual(["Name:true", "Email:true", "Note:true"]);
    press("Email");
    expect(screen.queryByText("alice@example.test")).toBeNull();
    expect(writes.at(-1)).toEqual(["people", { hidden: ["email"], shown: {} }]);
  });

  it("does not let the reader switch off a column that may not be hidden", () => {
    render(namedList(undefined));
    openMenu();
    const name = screen.getByRole("menuitemcheckbox", { name: "Name" });
    expect(name.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(name);
    expect(screen.getByText("Alice")).toBeTruthy();
    expect(resetEntry()).toBeNull();
  });
});

describe("the reader's choice of columns", () => {
  it("is kept under the list's key and drawn when the list is opened again", () => {
    const { store, entries } = memoryStore();
    const { unmount } = render(namedList(store));
    openMenu();
    press("Email");
    expect(entries.get("people")).toEqual({ hidden: ["email"], shown: {} });
    unmount();
    render(namedList(store));
    expect(screen.queryByText("alice@example.test")).toBeNull();
    expect(screen.getByText("kept")).toBeTruthy();
    openMenu();
    fireEvent.click(resetEntry()!);
    expect(entries.has("people")).toBe(false);
    expect(screen.getByText("alice@example.test")).toBeTruthy();
  });

  it("keeps a column asked for at a narrow width, and leaves the others to the width", () => {
    mockContainerWidth = 520;
    const { store, entries } = memoryStore();
    const { unmount } = render(namedList(store));
    openMenu();
    press("Email");
    expect(entries.get("people")).toEqual({ hidden: [], shown: { email: 520 } });
    unmount();
    render(namedList(store));
    expect(screen.getByText("alice@example.test")).toBeTruthy();
    expect(screen.queryByText("kept")).toBeNull();
  });

  describe("in a table measured wider than its list", () => {
    // jsdom lays nothing out: every header cell takes 300, so three columns need 900 of the 850 there are.
    let spies: MockInstance[] = [];
    beforeEach(() => {
      mockContainerWidth = 850;
      spies = [
        vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => mockContainerWidth),
        vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
          return { width: 300 * (this.tagName === "TABLE" ? this.querySelectorAll("thead th").length : 1) } as DOMRect;
        }),
      ];
    });
    afterEach(() => spies.forEach((spy) => spy.mockRestore()));

    const heads = () => [...document.querySelectorAll("thead th")].map((head) => head.textContent);
    const measured = (store: ColumnChoiceStore | undefined) => (
      <ColumnChoiceProvider store={store}>
        <CrudList listKey="people">
          <FilterBar filters={[]} state={state} />
          <CrudList.Table data={data}>
            <CrudList.Column field="name" header="Name" />
            <CrudList.Column field="email" header="Email" minTableWidth={600} />
            <CrudList.Column field="note" header="Note" minTableWidth={800} />
            <CrudList.Column field="id" header="Number" minTableWidth={1200} />
          </CrudList.Table>
        </CrudList>
      </ColumnChoiceProvider>
    );

    it("draws the other columns as the list has them, with the asked one and without it", () => {
      const { unmount } = render(measured(undefined));
      expect(heads()).toEqual(["Name", "Email"]);
      unmount();
      render(measured(memoryStore({ people: { hidden: [], shown: { id: 850 } } }).store));
      expect(heads()).toEqual(["Name", "Email", "Number"]);
    });

    it("gives the room of a hidden column to the next one at once, as it does when it is opened again", () => {
      const { store } = memoryStore();
      const { unmount } = render(measured(store));
      openMenu();
      press("Email");
      expect(heads()).toEqual(["Name", "Note"]);
      unmount();
      render(measured(store));
      expect(heads()).toEqual(["Name", "Note"]);
      openMenu();
      press("Email");
      expect(heads()).toEqual(["Name", "Email"]);
    });
  });

  it("leaves a much narrower list to its width, and asks for the column there anew", () => {
    mockContainerWidth = 520;
    // Asked for in the wide list; beside an open record the same list has a third of that.
    const { store, entries } = memoryStore({ people: { hidden: [], shown: { note: 900 } } });
    const { rerender } = render(namedList(store));
    expect(screen.queryByText("kept")).toBeNull();
    openMenu();
    expect(boxes()).toEqual(["Name:true", "Email:false", "Note:false"]);
    press("Note");
    expect(screen.getByText("kept")).toBeTruthy();
    expect(entries.get("people")).toEqual({ hidden: [], shown: { note: 520 } });
    // A scrollbar's width less, and the wide list it was first asked for in, draw it all the same.
    for (const width of [500, 900]) {
      mockContainerWidth = width;
      rerender(namedList(store));
      expect(screen.getByText("kept")).toBeTruthy();
    }
  });

  it("passes over a column the list no longer has, and over one that may not be hidden", () => {
    const { store } = memoryStore({ people: { hidden: ["gone", "name"], shown: { alsoGone: 520 } } });
    render(namedList(store));
    for (const text of ["Alice", "alice@example.test", "kept"]) expect(screen.getByText(text)).toBeTruthy();
    openMenu();
    expect(boxes()).toEqual(["Name:true", "Email:true", "Note:true"]);
    expect(resetEntry()).toBeNull();
  });

  it("is one list's own, and is read again for another account", () => {
    const first = memoryStore({ people: { hidden: ["email"], shown: {} } });
    const second = memoryStore({ people: { hidden: ["note"], shown: {} } });
    const { rerender } = render(namedList(first.store));
    expect(screen.queryByText("alice@example.test")).toBeNull();
    rerender(namedList(second.store));
    expect(screen.getByText("alice@example.test")).toBeTruthy();
    expect(screen.queryByText("kept")).toBeNull();
    rerender(namedList(second.store, "places"));
    expect(screen.getByText("kept")).toBeTruthy();
    expect([...first.writes, ...second.writes]).toEqual([]);
  });

  it("is held by the list alone where the application gives no store or the list has no name", () => {
    const { store, writes } = memoryStore();
    const { unmount } = render(
      <ColumnChoiceProvider store={store}>{list()}</ColumnChoiceProvider>,
    );
    openMenu();
    press("Email");
    expect(screen.queryByText("alice@example.test")).toBeNull();
    expect(writes).toEqual([]);
    unmount();
    render(namedList(undefined));
    openMenu();
    press("Email");
    expect(screen.queryByText("alice@example.test")).toBeNull();
  });
});

describe("browserColumnChoices", () => {
  const storage = (entries: Record<string, string> = {}) => {
    const held = new Map(Object.entries(entries));
    return { held, getItem: (key: string) => held.get(key) ?? null, setItem: (key: string, value: string) => void held.set(key, value), removeItem: (key: string) => void held.delete(key) };
  };

  it("keeps one entry per list under the prefix, and none for a list with no change", () => {
    const area = storage();
    const store = browserColumnChoices("app.columns:7", area);
    store.write("people", { hidden: ["email"], shown: { note: 640 } });
    expect([...area.held.keys()]).toEqual(["app.columns:7:people"]);
    expect(store.read("people")).toEqual({ hidden: ["email"], shown: { note: 640 } });
    expect(store.read("places")).toBeUndefined();
    store.write("people", undefined);
    expect(area.held.size).toBe(0);
  });

  it.each([
    ["not JSON", "{", undefined],
    ["null", "null", { hidden: [], shown: {} }],
    ["another shape", '{"hidden":"email","shown":{"note":"wide","id":850}}', { hidden: [], shown: { id: 850 } }],
  ])("reads an entry that is %s as what it can", (_name, raw, read) => {
    expect(browserColumnChoices("p", storage({ "p:people": raw })).read("people")).toEqual(read);
  });

  it("keeps them in this browser's own storage where it is given none", () => {
    browserColumnChoices("app.columns:7").write("people", { hidden: [], shown: { note: 640 } });
    expect(JSON.parse(localStorage.getItem("app.columns:7:people") ?? "")).toEqual({ hidden: [], shown: { note: 640 } });
    localStorage.clear();
  });
});
