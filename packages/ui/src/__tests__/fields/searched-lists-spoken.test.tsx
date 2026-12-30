// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

import en from "../../locales/en.json";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "../../base/inputs/command";
import { SEARCHED_LIST_PAUSE_MS } from "../../base/inputs/searched-list-status";
import { SearchPopover } from "../../base/inputs/search-popover";
import { AdvancedSelectFilter } from "../../crud/filters/advanced-select-filter";
import { FacetedFilter } from "../../crud/filters/faceted-filter";
import { SearchOperator } from "../../crud/filters/filter-types";
import { CountryField } from "../../fields/form/country-field";
import { CurrencyField } from "../../fields/form/currency-field";
import { MultiSelectField } from "../../fields/form/multi-select-field";
import { PhoneField } from "../../fields/form/phone-field";
import { TimezoneField } from "../../fields/form/timezone-field";
import { TreeMultiSelectField } from "../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../fields/form/tree-select-field";

/**
 * The lists that open a panel of their own with a search box in it, beside `ComboboxField`
 * (`combobox-field-spoken.test.tsx`): the panel lies outside the field, so it carries the name.
 */
const adapter = new I18nextAdapter({
  defaultLocale: "en",
  fallbackLocale: "en",
  locales: [{ code: "en", name: "English", englishName: "English" }],
  resources: { en: { "simplix/ui": en } },
});
beforeAll(() => adapter.initialize());

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const draw = (node: ReactNode) => render(<I18nProvider adapter={adapter}>{node}</I18nProvider>);
const pause = () => act(() => void vi.advanceTimersByTime(SEARCHED_LIST_PAUSE_MS));
const panel = () => screen.getByRole("dialog");
const spoken = () => within(panel()).getByRole("status").textContent;

const TAGS = [
  { label: "Red", value: "red" },
  { label: "Green", value: "green" },
  { label: "Grey", value: "grey" },
];
const TREE = [{ id: "root", name: "Seoul", children: [{ id: "a", name: "Gangnam" }, { id: "b", name: "Gangdong" }] }, { id: "c", name: "Busan" }];
const nothing = () => {};

describe("the panel of a searched list", () => {
  it.each([
    ["CountryField", () => <CountryField label="Country" value="" onChange={nothing} />, "Country", "Search Country"],
    ["CurrencyField", () => <CurrencyField label="Currency" value="" onChange={nothing} />, "Currency", "Search Currency"],
    ["TimezoneField", () => <TimezoneField label="Time zone" value="" onChange={nothing} />, "Time zone", "Search Time zone"],
    ["FacetedFilter", () => <FacetedFilter label="Tags" value={[]} onChange={nothing} options={TAGS} multiSelect />, "Tags", "Search Tags"],
    ["SearchPopover", () => <SearchPopover triggerText="Assign a tag" items={TAGS} getLabel={(tag) => tag.label} getKey={(tag) => tag.value} onSelect={nothing} />, "Assign a tag", "Search..."],
  ])("carries the field's name: %s", (_name, field, name, search) => {
    const { container } = draw(field());
    fireEvent.click(container.querySelector("button, [role='combobox']")!);
    expect(panel().getAttribute("aria-label")).toBe(name);
    expect(within(panel()).getByRole("listbox", { name })).toBeTruthy();
    expect(panel().querySelector("[cmdk-label]")?.textContent).toBe(search);
  });

  it("is the calling code's in a phone field", () => {
    draw(<PhoneField label="Phone" value="" onChange={nothing} />);
    fireEvent.click(screen.getByRole("button", { name: "Select country for Phone" }));
    expect(panel().getAttribute("aria-label")).toBe(en.field.selectCountry);
    expect(within(panel()).getByRole("listbox", { name: en.field.selectCountry })).toBeTruthy();
  });

  it("names the search of a filter in the reader's language", () => {
    const { container } = draw(<AdvancedSelectFilter label="Tags" operators={[SearchOperator.IN]} operator={SearchOperator.IN} onOperatorChange={nothing} value={[]} onChange={nothing} options={TAGS} />);
    const triggers = container.querySelectorAll("button");
    fireEvent.click(triggers[triggers.length - 1]);
    expect(panel().getAttribute("aria-label")).toBe("Tags");
    expect(within(panel()).getByPlaceholderText("Search Tags")).toBeTruthy();
  });

  it.each([
    ["TreeSelectField", () => <TreeSelectField label="Place" value={null} onChange={nothing} treeData={TREE} getDisplayName={(node: { name: string }) => node.name} />],
    ["TreeMultiSelectField", () => <TreeMultiSelectField label="Place" value={[]} onChange={nothing} treeData={TREE} getDisplayName={(node: { name: string }) => node.name} />],
  ])("carries the field's name and tells the rows a search left: %s", (_name, field) => {
    draw(field());
    fireEvent.click(screen.getByRole("combobox"));
    expect(panel().getAttribute("aria-label")).toBe("Place");
    const search = within(panel()).getByRole("searchbox", { name: "Search Place" });
    pause();
    expect(spoken()).toBe("");
    fireEvent.change(search, { target: { value: "gangn" } });
    expect(spoken()).toBe("");
    pause();
    // The node and the branch it stands in.
    expect(spoken()).toBe("2 in the list");
    fireEvent.change(search, { target: { value: "zz" } });
    pause();
    expect(spoken()).toBe(en.list.noResults);
  });
});

describe("MultiSelectField", () => {
  const box = () => screen.getAllByRole("combobox")[0];
  const active = () => document.getElementById(box().getAttribute("aria-activedescendant") ?? "")?.textContent;

  it("names its panel and tells what a search left", () => {
    draw(<MultiSelectField label="Tags" value={[]} onChange={nothing} options={TAGS} />);
    fireEvent.change(box(), { target: { value: "gre" } });
    expect(panel().getAttribute("aria-label")).toBe("Tags");
    expect(screen.getByRole("listbox", { name: "Tags" })).toBeTruthy();
    expect(spoken()).toBe("");
    pause();
    expect(spoken()).toBe("2 in the list");
    fireEvent.change(box(), { target: { value: "zz" } });
    pause();
    expect(spoken()).toBe(en.field.noResults);
  });

  it("keeps the active row with the keyboard while the list moves under a resting pointer", () => {
    draw(<MultiSelectField label="Tags" value={[]} onChange={nothing} options={TAGS} />);
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    const rows = screen.getAllByRole("option");
    fireEvent.mouseMove(rows[0], { clientX: 10, clientY: 20 });
    fireEvent.mouseMove(rows[1], { clientX: 10, clientY: 50 });
    expect(active()).toBe("Green");
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    fireEvent.mouseEnter(rows[0], { clientX: 10, clientY: 50 });
    fireEvent.mouseMove(rows[0], { clientX: 10, clientY: 50 });
    expect(active()).toBe("Grey");
    fireEvent.mouseMove(rows[0], { clientX: 10, clientY: 49 });
    expect(active()).toBe("Red");
  });
});

describe("Command", () => {
  function palette(busy: boolean, rows: readonly string[]) {
    return (
      <I18nProvider adapter={adapter}>
        <Command shouldFilter={false}>
          <CommandInput placeholder="Find" />
          <CommandList aria-busy={busy || undefined}>
            <CommandEmpty>Nothing here.</CommandEmpty>
            <CommandGroup>
              {busy && <CommandItem disabled value="loading">Loading</CommandItem>}
              {rows.map((row) => <CommandItem key={row} value={row}>{row}</CommandItem>)}
            </CommandGroup>
          </CommandList>
        </Command>
      </I18nProvider>
    );
  }
  const told = () => screen.getByRole("status").textContent;

  it("tells the rows it filters itself, and its own sentence for none", () => {
    draw(
      <Command>
        <CommandInput placeholder="Find" />
        <CommandList>
          <CommandEmpty>Nothing here.</CommandEmpty>
          <CommandItem>Visits</CommandItem>
          <CommandItem>Visitors</CommandItem>
          <CommandItem>Reports</CommandItem>
        </CommandList>
      </Command>,
    );
    pause();
    expect(told()).toBe("");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "visit" } });
    expect(told()).toBe("");
    pause();
    expect(told()).toBe("2 in the list");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "zzz" } });
    pause();
    expect(told()).toBe("Nothing here.");
    expect(screen.getByRole("listbox").contains(screen.getByRole("status"))).toBe(false);
  });

  it("says nothing of rows that do not answer the text yet", () => {
    const { rerender } = render(palette(false, ["Old"]));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "new" } });
    rerender(palette(true, ["Old"]));
    pause();
    pause();
    expect(told()).toBe("");
    rerender(palette(false, ["New one", "New two"]));
    pause();
    expect(told()).toBe("2 in the list");
    rerender(palette(false, []));
    pause();
    expect(told()).toBe("Nothing here.");
  });

  it("does not count a row that only stands in for others", () => {
    draw(
      <Command shouldFilter={false}>
        <CommandInput placeholder="Find" />
        <CommandList>
          <CommandItem value="one">One</CommandItem>
          <CommandItem disabled value="short">Type two letters</CommandItem>
        </CommandList>
      </Command>,
    );
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "o" } });
    pause();
    expect(told()).toBe("1 in the list");
  });
});
