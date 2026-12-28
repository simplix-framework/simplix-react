// @vitest-environment jsdom
/** A button drawn as a glyph says which row it acts on, or a reader who tabs from row to row hears one name over and over. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string, values?: { name: string; action: string }) => (values?.action ? `${values.name} ${values.action}` : key), locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

let mockContainerWidth = 1200;
vi.mock("../../crud/list/use-container-width", () => ({ useContainerWidth: () => mockContainerWidth }));

import { CrudList } from "../../crud/list/crud-list";
import type { ActionVariant, RowActionDef } from "../../crud/shared/row-actions";
import { CrudTree } from "../../crud/tree/crud-tree";

afterEach(() => {
  cleanup();
  mockContainerWidth = 1200;
});

interface Row {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly children?: Row[];
}

const rows: Row[] = [
  { id: "1", code: "V-1", name: "Kim" },
  { id: "2", code: "V-2", name: "Lee" },
];
const actions: RowActionDef<Row>[] = [
  { type: "edit", onClick: vi.fn() },
  { type: "delete", onClick: vi.fn(), disabled: (row) => row.id === "2", disabledReason: () => "Still referred to" },
];

interface ListOptions {
  readonly naming?: boolean;
  readonly rowName?: (row: Row) => string | undefined;
  readonly actionVariant?: ActionVariant;
}

const list = ({ naming = true, rowName, actionVariant }: ListOptions = {}) => (
  <CrudList>
    <CrudList.Table<Row>
      data={rows}
      actions={actions}
      actionVariant={actionVariant}
      rowName={rowName}
      cardBreakpoint={400}
      cardTitle={({ row }) => <span>{row.name}</span>}
    >
      <CrudList.Column<Row> field="code" header="Code" />
      <CrudList.Column<Row> field="name" header="Name" hideable={naming ? false : undefined} />
    </CrudList.Table>
  </CrudList>
);

const names = (): (string | null)[] => screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"));

describe("the buttons of a row", () => {
  it("names each glyph by the column that names its row, one that cannot be pressed included", () => {
    render(list());
    expect(names()).toEqual(["Kim common.edit", "Kim common.delete", "Lee common.edit", "Lee common.delete"]);
  });

  it("names the 「⋯」 of each card by its row", () => {
    mockContainerWidth = 300;
    render(list());
    expect(names()).toEqual(["Kim common.moreActions", "Lee common.moreActions"]);
  });

  it("takes the screen's own name of a row before the column's", () => {
    render(list({ rowName: (row) => (row.id === "1" ? `${row.name} (${row.code})` : undefined) }));
    expect(names()).toEqual(["Kim (V-1) common.edit", "Kim (V-1) common.delete", "Lee common.edit", "Lee common.delete"]);
  });

  it("keeps the action's name alone in a list that names no row", () => {
    render(list({ naming: false }));
    expect(names()).toEqual(["common.edit", "common.delete", "common.edit", "common.delete"]);
  });

  it("leaves a button that shows its label named by what it shows", () => {
    render(list({ actionVariant: "outline" }));
    expect(screen.getAllByRole("button", { name: "common.edit" })).toHaveLength(2);
    expect(names()).toEqual([null, null, null, null]);
  });
});

describe("the buttons of a tree's row", () => {
  const nested: Row[] = [{ ...rows[0]!, children: [rows[1]!] }];
  const tree = (rowName?: (row: Row) => string) => (
    <CrudTree>
      <CrudTree.Table<Row> data={nested} actions={actions} rowName={rowName}>
        <CrudTree.Column<Row> field="name" header="Name" />
        <CrudTree.Column<Row> field="code" header="Code" />
      </CrudTree.Table>
    </CrudTree>
  );

  it("names each glyph by the first column, which names the node", () => {
    render(tree());
    expect(names()).toEqual(expect.arrayContaining(["Kim common.edit", "Kim common.delete", "Lee common.edit", "Lee common.delete"]));
  });

  it("takes the screen's own name of a node before the column's", () => {
    render(tree((row) => row.code));
    expect(names()).toEqual(expect.arrayContaining(["V-1 common.edit", "V-2 common.delete"]));
  });
});
