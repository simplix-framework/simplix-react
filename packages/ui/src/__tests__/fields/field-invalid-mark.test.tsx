// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ComboboxField } from "../../fields/form/combobox-field";
import { CountryField } from "../../fields/form/country-field";
import { DateField } from "../../fields/form/date-field";
import { DateRangeField } from "../../fields/form/date-range-field";
import { DateTimeField } from "../../fields/form/datetime-field";
import { MultiSelectField } from "../../fields/form/multi-select-field";
import { SelectField } from "../../fields/form/select-field";
import { TimeField } from "../../fields/form/time-field";
import { TreeMultiSelectField } from "../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../fields/form/tree-select-field";

afterEach(cleanup);

const LABEL = "Field label";
const noop = vi.fn();
const options = [{ label: "One", value: "one" }];
const treeData = [{ id: "one", name: "One" }];

/** Every field a value is chosen in, with the error it was refused by. */
const choices: Array<[name: string, render: (error?: string) => ReactElement]> = [
  ["SelectField", (error) => <SelectField label={LABEL} value="" onChange={noop} options={options} error={error} />],
  ["ComboboxField", (error) => <ComboboxField label={LABEL} value={null} onChange={noop} options={options} error={error} />],
  ["CountryField", (error) => <CountryField label={LABEL} value="" onChange={noop} error={error} />],
  ["MultiSelectField", (error) => <MultiSelectField label={LABEL} value={[]} onChange={noop} options={options} error={error} />],
  ["TreeSelectField", (error) => <TreeSelectField label={LABEL} value={null} onChange={noop} treeData={treeData} error={error} />],
  ["TreeMultiSelectField", (error) => <TreeMultiSelectField label={LABEL} value={[]} onChange={noop} treeData={treeData} error={error} />],
];

describe("a choice that was refused", () => {
  it.each(choices)("%s is stated as invalid on the control that is focused, beside its sentence", (_, field) => {
    const { rerender } = render(field("Choose one"));
    const control = screen.getByRole("combobox", { name: LABEL });
    expect(control.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(control.getAttribute("aria-describedby")?.split(" ").at(-1) ?? "")?.textContent).toContain("Choose one");
    rerender(field());
    expect(screen.getByRole("combobox", { name: LABEL }).getAttribute("aria-invalid")).not.toBe("true");
  });
});

/** The fields a date is picked in: the button that opens the calendar holds the date. */
const dates: Array<[name: string, render: (error?: string) => ReactElement]> = [
  ["DateField", (error) => <DateField label={LABEL} value={null} onChange={noop} error={error} />],
  ["DateTimeField", (error) => <DateTimeField label={LABEL} value={null} onChange={noop} error={error} />],
  ["DateRangeField", (error) => <DateRangeField label={LABEL} value={{ from: undefined, to: undefined }} onChange={noop} error={error} />],
];

describe("a date or a time that was refused", () => {
  it.each(dates)("%s is stated as invalid on the button that opens the calendar", (_, field) => {
    const { rerender } = render(field("Pick a day"));
    expect(screen.getByLabelText(LABEL).getAttribute("aria-invalid")).toBe("true");
    rerender(field());
    expect(screen.getByLabelText(LABEL).getAttribute("aria-invalid")).toBeNull();
  });

  it("TimeField is stated as invalid on the hour and the minute, since a group cannot be", () => {
    const field = (error?: string) => <TimeField label={LABEL} value={null} onChange={noop} error={error} />;
    const { rerender } = render(field("Set a time"));
    expect(screen.getAllByRole("textbox").map((box) => box.getAttribute("aria-invalid"))).toEqual(["true", "true"]);
    expect(screen.getByRole("group", { name: LABEL }).getAttribute("aria-invalid")).toBeNull();
    rerender(field());
    expect(screen.getAllByRole("textbox").map((box) => box.getAttribute("aria-invalid"))).toEqual([null, null]);
  });
});
