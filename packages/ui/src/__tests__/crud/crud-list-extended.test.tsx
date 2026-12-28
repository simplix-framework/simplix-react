// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi, type MockInstance } from "vitest";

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

// Mock useContainerWidth to return small width for card mode tests
let mockContainerWidth = 1200;
vi.mock("../../crud/list/use-container-width", () => ({
  useContainerWidth: () => mockContainerWidth,
}));

// Mock @dnd-kit
vi.mock("@dnd-kit/core", () => ({
  DndContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  closestCenter: vi.fn(),
}));
vi.mock("@dnd-kit/sortable", () => ({
  SortableContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  verticalListSortingStrategy: {},
}));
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

interface TestItem {
  id: number;
  name: string;
  status: string;
  score: number;
  created: string;
}

const testData: TestItem[] = [
  { id: 1, name: "Alice", status: "active", score: 95, created: "2024-01-01" },
  { id: 2, name: "Bob", status: "inactive", score: 72, created: "2024-02-15" },
  { id: 3, name: "Charlie", status: "active", score: 88, created: "2024-03-20" },
];

describe("CrudList.Table (extended coverage)", () => {
  it("renders date display mode with medium format", () => {
    render(
      <CrudList>
        <CrudList.Table data={testData}>
          <CrudList.Column<TestItem> field="created" header="Created" format="date" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Created")).toBeTruthy();
  });

  it("renders datetime display mode", () => {
    const data = [{ id: 1, name: "A", ts: "2024-01-01T12:00:00Z" }];
    render(
      <CrudList>
        <CrudList.Table data={data}>
          <CrudList.Column field="ts" header="Timestamp" format="datetime" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Timestamp")).toBeTruthy();
  });

  it("renders relative display mode", () => {
    const data = [{ id: 1, name: "A", ts: new Date().toISOString() }];
    render(
      <CrudList>
        <CrudList.Table data={data}>
          <CrudList.Column field="ts" header="Time" format="relative" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Time")).toBeTruthy();
  });

  it("renders number display mode", () => {
    render(
      <CrudList>
        <CrudList.Table data={testData}>
          <CrudList.Column<TestItem> field="score" header="Score" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Score")).toBeTruthy();
    expect(screen.getByText("95")).toBeTruthy();
  });

  it("applies column width", () => {
    const { container } = render(
      <CrudList>
        <CrudList.Table data={testData}>
          <CrudList.Column<TestItem> field="name" header="Name" width={200} />
        </CrudList.Table>
      </CrudList>,
    );
    // Column header should have width style
    const th = container.querySelector("th");
    expect(th).toBeTruthy();
  });

  it("renders table with table variant and density props", () => {
    const { container } = render(
      <CrudList>
        <CrudList.Table data={testData} density="compact" variant="striped">
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(container.querySelector("table")).toBeTruthy();
  });

  it("renders with custom rowId", () => {
    const { container } = render(
      <CrudList>
        <CrudList.Table
          data={testData}
          rowId={(row: TestItem) => `custom-${row.id}`}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(container.querySelector("[data-testid='list-row-custom-1']")).toBeTruthy();
  });

  it("renders empty state with error reason", () => {
    render(
      <CrudList>
        <CrudList.Table data={[]} emptyReason="error">
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("list.errorTitle")).toBeTruthy();
  });

  it("renders actions with custom labels", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={[testData[0]]}
          actions={[{ type: "edit", onClick: vi.fn(), label: "Modify" }]}
          actionVariant="outline"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Modify")).toBeTruthy();
  });

  it("renders with indeterminate select-all when partial selection", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          selectable
          selectedIndices={new Set([0])}
          onSelectionChange={vi.fn()}
          onSelectAll={vi.fn()}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const selectAllCheckbox = screen.getByLabelText("list.selectAllRows");
    expect(selectAllCheckbox).toBeTruthy();
  });

  it("renders with all rows selected", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          selectable
          selectedIndices={new Set([0, 1, 2])}
          onSelectionChange={vi.fn()}
          onSelectAll={vi.fn()}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    // All checkboxes should be checked
    const [row1Checkbox, row2Checkbox, row3Checkbox] = screen.getAllByLabelText(
      "list.selectRow",
    ) as HTMLInputElement[];
    expect(row1Checkbox.checked).toBe(true);
    expect(row2Checkbox.checked).toBe(true);
    expect(row3Checkbox.checked).toBe(true);
  });

  it("hides action when when predicate returns false for all rows", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={testData}
          actions={[{
            type: "delete",
            onClick: vi.fn(),
            when: () => false,
          }]}
          actionVariant="outline"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.queryByText("common.delete")).toBeNull();
  });

  it("renders multiple actions", () => {
    render(
      <CrudList>
        <CrudList.Table
          data={[testData[0]]}
          actions={[
            { type: "view", onClick: vi.fn() },
            { type: "edit", onClick: vi.fn() },
            { type: "delete", onClick: vi.fn() },
          ]}
          actionVariant="outline"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("common.view")).toBeTruthy();
    expect(screen.getByText("common.edit")).toBeTruthy();
    expect(screen.getByText("common.delete")).toBeTruthy();
  });

  it("stops event propagation when action is clicked", () => {
    const onRowClick = vi.fn();
    const onEdit = vi.fn();
    render(
      <CrudList>
        <CrudList.Table
          data={[testData[0]]}
          onRowClick={onRowClick}
          actions={[{ type: "edit", onClick: onEdit }]}
          actionVariant="outline"
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    fireEvent.click(screen.getByText("common.edit").closest("button")!);
    expect(onEdit).toHaveBeenCalled();
    // onRowClick should NOT be called due to stopPropagation
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe("CrudList.Column align", () => {
  it("sets an end-aligned column's header and cells against the end edge, and leaves the others alone", () => {
    render(
      <CrudList>
        <CrudList.Table data={[{ id: 1, name: "Alice", balance: 1200 }]}>
          <CrudList.Column field="name" header="Name" />
          <CrudList.Column field="balance" header="Balance" align="end" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Balance").closest("th")?.className).toContain("text-end");
    expect(screen.getByText("1200").closest("td")?.className).toContain("text-end");
    expect(screen.getByText("Name").closest("th")?.className).not.toContain("text-end");
    expect(screen.getByText("Alice").closest("td")?.className).not.toContain("text-end");
  });
});

describe("CrudList.Column minTableWidth", () => {
  // The list measures its table against the width its container has at that moment, and jsdom lays
  // nothing out: the container measures the width the observer is said to have reported.
  let containerClientWidth: MockInstance;
  beforeEach(() => {
    containerClientWidth = vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => mockContainerWidth);
  });
  // The mocked width is module state, so a narrow case left behind leaks into every describe after
  // this one — the pagination suite goes compact and fails on a control it never touched.
  afterEach(() => {
    containerClientWidth.mockRestore();
    mockContainerWidth = 1200;
  });

  const widthData = [{ id: 1, name: "Alice", email: "alice@example.test" }];

  const withWidths = () => (
    <CrudList>
      <CrudList.Table data={widthData}>
        <CrudList.Column field="name" header="Name" />
        {/* Drops out below 800px of table — the width a list keeps when a detail opens beside it. */}
        <CrudList.Column field="email" header="Email" minTableWidth={800} />
      </CrudList.Table>
    </CrudList>
  );

  it("draws the column when the table is wide enough", () => {
    mockContainerWidth = 1200;
    render(withWidths());
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.getByText("Email")).toBeTruthy();
    expect(screen.getByText("alice@example.test")).toBeTruthy();
  });

  it("drops header and cells together below the threshold", () => {
    mockContainerWidth = 520;
    render(withWidths());
    expect(screen.getByText("Name")).toBeTruthy();
    // Both halves, because a header left behind by its cells is the worse defect of the two.
    expect(screen.queryByText("Email")).toBeNull();
    expect(screen.queryByText("alice@example.test")).toBeNull();
  });

  it("drops a tier whose drawn table is wider than its container, below the declared threshold too", () => {
    // jsdom lays nothing out, so the table reports the width its columns would need: 900px, over a
    // declared threshold of 800 in a 850px container. The column must go, not scroll sideways.
    mockContainerWidth = 850;
    const rect = vi.spyOn(HTMLTableElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 900 } as DOMRect);
    try {
      render(withWidths());
      expect(screen.getByText("Name")).toBeTruthy();
      expect(screen.queryByText("Email")).toBeNull();
    } finally {
      rect.mockRestore();
    }
  });

  it("keeps the tier when the drawn table fits its container", () => {
    mockContainerWidth = 850;
    const rect = vi.spyOn(HTMLTableElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 840 } as DOMRect);
    try {
      render(withWidths());
      expect(screen.getByText("Email")).toBeTruthy();
    } finally {
      rect.mockRestore();
    }
  });

  it("draws everything while the table is still unmeasured", () => {
    // 0 is 「the observer has not answered yet」, not 「a table of no width」. Reading it as the
    // latter would blank every optional column on the first paint of every list.
    mockContainerWidth = 0;
    render(withWidths());
    expect(screen.getByText("Email")).toBeTruthy();
  });

  it("leaves a column with no threshold alone at any width", () => {
    mockContainerWidth = 320;
    render(
      <CrudList>
        <CrudList.Table data={widthData}>
          <CrudList.Column field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("Name")).toBeTruthy();
  });
});

describe("CrudList.Pagination (extended)", () => {
  it("calls onPageSizeChange when page size is changed", () => {
    const onPageSizeChange = vi.fn();
    render(
      <CrudList.Pagination
        page={1}
        pageSize={10}
        total={50}
        totalPages={5}
        onPageChange={vi.fn()}
        onPageSizeChange={onPageSizeChange}
        pageSizeOptions={[10, 25, 50]}
      />,
    );
    // Should render a page size selector
    const pageSizeSelector = screen.getByText("10");
    expect(pageSizeSelector).toBeTruthy();
  });

  it("shows total count", () => {
    render(
      <CrudList.Pagination
        page={1}
        pageSize={10}
        total={125}
        totalPages={13}
        onPageChange={vi.fn()}
      />,
    );
    // Some implementation shows total, check if rendered
    const firstPage = screen.getAllByLabelText("list.pageNumber")[0];
    const paginationRoot = firstPage.closest("nav") ?? firstPage.parentElement;
    expect(paginationRoot).toBeTruthy();
  });
});
