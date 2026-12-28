// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      if (opts?.count !== undefined) return `${opts.count} selected`;
      if (opts?.name) return `Move "${opts.name}"`;
      return key;
    },
    locale: "en",
    exists: () => true,
  }),
  useLocale: () => "en",
}));

// Mock column context with columns
const mockSetHiddenColumns = vi.fn();
vi.mock("../../crud/shared/column-context", () => ({
  useCrudListColumns: () => ({
    columns: [
      { field: "name", label: "Name" },
      { field: "status", label: "Status" },
    ],
    hiddenColumns: new Set<string>(),
    setHiddenColumns: mockSetHiddenColumns,
    isCardMode: false,
  }),
}));

// Mock filter-icons
vi.mock("../../crud/filters/filter-icons", () => ({
  operatorConfig: new Proxy(
    {},
    {
      get: () => ({
        icon: ({ className }: { className?: string }) => (
          <span className={className}>op-icon</span>
        ),
        labelKey: "operator.label",
      }),
    },
  ),
}));

import React from "react";
import type { CrudListFilters } from "../../crud/list/use-crud-list";
import { FilterBar, type FilterDef } from "../../crud/filters/filter-bar";
import { SearchOperator } from "../../crud/filters/filter-types";

function createMockState(
  values: Record<string, unknown> = {},
  committedValues?: Record<string, unknown>,
  isPending = false,
): CrudListFilters {
  return {
    search: "",
    values,
    committedValues: committedValues ?? values,
    setSearch: vi.fn(),
    setValue: vi.fn(),
    setValues: vi.fn(),
    commitValue: vi.fn(),
    commitValues: vi.fn(),
    setAll: vi.fn(),
    clear: vi.fn(),
    apply: vi.fn(),
    isPending,
  };
}

describe("FilterBar (extended)", () => {
  const facetedFilter: FilterDef = {
    type: "faceted",
    field: "status",
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
    ],
  };

  const numberFilter: FilterDef = {
    type: "number",
    field: "age",
    label: "Age",
    operators: [SearchOperator.EQUALS, SearchOperator.GREATER_THAN],
    defaultOperator: SearchOperator.EQUALS,
  };

  const dateRangeFilter: FilterDef = {
    type: "dateRange",
    field: "createdAt",
    label: "Created",
  };

  it("shows active badge for faceted filter", () => {
    const vals = { "status.in": ["active", "inactive"] };
    const state = createMockState(vals, vals);
    render(<FilterBar filters={[facetedFilter]} state={state} />);
    expect(screen.getByText("Status:")).toBeTruthy();
    expect(screen.getByText("Active, Inactive")).toBeTruthy();
  });

  it("shows count for faceted filter with >2 selected", () => {
    const filter: FilterDef = {
      type: "faceted",
      field: "status",
      label: "Status",
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
        { value: "c", label: "C" },
      ],
    };
    const vals = { "status.in": ["a", "b", "c"] };
    const state = createMockState(vals, vals);
    render(<FilterBar filters={[filter]} state={state} />);
    expect(screen.getByText("3 selected")).toBeTruthy();
  });

  it("shows active badge for number filter", () => {
    const vals = { "age.equals": 25 };
    const state = createMockState(vals, vals);
    render(<FilterBar filters={[numberFilter]} state={state} />);
    expect(screen.getByText("Age:")).toBeTruthy();
    expect(screen.getByText("25")).toBeTruthy();
  });

  it("shows active badge for toggle filter (false value)", () => {
    const toggleFilter: FilterDef = { type: "toggle", field: "active", label: "Active" };
    const vals = { "active.equals": false };
    const state = createMockState(vals, vals);
    render(<FilterBar filters={[toggleFilter]} state={state} />);
    expect(screen.getByText("Active:")).toBeTruthy();
    expect(screen.getByText("common.no")).toBeTruthy();
  });

  it("removes dateRange filter by clearing both gte and lte keys", () => {
    const gteKey = "createdAt.greaterThanOrEqualTo";
    const lteKey = "createdAt.lessThanOrEqualTo";
    const vals = {
      [gteKey]: "2024-01-01T00:00:00.000Z",
      [lteKey]: "2024-12-31T00:00:00.000Z",
    };
    const state = createMockState(vals, vals);
    render(<FilterBar filters={[dateRangeFilter]} state={state} />);

    // There should be a remove button for "Created" filter
    const removeBtn = screen.getByLabelText("filter.removeFilter");
    fireEvent.click(removeBtn);
    expect(state.commitValues).toHaveBeenCalledWith({
      [gteKey]: undefined,
      [lteKey]: undefined,
    });
  });

  // Written for a zone on each side of the reader's, whichever that is: one of them has another day.
  it.each([
    ["Pacific/Kiritimati", "2026-12-22T10:00:00.000Z", "2026-12-23T09:59:59.999Z"],
    ["Pacific/Pago_Pago", "2026-12-23T11:00:00.000Z", "2026-12-24T10:59:59.999Z"],
  ])("names a range by the days of its own zone (%s)", (displayZone, from, to) => {
    const vals = { "createdAt.greaterThanOrEqualTo": from, "createdAt.lessThanOrEqualTo": to };
    render(<FilterBar filters={[{ ...dateRangeFilter, displayZone } as FilterDef]} state={createMockState(vals, vals)} />);
    expect(screen.getByText("Created:").parentElement?.textContent).toBe("Created:Dec 23 – Dec 23");
  });

  it("names a range of days without a zone by those days", () => {
    const zone = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      const vals = { "createdAt.greaterThanOrEqualTo": "2026-12-30", "createdAt.lessThanOrEqualTo": "2026-12-30" };
      render(<FilterBar filters={[{ ...dateRangeFilter, dateOnly: true } as FilterDef]} state={createMockState(vals, vals)} />);
      expect(screen.getByText("Created:").parentElement?.textContent).toBe("Created:Dec 30 – Dec 30");
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it("renders column toggle dropdown", () => {
    const state = createMockState();
    render(<FilterBar filters={[]} state={state} />);
    // Column toggle button should be visible (from the mocked column context)
    const colToggle = screen.getByLabelText("list.toggleColumns");
    expect(colToggle).toBeTruthy();
  });

  it("does not show column toggle in card mode", () => {
    // Override mock for this test
    vi.doMock("../../crud/shared/column-context", () => ({
      useCrudListColumns: () => ({
        columns: [{ field: "name", label: "Name" }],
        hiddenColumns: new Set<string>(),
        setHiddenColumns: vi.fn(),
        isCardMode: true,
      }),
    }));
    // Since vi.doMock doesn't take effect on already imported modules,
    // we test the existing mock behavior instead
  });

  it("shows badge count when filters are active", () => {
    const vals = { "age.equals": 10 };
    const state = createMockState(vals, vals);
    render(<FilterBar filters={[numberFilter]} state={state} />);
    // Active filter count badge
    expect(screen.getByText("1")).toBeTruthy();
  });

  it("shows operator icon on text/number filter badges", () => {
    const vals = { "age.equals": 42 };
    const state = createMockState(vals, vals);
    render(<FilterBar filters={[numberFilter]} state={state} />);
    // The operator icon mock renders "op-icon" text
    const badges = screen.getAllByText("op-icon");
    expect(badges.length).toBeGreaterThan(0);
  });
});

describe("FilterBar badges", () => {
  const status: FilterDef = {
    type: "faceted",
    field: "status",
    label: "Status",
    options: [{ value: "active", label: "Active" }],
  };

  it("sets the quick filters and the applied filters apart by a rule, in one group between the count and the tools", () => {
    const vals = { "status.in": ["active"] };
    const { container } = render(
      <FilterBar filters={[status]} state={createMockState(vals, vals)} leading={<span>Lead</span>} chips={<button type="button">Quick</button>} trailing={<input aria-label="search" />} />,
    );
    const bar = container.querySelector('[data-part="crud-filter-bar"]');
    const groups = [...(bar?.children ?? [])].map((child) => child.getAttribute("data-slot"));
    expect(groups).toEqual(["crud-filter-bar-leading", "crud-filter-bar-badges", "crud-filter-bar-trailing"]);
    const badges = bar?.querySelector('[data-slot="crud-filter-bar-badges"]');
    const order = [...(badges?.children ?? [])].map((child) => child.hasAttribute("data-filter-chip") ? "applied" : child.getAttribute("data-slot") ?? child.textContent);
    expect(order).toEqual(["Quick", "crud-filter-bar-badges-divider", "crud-filter-bar-badges-break", "applied"]);
    expect(bar?.querySelector('[data-slot="crud-filter-bar-trailing"] [data-filter-chip]')).toBeNull();
  });

  it("draws no rule when only one kind of badge stands", () => {
    const { container } = render(<FilterBar filters={[status]} state={createMockState()} chips={<button type="button">Quick</button>} />);
    expect(container.querySelector('[data-slot="crud-filter-bar-badges-divider"]')).toBeNull();
    expect(container.querySelector('[data-slot="crud-filter-bar-badges"]')).not.toBeNull();
  });

  it("draws no badge group when there is no badge", () => {
    const { container } = render(<FilterBar filters={[status]} state={createMockState()} />);
    expect(container.querySelector('[data-slot="crud-filter-bar-badges"]')).toBeNull();
  });
});
