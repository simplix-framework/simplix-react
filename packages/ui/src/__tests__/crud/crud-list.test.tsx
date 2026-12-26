// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      if (opts?.count !== undefined) return `${opts.count} selected`;
      return key;
    },
    locale: "en",
    exists: () => true,
  }),
  useLocale: () => "en",
  useGroupedFigure: () => (figure: number | undefined) => figure?.toLocaleString("en"),
}));

// Mock useContainerWidth to always return a large width (table mode)
vi.mock("../../crud/list/use-container-width", () => ({
  useContainerWidth: () => 1200,
}));

// Mock @dnd-kit/core and @dnd-kit/sortable
vi.mock("@dnd-kit/core", () => ({
  DndContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  closestCenter: vi.fn(),
}));
vi.mock("@dnd-kit/sortable", () => ({
  SortableContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  verticalListSortingStrategy: {},
}));

// Mock reorder dependencies
vi.mock("../../crud/reorder/use-reorder", () => ({
  useReorder: () => ({
    sensors: [],
    handleDragStart: vi.fn(),
    handleDragEnd: vi.fn(),
    isDragEnabled: false,
    activeId: null,
    activateOrderSort: vi.fn(),
    getRowId: (row: Record<string, unknown>) => String(row.id),
    optimisticData: [],
  }),
}));
vi.mock("../../crud/reorder/drag-handle", () => ({
  DragHandleHeader: () => <span>DragHeader</span>,
  DragHandleCell: () => <span>DragHandle</span>,
}));
vi.mock("../../crud/reorder/draggable-row", () => ({
  DraggableRow: () => <tr><td>DraggableRow</td></tr>,
}));
vi.mock("../../crud/reorder/draggable-card", () => ({
  DraggableCard: () => <div>DraggableCard</div>,
}));

import React from "react";
import { CrudList } from "../../crud/list/crud-list";
import { drawnClasses } from "../helpers/drawn-classes";

// ── ListRoot ──

describe("CrudList (ListRoot)", () => {
  it("renders with data-testid", () => {
    render(<CrudList>Content</CrudList>);
    expect(screen.getByTestId("crud-list")).toBeTruthy();
  });

  it("renders children", () => {
    render(<CrudList>Hello List</CrudList>);
    expect(screen.getByText("Hello List")).toBeTruthy();
  });

  it("applies custom className", () => {
    const { container } = render(<CrudList className="my-list">Content</CrudList>);
    const el = container.querySelector("[data-testid='crud-list']");
    expect(el?.className).toContain("my-list");
  });
});

// ── List.Toolbar ──

describe("CrudList.Toolbar", () => {
  it("renders children", () => {
    render(
      <CrudList.Toolbar>
        <button>Create</button>
      </CrudList.Toolbar>,
    );
    expect(screen.getByText("Create")).toBeTruthy();
  });

  it("applies custom className", () => {
    const { container } = render(
      <CrudList.Toolbar className="my-toolbar">
        Content
      </CrudList.Toolbar>,
    );
    expect(container.firstElementChild?.className).toContain("my-toolbar");
  });
});

// ── List.Search ──

describe("CrudList.Search", () => {
  it("renders search input with placeholder", () => {
    render(
      <CrudList.Search value="" onChange={vi.fn()} placeholder="Search..." />,
    );
    expect(screen.getByPlaceholderText("Search...")).toBeTruthy();
  });

  it("uses default placeholder from i18n when not provided", () => {
    render(<CrudList.Search value="" onChange={vi.fn()} />);
    expect(screen.getByPlaceholderText("list.searchPlaceholder")).toBeTruthy();
  });

  it("displays current value", () => {
    render(<CrudList.Search value="hello" onChange={vi.fn()} />);
    const input = screen.getByRole("searchbox") as HTMLInputElement;
    expect(input.value).toBe("hello");
  });

  it("hands every letter over where it is given no pause", () => {
    const onChange = vi.fn();
    render(<CrudList.Search value="" onChange={onChange} pause={0} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "test" } });
    expect(onChange).toHaveBeenCalledWith("test");
  });
});

// ── List.Column ──

describe("CrudList.Column", () => {
  it("renders null (declaration-only component)", () => {
    const { container } = render(<CrudList.Column field="name" header="Name" />);
    expect(container.innerHTML).toBe("");
  });
});

// ── List.Table ──

describe("CrudList.Table", () => {
  interface TestItem {
    id: number;
    name: string;
    status: string;
  }

  const testData: TestItem[] = [
    { id: 1, name: "Alice", status: "active" },
    { id: 2, name: "Bob", status: "inactive" },
    { id: 3, name: "Charlie", status: "active" },
  ];

  it("renders table with column headers and row data", () => {
    render(
      <CrudList>
        <CrudList.Table data={testData}>
          <CrudList.Column<TestItem> field="name" header="Name" />
          <CrudList.Column<TestItem> field="status" header="Status" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.getByText("Status")).toBeTruthy();
    expect(screen.getByText("Alice")).toBeTruthy();
    expect(screen.getByText("Bob")).toBeTruthy();
    expect(screen.getByText("Charlie")).toBeTruthy();
  });

  it("renders skeleton rows when isLoading and data is empty", () => {
    const { container } = render(
      <CrudList>
        <CrudList.Table data={[]} isLoading>
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    // 5 skeleton rows
    const rows = container.querySelectorAll("tbody tr");
    expect(rows.length).toBe(5);
  });

  it("renders empty message when emptyReason='no-data' and data is empty", () => {
    render(
      <CrudList>
        <CrudList.Table data={[]} emptyReason="no-data">
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("list.noData")).toBeTruthy();
  });

  it("renders slots.empty instead of the default empty state", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={[]}
          emptyReason="no-data"
          slots={{ empty: ({ reason }) => <div>custom-empty:{reason}</div> }}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("custom-empty:no-data")).toBeTruthy();
    expect(screen.queryByText("list.noData")).toBeNull();
  });

  it("renders slots.rowActions for each row (no actions prop needed)", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          slots={{ rowActions: ({ row }) => <button>act-{row.id}</button> }}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("act-1")).toBeTruthy();
    expect(screen.getByText("act-2")).toBeTruthy();
    expect(screen.getByText("act-3")).toBeTruthy();
  });

  it("renders EmptyReasonCard for no-filter reason when empty", () => {
    render(
      <CrudList>
        <CrudList.Table data={[]} emptyReason="no-filter">
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("list.noFilterTitle")).toBeTruthy();
  });

  it("renders EmptyReasonCard for no-search reason when empty", () => {
    render(
      <CrudList>
        <CrudList.Table data={[]} emptyReason="no-search">
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("list.noSearchTitle")).toBeTruthy();
  });

  it("renders EmptyReasonCard for unavailable reason when empty", () => {
    render(
      <CrudList>
        <CrudList.Table data={[]} emptyReason="unavailable">
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("list.unavailableTitle")).toBeTruthy();
    expect(screen.getByText("list.unavailableDescription")).toBeTruthy();
  });

  it("renders custom emptyState for no-data reason", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={[]}
          emptyReason="no-data"
          emptyState={{ title: "Nothing here", description: "Add some items" }}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Nothing here")).toBeTruthy();
    expect(screen.getByText("Add some items")).toBeTruthy();
  });

  it("handles sortable column click", () => {
    const onSortChange = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          sort={null}
          onSortChange={onSortChange}
        >
          <CrudList.Column<TestItem> field="name" header="Name" sortable />
        </CrudList.Table>
      </CrudList>,
    );
    // Click on sortable header
    const sortBtn = screen.getByText("Name").closest("button");
    expect(sortBtn).toBeTruthy();
    fireEvent.click(sortBtn!);
    expect(onSortChange).toHaveBeenCalledWith({ field: "name", direction: "asc" });
  });

  it("says on each sortable head which way the rows stand by it, and nothing on another", () => {
    const list = (sort: { field: string; direction: "asc" | "desc" } | null) => (
      <CrudList>
        <CrudList.Table data={testData} sort={sort} onSortChange={vi.fn()}>
          <CrudList.Column<TestItem> field="name" header="Name" sortable />
          <CrudList.Column<TestItem> field="id" header="Number" sortable />
          <CrudList.Column<TestItem> header="Note">{() => "-"}</CrudList.Column>
        </CrudList.Table>
      </CrudList>
    );
    const orders = () => ["Name", "Number", "Note"].map((name) => screen.getByText(name).closest("th")!.getAttribute("aria-sort"));
    const { rerender } = render(list(null));
    expect(orders()).toEqual(["none", "none", null]);
    rerender(list({ field: "name", direction: "asc" }));
    expect(orders()).toEqual(["ascending", "none", null]);
    rerender(list({ field: "id", direction: "desc" }));
    expect(orders()).toEqual(["none", "descending", null]);
  });

  it("puts the sort button's label at the end of an end-aligned column, over its values", () => {
    render(
      <CrudList>
        <CrudList.Table data={testData} sort={null} onSortChange={vi.fn()}>
          <CrudList.Column<TestItem> field="name" header="Name" sortable />
          <CrudList.Column<TestItem> field="id" header="Number" sortable align="end" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(drawnClasses(screen.getByText("Number").closest("button"))).toContain("justify-end");
    expect(drawnClasses(screen.getByText("Name").closest("button"))).not.toContain("justify-end");
  });

  it("toggles sort direction when clicking same column", () => {
    const onSortChange = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          sort={{ field: "name", direction: "asc" }}
          onSortChange={onSortChange}
        >
          <CrudList.Column<TestItem> field="name" header="Name" sortable />
        </CrudList.Table>
      </CrudList>,
    );
    const sortBtn = screen.getByText("Name").closest("button");
    fireEvent.click(sortBtn!);
    expect(onSortChange).toHaveBeenCalledWith({ field: "name", direction: "desc" });
  });

  it("renders selectable checkboxes", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          selectable
          selectedIndices={new Set([1])}
          onSelectionChange={vi.fn()}
          onSelectAll={vi.fn()}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const selectAllCheckbox = screen.getByLabelText("list.selectAllRows");
    expect(selectAllCheckbox).toBeTruthy();
    const row2Checkbox = screen.getAllByLabelText("list.selectRow")[1] as HTMLInputElement;
    expect(row2Checkbox.checked).toBe(true);
  });

  it("calls onSelectAll when header checkbox clicked", () => {
    const onSelectAll = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          selectable
          selectedIndices={new Set()}
          onSelectionChange={vi.fn()}
          onSelectAll={onSelectAll}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    fireEvent.click(screen.getByLabelText("list.selectAllRows"));
    expect(onSelectAll).toHaveBeenCalledTimes(1);
  });

  it("calls onSelectionChange when row checkbox clicked", () => {
    const onSelectionChange = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          selectable
          selectedIndices={new Set()}
          onSelectionChange={onSelectionChange}
          onSelectAll={vi.fn()}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    fireEvent.click(screen.getAllByLabelText("list.selectRow")[0]);
    expect(onSelectionChange).toHaveBeenCalledWith(0);
  });

  it("calls onRowClick when a row is clicked", () => {
    const onRowClick = vi.fn();
    render(
      <CrudList>
        <CrudList.Table data={testData} onRowClick={onRowClick}>
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    fireEvent.click(screen.getByText("Alice").closest("tr")!);
    expect(onRowClick).toHaveBeenCalledWith(testData[0]);
  });

  it("does not call onRowClick when the selection checkbox is clicked", () => {
    const onRowClick = vi.fn();
    const onSelectionChange = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          onRowClick={onRowClick}
          selectable
          selectedIndices={new Set()}
          onSelectionChange={onSelectionChange}
          onSelectAll={vi.fn()}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    fireEvent.click(screen.getAllByLabelText("list.selectRow")[0]);
    expect(onSelectionChange).toHaveBeenCalledWith(0);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("does not call onRowClick when a custom row action is clicked", () => {
    const onRowClick = vi.fn();
    const onCustomAction = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          onRowClick={onRowClick}
          slots={{
            rowActions: () => (
              <button type="button" onClick={onCustomAction}>
                Archive
              </button>
            ),
          }}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    fireEvent.click(screen.getAllByText("Archive")[0]);
    expect(onCustomAction).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("renders action column with buttons", () => {
    const onEdit = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          actions={[{ type: "edit", onClick: onEdit }]}
          actionVariant="outline"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const editButtons = screen.getAllByText("common.edit");
    expect(editButtons.length).toBe(3);
    fireEvent.click(editButtons[0].closest("button")!);
    expect(onEdit).toHaveBeenCalledWith(testData[0]);
  });

  it("renders action column with icon variant", () => {
    const onView = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          actions={[{ type: "view", onClick: onView }]}
          actionVariant="icon"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    // Icon variant uses tooltips, just check buttons exist
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThanOrEqual(3);
  });

  it("hides action when 'when' returns false", () => {
    const onEdit = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          actions={[{ type: "edit", onClick: onEdit, when: (row: TestItem) => row.status === "active" }]}
          actionVariant="outline"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    // Only Alice and Charlie are active, so 2 edit buttons
    const editButtons = screen.getAllByText("common.edit");
    expect(editButtons.length).toBe(2);
  });

  it("disables action when disabled returns true", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={[testData[0]]}
          actions={[{ type: "edit", onClick: vi.fn(), disabled: () => true }]}
          actionVariant="outline"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const editBtn = screen.getByText("common.edit").closest("button");
    expect(editBtn?.disabled).toBe(true);
  });

  it("renders badge display mode", () => {
    render(
      <CrudList>
        <CrudList.Table data={testData}>
          <CrudList.Column<TestItem>
            field="status"
            header="Status"
            display="badge"
            variants={{ active: "default", inactive: "secondary" }}
          />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getAllByText("active").length).toBe(2);
    expect(screen.getByText("inactive")).toBeTruthy();
  });

  it("renders boolean display mode", () => {
    const boolData = [
      { id: 1, name: "A", enabled: true },
      { id: 2, name: "B", enabled: false },
    ];
    render(
      <CrudList>
        <CrudList.Table data={boolData}>
          <CrudList.Column field="enabled" header="Enabled" display="boolean" />
        </CrudList.Table>
      </CrudList>,
    );
    // BooleanBadge renders true/false values
    expect(screen.getByText("Enabled")).toBeTruthy();
  });

  it("renders custom cell renderer via children", () => {
    render(
      <CrudList>
        <CrudList.Table data={testData}>
          <CrudList.Column<TestItem> field="name" header="Name">
            {({ value }) => <strong>Custom: {String(value)}</strong>}
          </CrudList.Column>
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Custom: Alice")).toBeTruthy();
    expect(screen.getByText("Custom: Bob")).toBeTruthy();
  });

  it("highlights active row", () => {
    const { container } = render(
      <CrudList>
        <CrudList.Table
          data={testData}
          rowId={(row: TestItem) => String(row.id)}
          activeRowId="2"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const activeRow = container.querySelector("[data-testid='list-row-2']");
    expect(drawnClasses(activeRow!)).toContain("bg-muted/50");
  });
});

// ── List.Table keeps its DOM across renders (regression: cells remounted on every render) ──

describe("CrudList.Table keeps its cells in place across renders", () => {
  interface Row {
    id: number;
    name: string;
  }

  const rows: Row[] = [
    { id: 1, name: "Alice" },
    { id: 2, name: "Bob" },
  ];

  // Every prop that a page usually rebuilds on each render is rebuilt here too: the column's
  // render prop, the sort object, the actions array and the rowId function.
  function draw(data: Row[]) {
    return (
      <CrudList>
        <CrudList.Table
          data={data}
          rowId={(row) => String(row.id)}
          sort={{ field: "name", direction: "asc" }}
          onSortChange={() => {}}
          actions={[{ type: "edit", onClick: () => {}, label: "Modify" }]}
          actionVariant="outline"
        >
          <CrudList.Column<Row> field="name" header="Name" sortable>
            {({ row }) => <span data-testid={`name-${row.id}`}>{row.name}</span>}
          </CrudList.Column>
        </CrudList.Table>
      </CrudList>
    );
  }

  it("a re-render with fresh column, sort and action identities keeps every cell, header and action node", () => {
    const { rerender } = render(draw(rows));
    const cell = screen.getByTestId("name-1");
    const header = screen.getByText("Name").closest("button");
    const action = screen.getAllByText("Modify")[0];

    rerender(draw(rows));

    expect(screen.getByTestId("name-1")).toBe(cell);
    expect(screen.getByText("Name").closest("button")).toBe(header);
    expect(screen.getAllByText("Modify")[0]).toBe(action);
  });

  it("a row prepended on top leaves the other rows' cells where they were", () => {
    const { rerender } = render(draw(rows));
    const alice = screen.getByTestId("name-1");
    const bob = screen.getByTestId("name-2");

    rerender(draw([{ id: 3, name: "Carol" }, ...rows]));

    expect(screen.getByTestId("name-1")).toBe(alice);
    expect(screen.getByTestId("name-2")).toBe(bob);
  });
});

// ── List.Pagination ──

describe("CrudList.Pagination", () => {
  it("draws an unknown total as unknown rather than as an empty list, and offers no next page", () => {
    render(<CrudList.Pagination page={1} pageSize={20} total={undefined} totalPages={3} onPageChange={vi.fn()} />);
    expect(screen.queryByText("0-0 / 0")).toBeNull();
    const range = screen.getByText("list.rangeUnknown");
    expect(range.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByLabelText("list.nextPage")).toHaveProperty("disabled", true);
  });

  it("counts the rows of a list that fits on one page instead of drawing a range, and keeps the page buttons", () => {
    render(<CrudList.Pagination page={1} pageSize={20} total={0} totalPages={1} onPageChange={vi.fn()} />);
    expect(screen.queryByText("0-0 / 0")).toBeNull();
    expect(screen.getByText("0 selected").getAttribute("aria-busy")).toBeNull();
    expect(screen.getByLabelText("list.previousPage")).toBeDefined();
    expect(screen.getByLabelText("list.nextPage")).toBeDefined();
  });

  it("renders page numbers", () => {
    render(
      <CrudList.Pagination
        page={1}
        pageSize={10}
        total={50}
        totalPages={5}
        onPageChange={vi.fn()}
      />,
    );
    const pageButtons = screen.getAllByLabelText("list.pageNumber");
    expect(pageButtons[0].textContent).toBe("1");
    expect(pageButtons[pageButtons.length - 1].textContent).toBe("5");
  });

  it("calls onPageChange when page button is clicked", () => {
    const onPageChange = vi.fn();
    render(
      <CrudList.Pagination
        page={1}
        pageSize={10}
        total={50}
        totalPages={5}
        onPageChange={onPageChange}
      />,
    );
    fireEvent.click(screen.getAllByLabelText("list.pageNumber").find((b) => b.textContent === "3")!);
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it("disables previous button on first page", () => {
    render(
      <CrudList.Pagination
        page={1}
        pageSize={10}
        total={50}
        totalPages={5}
        onPageChange={vi.fn()}
      />,
    );
    const prevBtn = screen.getByLabelText("list.previousPage");
    expect(prevBtn).toHaveProperty("disabled", true);
  });

  it("disables next button on last page", () => {
    render(
      <CrudList.Pagination
        page={5}
        pageSize={10}
        total={50}
        totalPages={5}
        onPageChange={vi.fn()}
      />,
    );
    const nextBtn = screen.getByLabelText("list.nextPage");
    expect(nextBtn).toHaveProperty("disabled", true);
  });

  it("calls onPageChange with page-1 when prev is clicked", () => {
    const onPageChange = vi.fn();
    render(
      <CrudList.Pagination
        page={3}
        pageSize={10}
        total={50}
        totalPages={5}
        onPageChange={onPageChange}
      />,
    );
    fireEvent.click(screen.getByLabelText("list.previousPage"));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("calls onPageChange with page+1 when next is clicked", () => {
    const onPageChange = vi.fn();
    render(
      <CrudList.Pagination
        page={3}
        pageSize={10}
        total={50}
        totalPages={5}
        onPageChange={onPageChange}
      />,
    );
    fireEvent.click(screen.getByLabelText("list.nextPage"));
    expect(onPageChange).toHaveBeenCalledWith(4);
  });

  it("shows ellipsis for large page counts", () => {
    const { container } = render(
      <CrudList.Pagination
        page={5}
        pageSize={10}
        total={200}
        totalPages={20}
        onPageChange={vi.fn()}
      />,
    );
    // Should render at least one hellip
    const ellipses = container.querySelectorAll("span");
    const hasEllipsis = Array.from(ellipses).some((el) => el.textContent?.includes("\u2026"));
    expect(hasEllipsis).toBe(true);
  });

  it("highlights current page", () => {
    render(
      <CrudList.Pagination
        page={3}
        pageSize={10}
        total={50}
        totalPages={5}
        onPageChange={vi.fn()}
      />,
    );
    const currentBtn = screen.getAllByLabelText("list.pageNumber").find((b) => b.textContent === "3")!;
    expect(currentBtn.getAttribute("aria-current")).toBe("page");
  });
});

// ── List.BulkActions ──

describe("CrudList.BulkActions", () => {
  it("renders nothing when selectedCount is 0", () => {
    const { container } = render(
      <CrudList.BulkActions selectedCount={0}>
        <button>Delete</button>
      </CrudList.BulkActions>,
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders selected count label", () => {
    render(
      <CrudList.BulkActions selectedCount={3}>
        <button>Delete</button>
      </CrudList.BulkActions>,
    );
    expect(screen.getByText("3 selected")).toBeTruthy();
  });

  it("renders clear button when onClear is provided", () => {
    const onClear = vi.fn();
    render(
      <CrudList.BulkActions selectedCount={2} onClear={onClear}>
        <button>Delete</button>
      </CrudList.BulkActions>,
    );
    fireEvent.click(screen.getByText("common.clear"));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("uses custom selectedLabel", () => {
    render(
      <CrudList.BulkActions
        selectedCount={5}
        selectedLabel={(count) => `${count} items chosen`}
      >
        <button>Delete</button>
      </CrudList.BulkActions>,
    );
    expect(screen.getByText("5 items chosen")).toBeTruthy();
  });

  it("uses custom clearLabel", () => {
    render(
      <CrudList.BulkActions selectedCount={2} onClear={vi.fn()} clearLabel="Deselect">
        <button>Delete</button>
      </CrudList.BulkActions>,
    );
    expect(screen.getByText("Deselect")).toBeTruthy();
  });
});

// ── List.BulkAction ──

describe("CrudList.BulkAction", () => {
  it("renders label and calls onClick", () => {
    const onClick = vi.fn();
    render(<CrudList.BulkAction label="Delete All" onClick={onClick} />);
    fireEvent.click(screen.getByText("Delete All"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("applies custom className", () => {
    const { container } = render(
      <CrudList.BulkAction label="Action" onClick={vi.fn()} className="my-action" />,
    );
    expect(container.firstElementChild?.className).toContain("my-action");
  });
});

// ── List.Empty ──

describe("CrudList.Empty", () => {
  it("renders default no-data message", () => {
    render(<CrudList.Empty />);
    expect(screen.getByText("list.noData")).toBeTruthy();
  });

  it("renders with specific reason", () => {
    render(<CrudList.Empty reason="no-search" />);
    expect(screen.getByText("list.noSearch")).toBeTruthy();
  });

  it("renders with custom messages", () => {
    render(
      <CrudList.Empty reason="no-data" messages={{ "no-data": "Custom empty" }} />,
    );
    expect(screen.getByText("Custom empty")).toBeTruthy();
  });

  it("renders children as string", () => {
    render(<CrudList.Empty>Nothing found</CrudList.Empty>);
    expect(screen.getByText("Nothing found")).toBeTruthy();
  });

  it("renders children as render function", () => {
    render(
      <CrudList.Empty reason="no-filter">
        {({ reason }) => <span>Reason: {reason}</span>}
      </CrudList.Empty>,
    );
    expect(screen.getByText("Reason: no-filter")).toBeTruthy();
  });
});
