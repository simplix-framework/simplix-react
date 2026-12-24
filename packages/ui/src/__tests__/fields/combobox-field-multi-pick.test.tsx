// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ComboboxField } from "../../fields/form/combobox-field";

afterEach(cleanup);

const options = [
  { label: "Apple", value: "apple" },
  { label: "Banana", value: "banana" },
  { label: "Blueberry", value: "blueberry" },
  { label: "Cherry", value: "cherry" },
];

function open() {
  fireEvent.click(screen.getByTestId("form-field-fruit").querySelector("span[class]")!);
}

function rows() {
  return within(screen.getByRole("listbox")).getAllByRole("option");
}

/** A field that collects several values: the caller keeps the list and tells the field what is picked. */
function Collector({ onPick, fresh }: { onPick?: (value: string) => void; fresh?: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <ComboboxField
      label="Fruit"
      value={null}
      picked={picked}
      onChange={(value) => {
        if (!value) return;
        onPick?.(value);
        setPicked((before) => (before.includes(value) ? before.filter((other) => other !== value) : [...before, value]));
      }}
      // `fresh` hands a new array of the same options on every render, as a caller that filters does.
      options={fresh ? options.map((option) => ({ ...option })) : options}
    />
  );
}

describe("ComboboxField collecting several values (`picked`)", () => {
  it("still closes after a pick when it holds one value", () => {
    render(<ComboboxField label="Fruit" value={null} onChange={vi.fn()} options={options} />);
    open();
    fireEvent.click(rows()[1]);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("keeps the list open after a pick, so the next value is picked without opening it again", () => {
    const onPick = vi.fn();
    render(<Collector onPick={onPick} />);
    open();
    fireEvent.click(rows()[0]);
    expect(screen.queryByRole("listbox")).not.toBeNull();
    fireEvent.click(rows()[2]);
    expect(screen.queryByRole("listbox")).not.toBeNull();
    expect(onPick.mock.calls.map(([value]) => value)).toEqual(["apple", "blueberry"]);
  });

  it("marks what is picked in the list, and tells assistive technology the list takes several", () => {
    render(<Collector />);
    open();
    fireEvent.click(rows()[0]);
    fireEvent.click(rows()[2]);
    expect(screen.getByRole("listbox").getAttribute("aria-multiselectable")).toBe("true");
    expect(rows().map((row) => row.getAttribute("aria-selected"))).toEqual(["true", "false", "true", "false"]);
    expect(rows()[0].querySelector("svg")).not.toBeNull();
    expect(rows()[1].querySelector("svg")).toBeNull();
  });

  it("reports a picked row again when it is pressed again, so the caller can take it back", () => {
    const onPick = vi.fn();
    render(<Collector onPick={onPick} />);
    open();
    fireEvent.click(rows()[1]);
    fireEvent.click(rows()[1]);
    expect(onPick.mock.calls.map(([value]) => value)).toEqual(["banana", "banana"]);
    expect(rows()[1].getAttribute("aria-selected")).toBe("false");
  });

  it("keeps what was typed after a pick, so the same search yields the next pick", () => {
    render(<Collector />);
    open();
    const search = screen.getByRole("searchbox") as HTMLInputElement;
    fireEvent.change(search, { target: { value: "b" } });
    expect(rows().map((row) => row.textContent)).toEqual(["Banana", "Blueberry"]);
    fireEvent.click(rows()[0]);
    expect(search.value).toBe("b");
    expect(rows().map((row) => row.textContent)).toEqual(["Banana", "Blueberry"]);
  });

  it("picks by Enter without closing, and keeps the cursor on the row it picked", () => {
    const onPick = vi.fn();
    render(<Collector onPick={onPick} fresh />);
    open();
    const search = screen.getByRole("searchbox");
    fireEvent.keyDown(search, { key: "ArrowDown" });
    fireEvent.keyDown(search, { key: "ArrowDown" });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onPick).toHaveBeenLastCalledWith("blueberry");
    expect(screen.queryByRole("listbox")).not.toBeNull();
    // The caller's new array holds the same options: the cursor has not jumped back to the first row.
    expect(rows().findIndex((row) => row.getAttribute("data-highlighted") === "true")).toBe(2);
    fireEvent.keyDown(search, { key: "ArrowDown" });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onPick).toHaveBeenLastCalledWith("cherry");
  });

  it("closes on Escape", () => {
    render(<Collector />);
    open();
    fireEvent.click(rows()[0]);
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("does not take the focus from the search box when a row is pressed", () => {
    render(<Collector />);
    open();
    const pressed = fireEvent.mouseDown(rows()[0]);
    // A prevented mousedown keeps the focus where it is: `fireEvent` answers false for it.
    expect(pressed).toBe(false);
  });
});
