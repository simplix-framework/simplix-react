// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

/** The width the observer last delivered: what the list decides its columns from. */
let reportedWidth = 1200;
vi.mock("../../crud/list/use-container-width", () => ({
  useContainerWidth: () => reportedWidth,
}));

import { CrudList } from "../../crud/list/crud-list";
import type { RowActionDef } from "../../crud/shared/row-actions";

interface Row {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly note: string;
}

const data: Row[] = [{ id: 1, name: "Alice", email: "alice@example.test", note: "kept" }];

const actions: RowActionDef<Row>[] = [
  { type: "view", onClick: vi.fn() },
  { type: "edit", onClick: vi.fn() },
  { type: "delete", onClick: vi.fn() },
];

/** A name, a column the list keeps from `emailFrom` px on and one it keeps from 1000px on. */
const list = (emailFrom = 600) => (
  <CrudList>
    <CrudList.Table data={data} actions={actions}>
      <CrudList.Column field="name" header="Name" />
      <CrudList.Column field="email" header="Email" minTableWidth={emailFrom} />
      <CrudList.Column field="note" header="Note" minTableWidth={1000} />
    </CrudList.Table>
  </CrudList>
);

/** The width the list's pane has at this moment, which the observer reports one render later. */
let paneWidth = 1200;

/** The observer delivers the width the pane has. */
function report() {
  reportedWidth = paneWidth;
}

/**
 * jsdom lays nothing out, so the layout is given: every column takes 300px, three row buttons 300px
 * and the one 「⋯」 they fold into 60px, and a table is as wide as its content or as its pane,
 * whichever is wider, as a drawn `w-full` table is.
 */
function contentWidth(table: HTMLTableElement): number {
  const columns = table.querySelectorAll("thead th").length - 1;
  const folded = table.querySelector('[aria-label="common.moreActions"]') !== null;
  return columns * 300 + (folded ? 60 : 300);
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => Math.round(paneWidth));
  vi.spyOn(HTMLTableElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLTableElement) {
    return { width: Math.max(paneWidth, contentWidth(this)) } as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  reportedWidth = 1200;
  paneWidth = 1200;
});

function expectWholeTable() {
  expect(screen.getByText("Email")).toBeTruthy();
  expect(screen.getByText("Note")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "common.moreActions" })).toBeNull();
  expect(screen.getByRole("button", { name: "common.delete" })).toBeTruthy();
}

describe("a list whose pane grows when the form beside it closes", () => {
  it("draws every column and button once the observer reports the pane's width", () => {
    // Beside the form: 700px holds the name and the email with the buttons folded.
    paneWidth = 700;
    report();
    const view = render(list());
    expect(screen.getByRole("button", { name: "common.moreActions" })).toBeTruthy();
    expect(screen.getByText("Email")).toBeTruthy();

    // The form closes. The table already spans the grown pane while the list still holds 700.
    paneWidth = 1399.6;
    view.rerender(list());
    // The observer reports the pane as the browser measures it, a fraction under the rounded width.
    report();
    view.rerender(list());

    expectWholeTable();
  });

  it("keeps them when the window then narrows to a width that still holds the table", () => {
    paneWidth = 700;
    report();
    const view = render(list());

    paneWidth = 1400;
    view.rerender(list());
    report();
    view.rerender(list());
    expectWholeTable();

    // The whole table takes 1200px: 1300px holds it.
    paneWidth = 1300;
    report();
    view.rerender(list());

    expectWholeTable();
  });

  it("learns no fold from a table stretched over the grown pane", () => {
    // Beside the form the email is dropped by its own threshold, and the rest fits unfolded.
    paneWidth = 700;
    report();
    const view = render(list(800));
    expect(screen.queryByText("Email")).toBeNull();
    expect(screen.queryByRole("button", { name: "common.moreActions" })).toBeNull();

    paneWidth = 1400;
    view.rerender(list(800));
    report();
    view.rerender(list(800));

    paneWidth = 1300;
    report();
    view.rerender(list(800));

    expectWholeTable();
  });
});

describe("a list whose table is wider than its pane", () => {
  it("folds the buttons first and drops the widest column it still draws next", () => {
    // 900px of name, email and buttons in 850px: the buttons fold, and the email stays.
    paneWidth = 850;
    report();
    const view = render(list());
    expect(screen.getByRole("button", { name: "common.moreActions" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "common.delete" })).toBeNull();
    expect(screen.getByText("Email")).toBeTruthy();
    expect(screen.queryByText("Note")).toBeNull();

    // 660px folded in 640px: the email goes too.
    paneWidth = 640;
    report();
    view.rerender(list());
    expect(screen.getByRole("button", { name: "common.moreActions" })).toBeTruthy();
    expect(screen.queryByText("Email")).toBeNull();
    expect(screen.getByText("Name")).toBeTruthy();
  });

  it("still folds after the pane grew to a width that does not hold the table", () => {
    paneWidth = 500;
    report();
    const view = render(list());
    expect(screen.getByRole("button", { name: "common.moreActions" })).toBeTruthy();
    expect(screen.queryByText("Email")).toBeNull();

    // The pane grows to 700px: the email is back by its threshold, and 900px unfolded do not fit.
    paneWidth = 700;
    view.rerender(list());
    report();
    view.rerender(list());

    expect(screen.getByText("Email")).toBeTruthy();
    expect(screen.getByRole("button", { name: "common.moreActions" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "common.delete" })).toBeNull();
  });
});
