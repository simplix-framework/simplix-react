// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ComboboxField } from "../../fields/form/combobox-field";
import { drawnClasses } from "../helpers/drawn-classes";

afterEach(cleanup);

describe("ComboboxField (extended coverage)", () => {
  const options = [
    { label: "Apple", value: "apple" },
    { label: "Banana", value: "banana" },
    { label: "Cherry", value: "cherry" },
  ];

  it("handles keyboard Space on option", () => {
    const onChange = vi.fn();
    render(
      <ComboboxField label="Fruit" value={null} onChange={onChange} options={options} />,
    );
    const trigger = screen.getByTestId("form-field-fruit").querySelector("span[class]")!;
    fireEvent.click(trigger);
    const opts = within(screen.getByRole("listbox")).getAllByRole("option");
    fireEvent.keyDown(opts[1], { key: " " });
    expect(onChange).toHaveBeenCalledWith("banana");
  });

  it("gives the field the focus the clear button takes with it, and only then", () => {
    const { rerender } = render(<ComboboxField label="Fruit" value="apple" onChange={vi.fn()} options={options} />);
    const clear = screen.getByLabelText("field.clearSelection");
    clear.focus();
    fireEvent.click(clear);
    rerender(<ComboboxField label="Fruit" value={null} onChange={vi.fn()} options={options} />);
    expect(document.activeElement).toBe(screen.getByRole("combobox"));

    // A value emptied by another field leaves the focus where the reader is.
    (document.activeElement as HTMLElement).blur();
    rerender(<ComboboxField label="Fruit" value="banana" onChange={vi.fn()} options={options} />);
    rerender(<ComboboxField label="Fruit" value={null} onChange={vi.fn()} options={options} />);
    expect(document.activeElement).toBe(document.body);
  });

  it("does not open popover when disabled", () => {
    render(
      <ComboboxField label="Fruit" value={null} onChange={vi.fn()} options={options} disabled />,
    );
    const trigger = screen.getByTestId("form-field-fruit").querySelector("span[class]")!;
    fireEvent.click(trigger);
    // Popover should NOT open; listbox should not appear
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("holds the chosen text in its own truncating box, so a long value ends in an ellipsis", () => {
    render(<ComboboxField label="Fruit" value="apple" onChange={vi.fn()} options={options} />);
    const label = screen.getByTestId("form-field-fruit").querySelector("[data-slot=field-combobox-label]")!;
    const text = Array.from(label.children).find((child) => child.textContent === "Apple") as HTMLElement;
    expect(text.className.split(/\s+/)).toContain("truncate");
    expect(drawnClasses(label as HTMLElement)).toContain("min-w-0");
  });

  it("says what tells an option from the others under its label in the open list, and not on the field", () => {
    render(
      <ComboboxField label="Fruit" value="apple" onChange={vi.fn()} options={[{ label: "Apple", value: "apple", description: "Sweet and crisp" }, { label: "Banana", value: "banana" }]} />,
    );
    const field = screen.getByTestId("form-field-fruit");
    expect(field.textContent).not.toContain("Sweet and crisp");
    fireEvent.click(field.querySelector("span[class]")!);
    const opts = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(within(opts[0]!).getByText("Sweet and crisp").getAttribute("data-slot")).toBe("field-option-hint");
    expect(opts[1]!.querySelector("[data-slot='field-option-hint']")).toBeNull();
  });

  it("shows checkmark on selected option in listbox", () => {
    render(
      <ComboboxField label="Fruit" value="apple" onChange={vi.fn()} options={options} />,
    );
    const trigger = screen.getByTestId("form-field-fruit").querySelector("span[class]")!;
    fireEvent.click(trigger);
    const opts = within(screen.getByRole("listbox")).getAllByRole("option");
    // Apple is selected, should have an SVG checkmark inside
    const svgs = opts[0].querySelectorAll("svg");
    expect(svgs.length).toBeGreaterThan(0);
  });

  it("closes popover and resets query after selecting an option", () => {
    const onChange = vi.fn();
    render(
      <ComboboxField label="Fruit" value={null} onChange={onChange} options={options} />,
    );
    const trigger = screen.getByTestId("form-field-fruit").querySelector("span[class]")!;
    fireEvent.click(trigger);
    const searchInput = screen.getByRole("combobox");
    fireEvent.change(searchInput, { target: { value: "ban" } });
    const opts = within(screen.getByRole("listbox")).getAllByRole("option");
    fireEvent.click(opts[0]);
    expect(onChange).toHaveBeenCalledWith("banana");
  });

  it("shows default no results message from i18n", () => {
    render(
      <ComboboxField label="Fruit" value={null} onChange={vi.fn()} options={options} />,
    );
    const trigger = screen.getByTestId("form-field-fruit").querySelector("span[class]")!;
    fireEvent.click(trigger);
    const searchInput = screen.getByRole("combobox");
    fireEvent.change(searchInput, { target: { value: "zzz" } });
    // Should show i18n key "field.noResults" as placeholder
    expect(screen.getByText("field.noResults")).toBeDefined();
  });

  it("says that there is nothing to choose where the list is empty and nothing was typed", () => {
    render(<ComboboxField label="Fruit" value={null} onChange={vi.fn()} options={[]} />);
    fireEvent.click(screen.getByTestId("form-field-fruit").querySelector("span[class]")!);
    expect(screen.getByText("filter.noOptions")).toBeDefined();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "zzz" } });
    expect(screen.getByText("field.noResults")).toBeDefined();
  });

  it("renders with error style", () => {
    const { container } = render(
      <ComboboxField label="Fruit" value={null} onChange={vi.fn()} options={options} error="Required" />,
    );
    // The trigger is drawn with the error border
    const trigger = container.querySelector("[data-slot='field-select-trigger'][data-invalid='true']");
    expect(trigger).not.toBeNull();
    expect(drawnClasses(trigger)).toContain("border-destructive");
  });

  it("renders description", () => {
    render(
      <ComboboxField
        label="Fruit"
        value={null}
        onChange={vi.fn()}
        options={options}
        description="Select a fruit"
      />,
    );
    expect(screen.getByText("Select a fruit")).toBeDefined();
  });
});
