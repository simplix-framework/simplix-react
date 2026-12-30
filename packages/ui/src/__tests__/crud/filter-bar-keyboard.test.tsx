// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

import type { CrudListFilters } from "../../crud/list/use-crud-list";
import { FilterBar, type FilterDef } from "../../crud/filters/filter-bar";
import { SearchOperator } from "../../crud/filters/filter-types";

const FILTERS: FilterDef[] = [
  { type: "text", field: "code", label: "Code", operators: [SearchOperator.CONTAINS, SearchOperator.EQUALS], defaultOperator: SearchOperator.CONTAINS },
  { type: "toggle", field: "active", label: "Active" },
  { type: "toggle", field: "escorted", label: "Escort required" },
  { type: "number", field: "days", label: "Days", operators: [SearchOperator.EQUALS], defaultOperator: SearchOperator.EQUALS },
  { type: "dateRange", field: "createdAt", label: "Created" },
];

const setValue = vi.fn();

function state(): CrudListFilters {
  return {
    search: "",
    values: {},
    committedValues: {},
    isPending: false,
    setSearch: vi.fn(),
    setValue,
    setValues: vi.fn(),
    apply: vi.fn(),
    clear: vi.fn(),
  } as unknown as CrudListFilters;
}

const open = () => {
  render(<FilterBar filters={FILTERS} state={state()} />);
  const trigger = screen.getByRole("button", { name: "filter.label" });
  trigger.focus();
  fireEvent.click(trigger);
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  setValue.mockReset();
});

describe("the filter form from the keyboard", () => {
  it("names every switch, box and range by its filter", () => {
    open();
    fireEvent.click(screen.getByRole("switch", { name: "Escort required" }));
    expect(setValue).toHaveBeenCalledWith(expect.stringContaining("escorted"), true);
    expect(screen.getByRole("switch", { name: "Active" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Code" })).toBeTruthy();
    expect(screen.getByRole("spinbutton", { name: "Days" })).toBeTruthy();
    for (const name of ["Code", "Days", "Created"]) expect(screen.getByRole("group", { name })).toBeTruthy();
  });

  it("turns a switch on by its label", () => {
    open();
    fireEvent.click(screen.getByText("Active"));
    expect(setValue).toHaveBeenCalledWith(expect.stringContaining("active"), true);
  });

  describe("in a window too low for one column", () => {
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(900);
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(300);
    });

    it("keeps the focus on the first control while the form widens to two columns", async () => {
      open();
      await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toBe("filter.selectOperatorOf"));
      const held = document.activeElement;
      await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
      expect(document.querySelectorAll('[data-slot="crud-filter-bar-column"]').length).toBe(2);
      expect(document.activeElement).toBe(held);
    });
  });
});
