// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string, values?: { name: string; action: string }) => (values ? `${values.name} ${values.action}` : key), locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

let mockContainerWidth = 1200;
vi.mock("../../crud/list/use-container-width", () => ({
  useContainerWidth: () => mockContainerWidth,
}));

import { CrudTree } from "../../crud/tree/crud-tree";
import { getActionColumnWidth, type RowActionDef } from "../../crud/shared/row-actions";

// The tree measures its table against the width its container has at that moment, and jsdom lays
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

interface Node {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly code: string;
  readonly children: Node[];
}

const data: Node[] = [
  { id: "1", name: "Head office", kind: "Company", code: "HQ", children: [] },
];

function actionsOf(onDelete = vi.fn()): RowActionDef<Node>[] {
  return [
    { type: "view", onClick: vi.fn() },
    { type: "edit", onClick: vi.fn() },
    { type: "add-child", onClick: vi.fn() },
    { type: "delete", onClick: onDelete },
  ];
}

const tree = (actions: RowActionDef<Node>[], folded?: boolean) => (
  <CrudTree>
    <CrudTree.Table data={data} actions={actions} folded={folded}>
      <CrudTree.Column<Node> field="name" header="Name" />
      <CrudTree.Column<Node> field="kind" header="Kind" />
      <CrudTree.Column<Node> field="code" header="Code" />
    </CrudTree.Table>
  </CrudTree>
);

/**
 * jsdom lays nothing out, so the table reports what it is given: 536px drawn in full, as the
 * organisation tree measures on a phone, and 338px once narrow, the width of the container.
 */
function measureTable() {
  return vi
    .spyOn(HTMLTableElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLTableElement) {
      const narrow = this.closest("[data-narrow]") !== null;
      return { width: narrow ? 338 : 536 } as DOMRect;
    });
}

function tableOf(): HTMLTableElement {
  return screen.getByRole("table") as HTMLTableElement;
}

describe("a tree too narrow for its table", () => {
  it("keeps the first two columns and folds the row actions into one 「⋯」", () => {
    mockContainerWidth = 338;
    const rect = measureTable();
    try {
      render(tree(actionsOf()));
      expect(screen.getByText("Name")).toBeTruthy();
      expect(screen.getByText("Kind")).toBeTruthy();
      expect(screen.queryByText("Code")).toBeNull();
      expect(screen.queryByText("HQ")).toBeNull();
      const more = screen.getByRole("button", { name: "Head office common.moreActions" });
      // The card's button: a 40px touch target rather than the strip's own size.
      expect(more.getAttribute("data-part-large")).toBe("true");
      expect(screen.queryByRole("button", { name: "Head office common.delete" })).toBeNull();
    } finally {
      rect.mockRestore();
    }
  });

  it("lays the table out at the container's width", () => {
    mockContainerWidth = 338;
    const rect = measureTable();
    try {
      render(tree(actionsOf()));
      expect(tableOf().className).toContain("table-fixed");
      expect(tableOf().className).not.toContain("table-auto");
      const heads = tableOf().querySelectorAll("thead th");
      expect((heads[heads.length - 1] as HTMLElement).style.width).toBe(`${getActionColumnWidth(actionsOf() as RowActionDef<unknown>[], "icon", "all", true)}px`);
    } finally {
      rect.mockRestore();
    }
  });

  it("runs a folded action from the menu", () => {
    mockContainerWidth = 338;
    const rect = measureTable();
    const onDelete = vi.fn();
    try {
      render(tree(actionsOf(onDelete)));
      fireEvent.keyDown(screen.getByRole("button", { name: "Head office common.moreActions" }), { key: "Enter" });
      fireEvent.click(screen.getByRole("menuitem", { name: "common.delete" }));
      expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
    } finally {
      rect.mockRestore();
    }
  });
});

describe("a tree whose table fits", () => {
  it("draws every column and every button, laid out as before", () => {
    mockContainerWidth = 1200;
    const rect = measureTable();
    try {
      render(tree(actionsOf()));
      expect(screen.getByText("Code")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Head office common.moreActions" })).toBeNull();
      expect(screen.getByRole("button", { name: "Head office common.delete" })).toBeTruthy();
      expect(tableOf().className).toContain("table-auto");
      expect(tableOf().closest("[data-narrow]")).toBeNull();
    } finally {
      rect.mockRestore();
    }
  });
});

describe("a tree told to fold", () => {
  it("folds where its table would fit, and draws in full again once it is no longer told to", () => {
    // The names of a phone's tree go on over more lines, so the table takes the width it is given.
    mockContainerWidth = 600;
    const rect = measureTable();
    try {
      const { rerender } = render(tree(actionsOf(), true));
      expect(screen.queryByText("Code")).toBeNull();
      expect(tableOf().className).toContain("table-fixed");
      expect(screen.getAllByRole("button", { name: /common\./ })).toEqual([screen.getByRole("button", { name: "Head office common.moreActions" })]);
      rerender(tree(actionsOf()));
      expect(screen.getByText("Code")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Head office common.delete" })).toBeTruthy();
    } finally {
      rect.mockRestore();
    }
  });
});

describe("the width of a folded action column", () => {
  const actions = actionsOf() as RowActionDef<unknown>[];

  it("holds a card's 40px 「⋯」, the strip's border and the cell's padding", () => {
    expect(getActionColumnWidth(actions, "icon", "all", true)).toBeGreaterThanOrEqual(40 + 2 + 24);
  });

  it("leaves the strip-sized 「⋯」 where it was", () => {
    expect(getActionColumnWidth(actions, "icon", "all")).toBe(54);
  });
});
