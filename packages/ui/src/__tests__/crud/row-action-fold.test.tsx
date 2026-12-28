// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

let mockContainerWidth = 1200;
vi.mock("../../crud/list/use-container-width", () => ({
  useContainerWidth: () => mockContainerWidth,
}));

import { CrudList } from "../../crud/list/crud-list";
import { getActionColumnWidth, RowActionCell, type RowActionDef } from "../../crud/shared/row-actions";
import { UIProvider } from "../../provider/ui-provider";

// The list measures its table against the width its container has at that moment, and jsdom lays
// nothing out: the container measures the width the observer is said to have reported.
let containerClientWidth: MockInstance;
beforeEach(() => {
  containerClientWidth = vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => mockContainerWidth);
});

afterEach(() => {
  cleanup();
  containerClientWidth.mockRestore();
  mockContainerWidth = 1200;
});

interface Row {
  readonly id: number;
  readonly name: string;
  readonly email: string;
}

const data: Row[] = [{ id: 1, name: "Alice", email: "alice@example.test" }];

function actionsOf(onDelete = vi.fn()): RowActionDef<Row>[] {
  return [
    { type: "view", onClick: vi.fn() },
    { type: "edit", onClick: vi.fn() },
    { type: "delete", onClick: onDelete },
  ];
}

const list = (actions: RowActionDef<Row>[]) => (
  <CrudList>
    <CrudList.Table data={data} actions={actions}>
      <CrudList.Column field="name" header="Name" />
      <CrudList.Column field="email" header="Email" minTableWidth={800} />
    </CrudList.Table>
  </CrudList>
);

/**
 * jsdom lays nothing out, so the table reports what it is given: 900px with its buttons standing, in
 * an 850px list, and 840px once they fold into one 「⋯」, as a drawn table would shrink.
 */
function measureTable() {
  return vi
    .spyOn(HTMLTableElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLTableElement) {
      const folded = this.querySelector('[aria-label="common.moreActions"]') !== null;
      return { width: folded ? 840 : 900 } as DOMRect;
    });
}

function openMenu() {
  fireEvent.keyDown(screen.getByRole("button", { name: "common.moreActions" }), { key: "Enter" });
}

describe("a table too wide for its list folds its row actions", () => {
  it("folds the buttons into one 「⋯」 before it drops a column", () => {
    mockContainerWidth = 850;
    const rect = measureTable();
    try {
      render(list(actionsOf()));
      expect(screen.getByRole("button", { name: "common.moreActions" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "common.delete" })).toBeNull();
      // The column stays: folding the buttons is what the list gives up first.
      expect(screen.getByText("Email")).toBeTruthy();
    } finally {
      rect.mockRestore();
    }
  });

  it("keeps every button when the table fits", () => {
    mockContainerWidth = 850;
    const rect = vi.spyOn(HTMLTableElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 840 } as DOMRect);
    try {
      render(list(actionsOf()));
      expect(screen.queryByRole("button", { name: "common.moreActions" })).toBeNull();
      expect(screen.getByRole("button", { name: "common.delete" })).toBeTruthy();
    } finally {
      rect.mockRestore();
    }
  });

  it("runs a folded action from the menu", () => {
    mockContainerWidth = 850;
    const rect = measureTable();
    const onDelete = vi.fn();
    try {
      render(list(actionsOf(onDelete)));
      openMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "common.delete" }));
      expect(onDelete).toHaveBeenCalledWith(data[0]);
    } finally {
      rect.mockRestore();
    }
  });

  it("sizes a folded column for one button", () => {
    const actions = actionsOf() as RowActionDef<unknown>[];
    expect(getActionColumnWidth(actions, "icon", "all")).toBe(getActionColumnWidth(actions.slice(0, 1), "icon"));
  });
});

describe("a card folds every action into one 「⋯」", () => {
  const cell = (actions: RowActionDef<Row>[]) =>
    render(
      <UIProvider>
        <RowActionCell<Row> row={data[0]} actions={actions} variant="icon" fold="all" large />
      </UIProvider>,
    );

  it("draws one large 「⋯」 for several actions", () => {
    cell(actionsOf());
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(["common.moreActions"]);
    expect(buttons[0].getAttribute("data-part-large")).toBe("true");
  });

  it("draws a lone action as a button of its own, with no menu", () => {
    cell(actionsOf().filter((a) => a.type === "view"));
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["common.view"]);
  });
});

describe("the row actions' column", () => {
  it("is pinned to the table's end, and casts its shadow only while the table overflows", () => {
    mockContainerWidth = 850;
    const rect = measureTable();
    try {
      const view = render(list(actionsOf()));
      const pinned = view.container.querySelectorAll('[data-part="crud-list-pinned-cell"]');
      // The header and the one row's cell.
      expect(pinned).toHaveLength(2);
      // The row's cell is not clipped: the fade of the columns passing under it is drawn just
      // outside its box, and clipping it hid the fade.
      expect(view.container.querySelector('td[data-part="crud-list-pinned-cell"]')?.className).not.toContain("truncate");
      // Folded, the table measures 840px in the 850px list: it no longer overflows.
      expect(view.container.querySelector("[data-overflowing]")?.getAttribute("data-overflowing")).toBe("false");
    } finally {
      rect.mockRestore();
    }
  });

  it("marks a table still wider than its list as overflowing", () => {
    mockContainerWidth = 850;
    const rect = vi.spyOn(HTMLTableElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 1000 } as DOMRect);
    try {
      const view = render(list(actionsOf()));
      expect(view.container.querySelector("[data-overflowing]")?.getAttribute("data-overflowing")).toBe("true");
    } finally {
      rect.mockRestore();
    }
  });
});
