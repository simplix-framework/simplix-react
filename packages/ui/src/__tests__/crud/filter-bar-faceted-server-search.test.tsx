// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";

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
}));

vi.mock("../../crud/shared/column-context", () => ({
  useCrudListColumns: () => null,
}));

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

import type { CrudListFilters } from "../../crud/list/use-crud-list";
import { FilterBar, type FacetedFilterDef } from "../../crud/filters/filter-bar";

function createMockState(
  values: Record<string, unknown> = {},
  committedValues?: Record<string, unknown>,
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
    isPending: false,
  };
}

function openPopover() {
  fireEvent.click(screen.getByRole("button", { name: "filter.label" }));
}

function openDropdown(label = "Customer") {
  // The dropdown trigger carries the filter label as its accessible name; its text
  // is the placeholder while nothing is selected and the joined labels once it is.
  fireEvent.click(screen.getByRole("button", { name: label }));
}

describe("FilterBar faceted filter — server search", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function serverFacet(overrides: Partial<FacetedFilterDef> = {}): FacetedFilterDef {
    return {
      type: "faceted",
      field: "customerId",
      label: "Customer",
      display: "dropdown",
      options: [{ value: "c1", label: "Acme" }],
      onSearch: vi.fn(),
      ...overrides,
    };
  }

  it("debounces the typed query before handing it to onSearch", () => {
    const onSearch = vi.fn();
    const def = serverFacet({ onSearch });
    render(<FilterBar filters={[def]} state={createMockState()} />);
    openPopover();
    openDropdown();

    // The mount effect fires once with the empty query.
    act(() => {
      vi.advanceTimersByTime(300);
    });
    onSearch.mockClear();

    const input = screen.getByPlaceholderText("Customer");
    fireEvent.change(input, { target: { value: "a" } });
    fireEvent.change(input, { target: { value: "ac" } });
    fireEvent.change(input, { target: { value: "acm" } });

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(onSearch).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith("acm");
  });

  it("honours a custom searchDebounceMs", () => {
    const onSearch = vi.fn();
    render(
      <FilterBar
        filters={[serverFacet({ onSearch, searchDebounceMs: 50 })]}
        state={createMockState()}
      />,
    );
    openPopover();
    openDropdown();
    act(() => {
      vi.advanceTimersByTime(50);
    });
    onSearch.mockClear();

    fireEvent.change(screen.getByPlaceholderText("Customer"), { target: { value: "x" } });
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(onSearch).toHaveBeenCalledWith("x");
  });

  it("renders the server's page as-is instead of filtering it locally", () => {
    // "Globex" does not contain the typed text; a locally filtered list would drop it.
    render(
      <FilterBar
        filters={[
          serverFacet({
            options: [
              { value: "c1", label: "Acme" },
              { value: "c2", label: "Globex" },
            ],
          }),
        ]}
        state={createMockState()}
      />,
    );
    openPopover();
    openDropdown();
    fireEvent.change(screen.getByPlaceholderText("Customer"), { target: { value: "zzz" } });

    expect(screen.getByText("Acme")).toBeTruthy();
    expect(screen.getByText("Globex")).toBeTruthy();
  });

  it("picks no row of an earlier search on Enter, and the first row of the answer after it", () => {
    const setValue = vi.fn();
    const state = { ...createMockState({ "customerId.in": ["c1"] }), setValue } as CrudListFilters;
    const acme = { value: "c1", label: "Acme" };
    const bar = (overrides: Partial<FacetedFilterDef>) => <FilterBar filters={[{ ...def, selectedOptions: [acme], ...overrides }]} state={state} />;
    const def = serverFacet({ options: [acme] });
    const { rerender } = render(bar({}));
    openPopover();
    openDropdown();
    act(() => void vi.advanceTimersByTime(300));
    const input = screen.getByPlaceholderText("Customer");
    const enter = () => fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.change(input, { target: { value: "ini" } });
    enter();
    act(() => void vi.advanceTimersByTime(300));
    rerender(bar({ loading: true }));
    enter();
    expect(setValue).not.toHaveBeenCalled();
    rerender(bar({ options: [{ value: "c9", label: "Initech" }], loading: false }));
    // What is picked stands after the answer: at its head, Enter took it off.
    expect(screen.getAllByRole("option").map((row) => row.textContent)).toEqual(["Initech", "Acme"]);
    enter();
    expect(setValue).toHaveBeenCalledWith("customerId.in", ["c1", "c9"]);
  });

  it("puts the reader in the search box as it opens, so what they type straight away narrows the list", () => {
    render(<FilterBar filters={[serverFacet()]} state={createMockState()} />);
    openPopover();
    openDropdown();
    act(() => void vi.advanceTimersByTime(0));
    expect(document.activeElement).toBe(screen.getByPlaceholderText("Customer"));
  });

  describe("Enter pressed ahead of the answer", () => {
    const searched = (rows: FacetedFilterDef["options"], before?: (input: HTMLElement) => void) => {
      const setValue = vi.fn();
      const state = { ...createMockState({ "customerId.in": ["c1"] }), setValue } as CrudListFilters;
      const def = serverFacet({ options: [{ value: "c2", label: "Globex" }] });
      const { rerender } = render(<FilterBar filters={[def]} state={state} />);
      openPopover();
      openDropdown();
      act(() => void vi.advanceTimersByTime(300));
      const input = screen.getByPlaceholderText("Customer");
      fireEvent.change(input, { target: { value: "ini" } });
      fireEvent.keyDown(input, { key: "Enter" });
      before?.(input);
      // The search is sent, and the rows on screen are still those of the search before it.
      act(() => void vi.advanceTimersByTime(300));
      expect(setValue).not.toHaveBeenCalled();
      rerender(<FilterBar filters={[{ ...def, loading: true }]} state={state} />);
      rerender(<FilterBar filters={[{ ...def, options: rows, loading: false }]} state={state} />);
      return setValue;
    };

    it("takes the one row of the answer", () => {
      expect(searched([{ value: "c9", label: "Initech" }])).toHaveBeenCalledWith("customerId.in", ["c1", "c9"]);
    });

    it("leaves several rows to the reader, and never takes a picked one off", () => {
      expect(searched([{ value: "c9", label: "Initech" }, { value: "c8", label: "Inigo" }])).not.toHaveBeenCalled();
      cleanup();
      expect(searched([{ value: "c1", label: "Acme" }])).not.toHaveBeenCalled();
    });

    it("is forgotten once the reader types on", () => {
      expect(searched([{ value: "c9", label: "Initech" }], (input) => void fireEvent.keyDown(input, { key: "t" }))).not.toHaveBeenCalled();
    });
  });

  it("shows a pending row while the search is in flight", () => {
    render(
      <FilterBar filters={[serverFacet({ loading: true })]} state={createMockState()} />,
    );
    openPopover();
    openDropdown();
    expect(screen.getByText("common.loading")).toBeTruthy();
  });

  it("shows the empty-result message when the search comes back with nothing", () => {
    render(
      <FilterBar
        filters={[serverFacet({ options: [], loading: false })]}
        state={createMockState()}
      />,
    );
    openPopover();
    openDropdown();
    expect(screen.getByText("filter.noResultsFound")).toBeTruthy();
  });

  it("keeps a selected value's label when it is absent from the current page", () => {
    const def = serverFacet({
      // The current page no longer holds the selected customer.
      options: [{ value: "c9", label: "Initech" }],
      selectedOptions: [{ value: "c1", label: "Acme" }],
    });
    render(
      <FilterBar filters={[def]} state={createMockState({ "customerId.in": ["c1"] })} />,
    );
    openPopover();

    // The trigger keeps the name.
    expect(screen.getAllByText("Acme").length).toBeGreaterThanOrEqual(1);

    openDropdown();
    // …and the selected row is pinned into the list so it can be unselected.
    expect(screen.getAllByText("Acme").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Initech")).toBeTruthy();
  });

  it("names the active-filter badge from selectedOptions", () => {
    const def = serverFacet({
      options: [{ value: "c9", label: "Initech" }],
      selectedOptions: [{ value: "c1", label: "Acme" }],
    });
    render(
      <FilterBar
        filters={[def]}
        state={createMockState({ "customerId.in": ["c1"] })}
        maxBadges={3}
      />,
    );
    // Without the fallback the badge would print the raw id.
    expect(screen.queryByText("c1")).toBeNull();
    expect(screen.getAllByText("Acme").length).toBeGreaterThanOrEqual(1);
  });

  it("writes the picked value to the filter state", () => {
    const state = createMockState();
    render(<FilterBar filters={[serverFacet()]} state={state} />);
    openPopover();
    openDropdown();
    fireEvent.click(screen.getByText("Acme"));
    expect(state.setValue).toHaveBeenCalledWith("customerId.in", ["c1"]);
  });

  it("leaves an eager faceted filter untouched — no onSearch, local filtering kept", () => {
    const eager: FacetedFilterDef = {
      type: "faceted",
      field: "status",
      label: "Status",
      display: "dropdown",
      options: [
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
      ],
    };
    render(<FilterBar filters={[eager]} state={createMockState()} />);
    openPopover();
    openDropdown("Status");
    fireEvent.change(screen.getByPlaceholderText("Status"), { target: { value: "inact" } });

    expect(screen.getByText("Inactive")).toBeTruthy();
    expect(screen.queryByText("Active")).toBeNull();
  });

  it("renders the inline list variant for a server-searched facet with no options yet", () => {
    render(
      <FilterBar
        filters={[serverFacet({ display: undefined, options: [] })]}
        state={createMockState()}
      />,
    );
    openPopover();
    // The eager "nothing to pick" notice must not replace the search input.
    expect(screen.queryByText("filter.noOptions")).toBeNull();
    expect(screen.getByPlaceholderText("Customer")).toBeTruthy();
  });

  it("says that this account cannot read the list where the control stood, and offers no search", () => {
    render(<FilterBar filters={[serverFacet({ options: [], unread: "denied" })]} state={createMockState()} />);
    openPopover();
    expect(screen.getByText("field.optionsDenied")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Customer" })).toBeNull();
    expect(screen.queryByText("filter.noResultsFound")).toBeNull();
  });

  it("says that the list could not be read, never that nothing was found, and asks again", () => {
    const onRetry = vi.fn();
    render(<FilterBar filters={[serverFacet({ options: [], unread: "failed", onRetry })]} state={createMockState()} />);
    openPopover();
    openDropdown();
    expect(screen.getByRole("alert").textContent).toContain("field.optionsFailed");
    expect(screen.queryByText("filter.noResultsFound")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
