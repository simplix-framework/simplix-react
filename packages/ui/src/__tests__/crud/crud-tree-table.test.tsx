// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en",
    exists: () => true,
  }),
}));

import React from "react";
import { CrudTree } from "../../crud/tree/crud-tree";
import { drawnClasses } from "../helpers/drawn-classes";

interface TreeNode {
  id: string;
  name: string;
  status: string;
  children: TreeNode[];
}

const treeData: TreeNode[] = [
  {
    id: "1",
    name: "Category A",
    status: "active",
    children: [
      { id: "1-1", name: "Item A-1", status: "active", children: [] },
      { id: "1-2", name: "Item A-2", status: "draft", children: [] },
    ],
  },
  {
    id: "2",
    name: "Category B",
    status: "active",
    children: [
      { id: "2-1", name: "Item B-1", status: "active", children: [] },
    ],
  },
];

interface StampedNode {
  id: string;
  name: string;
  status: string;
  updatedAt: string;
  children: StampedNode[];
}

const stamped: StampedNode[] = [
  {
    id: "1",
    name: "Category A",
    status: "active",
    updatedAt: "2026-07-06T09:30:00Z",
    children: [],
  },
];

describe("CrudTree.Column display and format", () => {
  // A tree cell renders through the same function a list cell does, so a column declaring
  // `format` or `display` means the same thing in either table.
  it("formats a temporal column instead of printing the instant", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={stamped}>
          <CrudTree.Column<StampedNode> field="name" header="Name" />
          <CrudTree.Column<StampedNode> field="updatedAt" header="Updated" format="date" />
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(screen.queryByText("2026-07-06T09:30:00Z")).toBeNull();
    expect(screen.getByText(/Jul/)).toBeTruthy();
  });

  it("renders a badge column with its translated label", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={stamped}>
          <CrudTree.Column<StampedNode> field="name" header="Name" />
          <CrudTree.Column<StampedNode>
            field="status"
            header="Status"
            display="badge"
            variants={{ active: "default" }}
            enumName="Status"
            enumLabel={(_enumName, value) => (value === "active" ? "In use" : value)}
          />
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(screen.getByText("In use")).toBeTruthy();
  });

  it("still hands the render prop the raw value", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={stamped}>
          <CrudTree.Column<StampedNode> field="name" header="Name" />
          <CrudTree.Column<StampedNode> field="updatedAt" header="Updated" format="date">
            {({ value }) => <span>raw:{String(value)}</span>}
          </CrudTree.Column>
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(screen.getByText("raw:2026-07-06T09:30:00Z")).toBeTruthy();
  });
});

describe("CrudTree.Table", () => {
  it("renders tree data with column headers", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={treeData}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
          <CrudTree.Column<TreeNode> field="status" header="Status" />
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.getByText("Status")).toBeTruthy();
    // Root nodes should be visible
    expect(screen.getByText("Category A")).toBeTruthy();
    expect(screen.getByText("Category B")).toBeTruthy();
  });

  it("keeps a leaf row's toggle slot out of the accessibility tree, where it would be a button with no name", () => {
    const { container } = render(
      <CrudTree>
        <CrudTree.Table data={treeData}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    const leaves = [...container.querySelectorAll('[data-slot="crud-tree-toggle"][data-branch="false"]')];
    expect(leaves.length).toBeGreaterThan(0);
    for (const leaf of leaves) expect(leaf.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getAllByRole("button").every((button) => (button.getAttribute("aria-label") ?? button.textContent ?? "").trim() !== "")).toBe(true);
  });

  it("shows children when node is expanded (default initialExpandedDepth=1)", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={treeData}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    // With initialExpandedDepth=1, root level is expanded
    expect(screen.getByText("Item A-1")).toBeTruthy();
    expect(screen.getByText("Item B-1")).toBeTruthy();
  });

  it("renders skeleton rows when loading and data is empty", () => {
    const { container } = render(
      <CrudTree>
        <CrudTree.Table data={[]} isLoading>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    const rows = container.querySelectorAll("tbody tr");
    expect(rows.length).toBe(5);
  });

  it("calls onRowClick when row is clicked", () => {
    const onRowClick = vi.fn();
    render(
      <CrudTree>
        <CrudTree.Table data={treeData} onRowClick={onRowClick}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    const row = screen.getByTestId("tree-row-2");
    fireEvent.click(row);
    expect(onRowClick).toHaveBeenCalled();
  });

  it("highlights active row", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={treeData} activeRowId="2">
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    const row = screen.getByTestId("tree-row-2");
    expect(drawnClasses(row)).toContain("bg-muted/50");
  });

  it("renders sortable column header as button", () => {
    const onSortChange = vi.fn();
    render(
      <CrudTree>
        <CrudTree.Table
          data={treeData}
          sort={null}
          onSortChange={onSortChange}
        >
          <CrudTree.Column<TreeNode> field="name" header="Name" sortable />
        </CrudTree.Table>
      </CrudTree>,
    );
    const sortBtn = screen.getByText("Name").closest("button");
    expect(sortBtn).toBeTruthy();
    fireEvent.click(sortBtn!);
    expect(onSortChange).toHaveBeenCalledWith({ field: "name", direction: "asc" });
  });

  it("toggles sort direction on same column click", () => {
    const onSortChange = vi.fn();
    render(
      <CrudTree>
        <CrudTree.Table
          data={treeData}
          sort={{ field: "name", direction: "asc" }}
          onSortChange={onSortChange}
        >
          <CrudTree.Column<TreeNode> field="name" header="Name" sortable />
        </CrudTree.Table>
      </CrudTree>,
    );
    const sortBtn = screen.getByText("Name").closest("button");
    fireEvent.click(sortBtn!);
    expect(onSortChange).toHaveBeenCalledWith({ field: "name", direction: "desc" });
  });

  it("renders custom cell content via children", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={treeData}>
          <CrudTree.Column<TreeNode> field="name" header="Name">
            {({ value }) => <strong>Custom: {String(value)}</strong>}
          </CrudTree.Column>
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(screen.getByText("Custom: Category A")).toBeTruthy();
  });

  it("renders action column with buttons", () => {
    const onEdit = vi.fn();
    render(
      <CrudTree>
        <CrudTree.Table
          data={treeData}
          actions={[{ type: "edit" as const, onClick: onEdit }]}
          actionVariant="outline"
        >
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    const editButtons = screen.getAllByText("common.edit");
    expect(editButtons.length).toBeGreaterThan(0);
  });

  it("renders action column with icon variant", () => {
    const onView = vi.fn();
    render(
      <CrudTree>
        <CrudTree.Table
          data={treeData}
          actions={[{ type: "view" as const, onClick: onView }]}
          actionVariant="icon"
        >
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });

  it("renders headerActions in header when provided", () => {
    render(
      <CrudTree>
        <CrudTree.Table
          data={treeData}
          headerActions={<span>Header Action</span>}
        >
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(screen.getByText("Header Action")).toBeTruthy();
  });

  it("filters tree by search from context", () => {
    render(
      <CrudTree>
        <CrudTree.Search value="B-1" onChange={() => {}} />
        <CrudTree.Table data={treeData} searchFields={["name"]}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    // "Item B-1" should be visible, "Item A-1" may be filtered out
    expect(screen.getByText("Item B-1")).toBeTruthy();
  });

  it("keeps a row when every word of the search is found in one of its fields", () => {
    const rows = [
      { id: "1", name: "Main hall", code: "1F-01", children: [] },
      { id: "2", name: "Main lab", code: "2F-01", children: [] },
      { id: "3", name: "Annex hall", code: "1F-01", children: [] },
    ];
    render(
      <CrudTree>
        <CrudTree.Search />
        <CrudTree.Table data={rows} searchFields={["name", "code"]}>
          <CrudTree.Column<(typeof rows)[number]> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "main 1f" } });
    expect(screen.getByText("Main hall")).toBeTruthy();
    expect(screen.queryByText("Main lab")).toBeNull();
    expect(screen.queryByText("Annex hall")).toBeNull();
  });

  it("says so when the search matches nothing, and draws no such row otherwise", () => {
    render(
      <CrudTree>
        <CrudTree.Search />
        <CrudTree.Table data={treeData} searchFields={["name"]}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(screen.queryByTestId("tree-no-match")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "no such item" } });
    expect(screen.getByTestId("tree-no-match")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "B-1" } });
    expect(screen.queryByTestId("tree-no-match")).toBeNull();
  });

  it("toggles node expansion on chevron click", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={treeData} tree={{ initialExpandedDepth: 0 }}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    // With initialExpandedDepth=0, children are collapsed
    expect(screen.queryByText("Item A-1")).toBeNull();

    // Click expand button for Category A
    const expandBtn = screen.getAllByLabelText("tree.expand")[0];
    fireEvent.click(expandBtn);
    expect(screen.getByText("Item A-1")).toBeTruthy();
  });
});

describe("CrudTree.TableCard", () => {
  it("wraps the table in a bordered card frame", () => {
    const { container } = render(
      <CrudTree>
        <CrudTree.TableCard maxHeight={340}>
          <CrudTree.Table data={treeData}>
            <CrudTree.Column<TreeNode> field="name" header="Name" />
          </CrudTree.Table>
        </CrudTree.TableCard>
      </CrudTree>,
    );
    const card = container.querySelector("[data-slot='table-card-frame']");
    expect(card).toBeTruthy();
    // Table still renders inside the card.
    expect(screen.getByText("Category A")).toBeTruthy();
  });

  it("applies a sticky header when framed", () => {
    const { container } = render(
      <CrudTree>
        <CrudTree.TableCard maxHeight={340}>
          <CrudTree.Table data={treeData}>
            <CrudTree.Column<TreeNode> field="name" header="Name" />
          </CrudTree.Table>
        </CrudTree.TableCard>
      </CrudTree>,
    );
    const stickyHead = container.querySelector("thead th.sticky");
    expect(stickyHead).toBeTruthy();
  });

  it("renders without a card frame when used standalone (no regression)", () => {
    const { container } = render(
      <CrudTree>
        <CrudTree.Table data={treeData}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(container.querySelector("[data-slot='table-card-frame']")).toBeNull();
    // Standalone tables use the ancestor-driven sticky header by default:
    // no CSS-sticky cells, the container is marked for the scroll-synced mode.
    expect(container.querySelector("thead th.sticky")).toBeNull();
    expect(container.querySelector('[data-sticky-header="ancestor"]')).toBeTruthy();
  });

  it("disables the sticky header with stickyHeader={false}", () => {
    const { container } = render(
      <CrudTree>
        <CrudTree.Table data={treeData} stickyHeader={false}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
      </CrudTree>,
    );
    expect(container.querySelector("thead th.sticky")).toBeNull();
    expect(container.querySelector("[data-sticky-header]")).toBeNull();
  });
});

describe("CrudTree.Empty", () => {
  it("renders default no-data message", () => {
    render(
      <CrudTree>
        <CrudTree.Empty />
      </CrudTree>,
    );
    expect(screen.getByText("list.noData")).toBeTruthy();
  });

  it("renders with specific reason", () => {
    render(
      <CrudTree>
        <CrudTree.Empty reason="no-search" />
      </CrudTree>,
    );
    expect(screen.getByText("list.noSearch")).toBeTruthy();
  });

  it("renders with custom messages", () => {
    render(
      <CrudTree>
        <CrudTree.Empty reason="no-data" messages={{ "no-data": "Empty tree" }} />
      </CrudTree>,
    );
    expect(screen.getByText("Empty tree")).toBeTruthy();
  });

  it("renders children as string", () => {
    render(
      <CrudTree>
        <CrudTree.Empty>No nodes found</CrudTree.Empty>
      </CrudTree>,
    );
    expect(screen.getByText("No nodes found")).toBeTruthy();
  });

  it("renders children as render function", () => {
    render(
      <CrudTree>
        <CrudTree.Empty reason="error">
          {({ reason }) => <span>Reason: {reason}</span>}
        </CrudTree.Empty>
      </CrudTree>,
    );
    expect(screen.getByText("Reason: error")).toBeTruthy();
  });
});

describe("CrudTree.HeaderActions", () => {
  it("renders expand/collapse buttons when expansion context available", () => {
    render(
      <CrudTree>
        <CrudTree.Table data={treeData}>
          <CrudTree.Column<TreeNode> field="name" header="Name" />
        </CrudTree.Table>
        <CrudTree.ExpandToggle />
      </CrudTree>,
    );
    // After TreeTable renders, expansion context is set
    // ExpandToggle should render buttons
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });
});
