// @vitest-environment jsdom
import React, { createRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("lucide-react/dynamic", () => ({
  DynamicIcon: (props: { name: string; style?: React.CSSProperties }) =>
    React.createElement("span", {
      "data-testid": "dyn-icon",
      "data-name": props.name,
      style: props.style,
    }),
  dynamicIconImports: {
    circle: () => Promise.resolve({}),
    square: () => Promise.resolve({}),
    triangle: () => Promise.resolve({}),
    "circle-icon": () => Promise.resolve({}),
  },
}));

import { IconPicker } from "../../base/inputs/icon-picker";
import {
  getIconPickerLocale,
  getCategoryName,
  interpolate,
} from "../../base/inputs/icon-picker/locales";
import type { IconData } from "../../base/inputs/icon-picker";

afterEach(cleanup);

// Minimal icon list using only keys present in the dynamicIconImports stub
const stubIconsList: IconData[] = [
  { name: "circle", categories: ["shapes"], tags: [] },
  { name: "square", categories: ["shapes"], tags: [] },
  { name: "triangle", categories: ["shapes"], tags: [] },
];

describe("IconPicker", () => {
  it("TC-IP-1: renders trigger button", () => {
    render(
      <IconPicker
        onChange={vi.fn()}
        iconsList={stubIconsList}
        categorized={false}
      />
    );
    const button = screen.getByRole("button");
    expect(button).toBeDefined();
  });

  it("TC-IP-2: clicking trigger opens popover and shows category list", () => {
    render(
      <IconPicker
        onChange={vi.fn()}
        iconsList={stubIconsList}
        categorized={true}
      />
    );
    const trigger = screen.getByRole("button");
    fireEvent.click(trigger);
    // Category buttons appear (at least one beside the trigger)
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(1);
  });

  it("TC-IP-3: clicking a category renders icon grid", async () => {
    render(
      <IconPicker
        onChange={vi.fn()}
        iconsList={stubIconsList}
        categorized={true}
      />
    );
    fireEvent.click(screen.getByRole("button"));
    // Wait for async icon loading to populate category list
    const shapesButton = await screen.findByTitle("Shapes");
    fireEvent.click(shapesButton);
    const icons = screen.getAllByTestId("dyn-icon");
    expect(icons.length).toBeGreaterThan(0);
  });

  it("TC-IP-4: clicking an icon calls onChange with kebab-case name", async () => {
    const onChange = vi.fn();
    render(
      <IconPicker
        onChange={onChange}
        iconsList={stubIconsList}
        categorized={true}
      />
    );
    fireEvent.click(screen.getByRole("button"));
    // Wait for async icon loading to populate category list
    const shapesButton = await screen.findByTitle("Shapes");
    fireEvent.click(shapesButton);
    // Click the first icon button in the grid
    const iconButtons = screen
      .getAllByRole("button")
      .filter((btn) => btn.querySelector("[data-testid='dyn-icon']"));
    expect(iconButtons.length).toBeGreaterThan(0);
    fireEvent.click(iconButtons[0]);
    expect(onChange).toHaveBeenCalledTimes(1);
    const calledWith = onChange.mock.calls[0][0] as string;
    expect(typeof calledWith).toBe("string");
    expect(calledWith.length).toBeGreaterThan(0);
  });

  it("TC-IP-5: clear button calls onChange with empty string", () => {
    const onChange = vi.fn();
    render(
      <IconPicker
        value="circle"
        onChange={onChange}
        iconsList={stubIconsList}
        categorized={false}
      />
    );
    fireEvent.click(screen.getByRole("button"));
    // Clear button should now be visible
    const clearButton = screen.getByText("Clear");
    fireEvent.click(clearButton);
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("TC-IP-6: categorized=false renders the first icons with no category to press", async () => {
    render(
      <IconPicker
        onChange={vi.fn()}
        iconsList={stubIconsList}
        categorized={false}
      />
    );
    fireEvent.click(screen.getByRole("button"));
    const icons = await screen.findAllByTestId("dyn-icon");
    expect(icons.length).toBeGreaterThan(0);
  });

  it("TC-IP-7: iconsList prop limits displayed icons to stub keys intersection", async () => {
    const singleIconList: IconData[] = [{ name: "circle", categories: ["shapes"], tags: [] }];
    render(
      <IconPicker
        onChange={vi.fn()}
        iconsList={singleIconList}
        categorized={false}
      />
    );
    fireEvent.click(screen.getByRole("button"));
    const icons = await screen.findAllByTestId("dyn-icon");
    expect(icons.length).toBe(1);
    expect(icons[0].getAttribute("data-name")).toBe("circle");
  });

  it("TC-IP-8: forwardRef attaches ref to trigger button element", () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <IconPicker
        ref={ref}
        onChange={vi.fn()}
        iconsList={stubIconsList}
        categorized={false}
      />
    );
    expect(ref.current).not.toBeNull();
    expect(ref.current?.tagName.toLowerCase()).toBe("button");
  });
});

describe("where the window opens and what a search reads", () => {
  const list: IconData[] = [
    { name: "alarm-clock", categories: ["time"], tags: ["morning"] },
    { name: "square", categories: ["shapes"], tags: ["box"] },
    { name: "truck", categories: ["transportation", "shopping"], tags: ["lorry"] },
    { name: "user", categories: ["people"], tags: ["person"] },
    { name: "users", categories: ["people"], tags: ["group"] },
  ];
  const drawn = () => screen.getAllByTestId("dyn-icon").filter((el) => el.closest("[data-icon-picker-column]")).map((el) => el.getAttribute("data-name"));
  const pressed = () => screen.queryAllByRole("button", { pressed: true }).map((el) => el.getAttribute("aria-label") ?? el.getAttribute("title"));
  const type = (term: string) => fireEvent.change(screen.getByRole("searchbox"), { target: { value: term } });
  const opened = (props: Partial<React.ComponentProps<typeof IconPicker>> = {}) => {
    render(<IconPicker onChange={vi.fn()} iconsList={list} {...props} />);
    fireEvent.click(screen.getByRole("button"));
  };

  it("opens at the category of the chosen icon, with both marked", () => {
    opened({ value: "user" });
    expect(drawn()).toEqual(["user", "users"]);
    expect(pressed()).toEqual(["People", "user"]);
  });

  it("opens at the first category where no icon is chosen, the same at every opening", () => {
    opened();
    expect(drawn()).toEqual(["user", "users"]);
    expect(pressed()).toEqual(["People"]);
    expect(screen.getByText('2 icons in "People"')).toBeDefined();
  });

  it("scrolls the chosen icon into view in its own column", () => {
    // The column is 320px high and the chosen icon stands 900px under its top.
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const at = this.getAttribute("aria-label") === "users" ? { top: 900, height: 36 } : { top: 0, height: 320 };
      return { ...at, bottom: at.top + at.height, left: 0, right: 0, width: 0, x: 0, y: at.top, toJSON: () => at };
    });
    opened({ value: "users" });
    const column = screen.getByRole("button", { name: "users", pressed: true }).closest<HTMLElement>("[data-icon-picker-column]");
    expect(column?.scrollTop).toBe(900 - (320 - 36) / 2);
    // Read on from there: a render that follows (a tooltip under the pointer) leaves the column alone.
    if (column) column.scrollTop = 40;
    fireEvent.focus(screen.getByRole("button", { name: "user" }));
    expect(column?.scrollTop).toBe(40);
    rect.mockRestore();
  });

  it("stays at its category when the chosen icon is taken away", () => {
    const { rerender } = render(<IconPicker onChange={vi.fn()} iconsList={list} value="alarm-clock" open />);
    fireEvent.click(screen.getByText("Clear"));
    rerender(<IconPicker onChange={vi.fn()} iconsList={list} value={undefined} open />);
    expect(pressed()).toEqual(["Time"]);
  });

  it.each([
    ["ko", "사람"],
    ["ja", "人物"],
    ["en", "peop"],
  ])("finds the icons of a category by its name in %s", (lang, term) => {
    opened({ lang });
    type(term);
    expect(drawn()).toEqual(["user", "users"]);
  });

  it("searches every category, whichever is open, and lists a name ahead of a tag and a tag ahead of a category", () => {
    opened({ value: "square", iconsList: [...list, { name: "clock", categories: ["shopping"], tags: ["time"] }, { name: "time-zone", categories: ["travel"], tags: [] }] });
    type("time");
    expect(drawn()).toEqual(["time-zone", "clock", "alarm-clock"]);
    expect(pressed()).toEqual([]);
    fireEvent.click(screen.getByTitle("Transportation"));
    expect(drawn()).toEqual(["truck"]);
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  });

  it("puts the chosen icon ahead of the others where there are no categories to open", () => {
    opened({ value: "users", categorized: false });
    expect(drawn()).toEqual(["users", "alarm-clock", "square", "truck", "user"]);
  });
});

describe("locales helpers", () => {
  it("TC-IP-12: the search box filters the icons by name and by tag", async () => {
    const taggedList: IconData[] = [
      { name: "circle", categories: ["shapes"], tags: ["round", "dot"] },
      { name: "square", categories: ["shapes"], tags: ["box"] },
      { name: "triangle", categories: ["shapes"], tags: ["warning"] },
    ];
    render(<IconPicker onChange={vi.fn()} iconsList={taggedList} lang="en" />);
    fireEvent.click(screen.getByRole("button"));
    await screen.findAllByTestId("dyn-icon");
    const search = screen.getByRole("searchbox", { name: "Search by name (e.g. truck)" });

    fireEvent.change(search, { target: { value: "squ" } });
    expect(screen.getAllByTestId("dyn-icon").map((el) => el.getAttribute("data-name"))).toEqual(["square"]);

    fireEvent.change(search, { target: { value: "Warn" } });
    expect(screen.getAllByTestId("dyn-icon").map((el) => el.getAttribute("data-name"))).toEqual(["triangle"]);
    expect(screen.getByText("1 icons")).toBeDefined();

    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.queryAllByTestId("dyn-icon")).toHaveLength(0);
    expect(screen.getByText("No icons found")).toBeDefined();
  });

  it("TC-IP-9: getCategoryName returns English category name", () => {
    const locale = getIconPickerLocale("en");
    const name = getCategoryName(locale, "animals");
    expect(name).toBe("Animals");
  });

  it("TC-IP-10: interpolate replaces template placeholders", () => {
    const result = interpolate("{{count}} icons", { count: 5 });
    expect(result).toBe("5 icons");
  });

  it("TC-IP-11: getIconPickerLocale returns Korean locale for ko-KR", () => {
    const locale = getIconPickerLocale("ko-KR");
    expect(locale).toBeDefined();
    expect(typeof locale.triggerPlaceholder).toBe("string");
    // Korean locale should differ from English
    const enLocale = getIconPickerLocale("en");
    expect(locale.triggerPlaceholder).not.toBe(enLocale.triggerPlaceholder);
  });
});
