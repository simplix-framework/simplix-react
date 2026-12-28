// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string, values?: { name: string; action: string }) => (values ? `${values.name} ${values.action}` : key), locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

/** The width the observer last delivered: what the tree decides its columns from. */
let reportedWidth = 1200;
vi.mock("../../crud/list/use-container-width", () => ({
  useContainerWidth: () => reportedWidth,
}));

import { CrudTree } from "../../crud/tree/crud-tree";
import type { RowActionDef } from "../../crud/shared/row-actions";

interface Node {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly code: string;
  readonly children: Node[];
}

const data: Node[] = [{ id: "1", name: "Head office", kind: "Company", code: "HQ", children: [] }];

const actions: RowActionDef<Node>[] = [
  { type: "view", onClick: vi.fn() },
  { type: "edit", onClick: vi.fn() },
  { type: "add-child", onClick: vi.fn() },
  { type: "delete", onClick: vi.fn() },
];

const tree = () => (
  <CrudTree>
    <CrudTree.Table data={data} actions={actions}>
      <CrudTree.Column<Node> field="name" header="Name" />
      <CrudTree.Column<Node> field="kind" header="Kind" />
      <CrudTree.Column<Node> field="code" header="Code" />
    </CrudTree.Table>
  </CrudTree>
);

/** The width the tree's pane has at this moment, which the observer reports one render later. */
let paneWidth = 1200;

/** The observer delivers the width the pane has. */
function report() {
  reportedWidth = paneWidth;
}

/** The width the tree's three columns and four buttons take, as the organisation tree measures. */
const FULL_TABLE = 536;

beforeEach(() => {
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => Math.round(paneWidth));
  // jsdom lays nothing out, so the layout is given: a narrow tree is laid out at its pane's width,
  // and a full one is as wide as its content or as its pane, whichever is wider.
  vi.spyOn(HTMLTableElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLTableElement) {
    const narrow = this.closest("[data-narrow]") !== null;
    return { width: narrow ? paneWidth : Math.max(paneWidth, FULL_TABLE) } as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  reportedWidth = 1200;
  paneWidth = 1200;
});

function expectWholeTree() {
  expect(screen.getByText("Code")).toBeTruthy();
  expect(screen.getByText("HQ")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Head office common.moreActions" })).toBeNull();
  expect(screen.getByRole("button", { name: "Head office common.delete" })).toBeTruthy();
  expect(screen.getByRole("table").closest("[data-narrow]")).toBeNull();
}

function expectNarrowTree() {
  expect(screen.queryByText("Code")).toBeNull();
  expect(screen.getByRole("button", { name: "Head office common.moreActions" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Head office common.delete" })).toBeNull();
}

describe("a tree whose pane grows when the form beside it closes", () => {
  it("draws every column and button once the observer reports the pane's width", () => {
    // Beside the form: 700px holds the whole tree.
    paneWidth = 700;
    report();
    const view = render(tree());
    expectWholeTree();

    // The form closes. The table already spans the grown pane while the tree still holds 700.
    paneWidth = 1399.6;
    view.rerender(tree());
    // The observer reports the pane as the browser measures it, a fraction under the rounded width.
    report();
    view.rerender(tree());

    expectWholeTree();
  });

  it("keeps them when the window then narrows to a width that still holds the table", () => {
    paneWidth = 700;
    report();
    const view = render(tree());

    paneWidth = 1400;
    view.rerender(tree());
    report();
    view.rerender(tree());
    expectWholeTree();

    paneWidth = 1300;
    report();
    view.rerender(tree());

    expectWholeTree();
  });
});

describe("a tree whose table is wider than its pane", () => {
  it("keeps the first two columns and folds the buttons", () => {
    paneWidth = 338;
    report();
    render(tree());
    expectNarrowTree();
  });

  it("stays narrow after the pane grew to a width that does not hold the table, and is whole once it does", () => {
    paneWidth = 338;
    report();
    const view = render(tree());
    expectNarrowTree();

    paneWidth = 500;
    view.rerender(tree());
    report();
    view.rerender(tree());
    expectNarrowTree();

    paneWidth = 600;
    view.rerender(tree());
    report();
    view.rerender(tree());
    expectWholeTree();
  });
});
