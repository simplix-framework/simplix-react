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
  useGroupedFigure: () => (value: number) => String(value),
}));

// Mock useContainerWidth to return SMALL width for card mode
vi.mock("../../crud/list/use-container-width", () => ({
  useContainerWidth: () => 400,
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
import { ListTotalBadge } from "../../crud/shared/list-total-badge";
import { drawnClasses } from "../helpers/drawn-classes";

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

describe("CrudList.Table (card mode)", () => {
  it("renders card view when container is narrow", () => {
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
          cardContent={({ row }: { row: TestItem }) => <span>{row.status}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    // Card mode should show card content
    expect(screen.getByText("Alice")).toBeTruthy();
    expect(screen.getAllByText("active").length).toBe(2);
  });

  it("renders skeleton cards when loading and empty", () => {
    const { container } = render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={[]}
          isLoading
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    // Should render skeleton cards instead of table skeleton rows
    const skeletons = container.querySelectorAll("[data-slot='crud-card-skeleton']");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("renders empty state in card mode", () => {
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={[]}
          emptyReason="no-data"
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByText("list.noData")).toBeTruthy();
  });

  it("renders select-all in card mode", () => {
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          selectable
          selectedIndices={new Set<number>()}
          onSelectionChange={vi.fn()}
          onSelectAll={vi.fn()}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.getByLabelText("list.selectAll")).toBeTruthy();
  });

  it("calls onSelectAll in card mode", () => {
    const onSelectAll = vi.fn();
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          selectable
          selectedIndices={new Set<number>()}
          onSelectionChange={vi.fn()}
          onSelectAll={onSelectAll}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    fireEvent.click(screen.getByLabelText("list.selectAll"));
    expect(onSelectAll).toHaveBeenCalledTimes(1);
  });

  it("draws the select-all before the total where the header holds one, and no row of its own", () => {
    const onSelectAll = vi.fn();
    const { container } = render(
      <CrudList>
        <div data-testid="header">
          <ListTotalBadge count={2} />
        </div>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          selectable
          selectedIndices={new Set<number>()}
          onSelectionChange={vi.fn()}
          onSelectAll={onSelectAll}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const boxes = screen.getAllByLabelText("list.selectAll");
    expect(boxes).toHaveLength(1);
    const header = screen.getByTestId("header");
    expect(header.contains(boxes[0]!)).toBe(true);
    // The checkbox alone, before the badge: no words of its own.
    expect(header.firstElementChild).toBe(boxes[0]);
    expect(boxes[0]!.closest("label")).toBeNull();
    expect(container.querySelector("[data-part='crud-list-select-all-row']")).toBeNull();
    fireEvent.click(boxes[0]!);
    expect(onSelectAll).toHaveBeenCalledTimes(1);
  });

  it("checks the select-all of the header while every row is selected", () => {
    render(
      <CrudList>
        <ListTotalBadge count={testData.length} />
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          selectable
          selectedIndices={new Set<number>(testData.map((_, index) => index))}
          onSelectionChange={vi.fn()}
          onSelectAll={vi.fn()}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect((screen.getByLabelText("list.selectAll") as HTMLInputElement).checked).toBe(true);
  });

  it("draws no select-all beside the total of a list that selects nothing", () => {
    render(
      <CrudList>
        <ListTotalBadge count={2} />
        <CrudList.Table cardBreakpoint={600} data={testData} cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}>
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    expect(screen.queryByLabelText("list.selectAll")).toBeNull();
  });

  it("renders row selection checkboxes in card mode", () => {
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          selectable
          selectedIndices={new Set([1])}
          onSelectionChange={vi.fn()}
          onSelectAll={vi.fn()}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const row2Checkbox = screen.getAllByLabelText("list.selectRow")[1] as HTMLInputElement;
    expect(row2Checkbox.checked).toBe(true);
  });

  it("calls onSelectionChange in card mode", () => {
    const onSelectionChange = vi.fn();
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          selectable
          selectedIndices={new Set<number>()}
          onSelectionChange={onSelectionChange}
          onSelectAll={vi.fn()}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    fireEvent.click(screen.getAllByLabelText("list.selectRow")[0]);
    expect(onSelectionChange).toHaveBeenCalledWith(0);
  });

  it("calls onRowClick on card click", () => {
    const onRowClick = vi.fn();
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          rowId={(row: TestItem) => String(row.id)}
          onRowClick={onRowClick}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
          cardContent={({ row }: { row: TestItem }) => <span>{row.status}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const card = screen.getByTestId("list-row-1");
    fireEvent.click(card);
    expect(onRowClick).toHaveBeenCalledWith(testData[0]);
  });

  it("highlights active card", () => {
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          rowId={(row: TestItem) => String(row.id)}
          activeRowId="2"
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const activeCard = screen.getByTestId("list-row-2");
    expect(drawnClasses(activeCard)).toContain("bg-muted/50");
  });

  it("renders actions in card mode", () => {
    const onEdit = vi.fn();
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          actions={[{ type: "edit", onClick: onEdit }]}
          actionVariant="icon"
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
  });

  it("tints a selected card as a selected row", () => {
    render(
      <CrudList>
        <CrudList.Table cardBreakpoint={600}
          data={testData}
          rowId={(row: TestItem) => String(row.id)}
          selectable
          selectedIndices={new Set([0])}
          onSelectionChange={vi.fn()}
          onSelectAll={vi.fn()}
          cardTitle={({ row }: { row: TestItem }) => <span>{row.name}</span>}
        >
          <CrudList.Column<TestItem> field="name" header="Name" />
        </CrudList.Table>
      </CrudList>,
    );
    const selectedCard = screen.getByTestId("list-row-1");
    // A selected card is tinted as a selected table row is, not ringed in the accent.
    expect(drawnClasses(selectedCard)).toContain("bg-muted");
    expect(drawnClasses(selectedCard)).not.toContain("ring-2");
  });
});
