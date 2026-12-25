// @vitest-environment jsdom
/** What a field says under its control is tied to the control, so a reader who comes back to it hears why it is refused. */
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DatePicker } from "../../base/inputs/date-picker";
import { CheckboxField } from "../../fields/form/checkbox-field";
import { ColorField } from "../../fields/form/color-field";
import { ComboboxField } from "../../fields/form/combobox-field";
import { CountryField } from "../../fields/form/country-field";
import { CurrencyField } from "../../fields/form/currency-field";
import { DateField } from "../../fields/form/date-field";
import { DateRangeField } from "../../fields/form/date-range-field";
import { DateTimeField } from "../../fields/form/datetime-field";
import { Field } from "../../fields/form/field";
import { FileField } from "../../fields/form/file-field";
import { GroupedToggleField } from "../../fields/form/grouped-toggle-field";
import { I18nTextField } from "../../fields/form/i18n-text-field";
import { I18nTextareaField } from "../../fields/form/i18n-textarea-field";
import { IconField } from "../../fields/form/icon-field";
import { ImageField } from "../../fields/form/image-field";
import { MultiSelectField } from "../../fields/form/multi-select-field";
import { NumberField } from "../../fields/form/number-field";
import { PasswordField } from "../../fields/form/password-field";
import { PhoneField } from "../../fields/form/phone-field";
import { RadioGroupField } from "../../fields/form/radio-group-field";
import { SelectField } from "../../fields/form/select-field";
import { SliderField } from "../../fields/form/slider-field";
import { SwitchField } from "../../fields/form/switch-field";
import { TextField } from "../../fields/form/text-field";
import { TextareaField } from "../../fields/form/textarea-field";
import { TimeField } from "../../fields/form/time-field";
import { TimezoneField } from "../../fields/form/timezone-field";
import { TreeMultiSelectField } from "../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../fields/form/tree-select-field";
import type { FileFieldApi } from "../../fields/file-attachment/types";

afterEach(cleanup);

const LABEL = "Field label";
const ERROR = "Refused";
const WARNING = "Already in use";
const HELP = "Up to 40 characters";
const noop = vi.fn();
const options = [{ label: "One", value: "one" }];
const treeData = [{ id: "one", name: "One" }];
const languages = [{ code: "en", name: "English", englishName: "English" }];
const api = {} as FileFieldApi;

interface Said {
  readonly error?: string;
  readonly warning?: string;
  readonly description?: string;
}

/**
 * Every form field, with the smallest prop set that renders it: a field whose message reaches no
 * control is read once, when it appears, and never again, so a new field belongs in this list.
 */
const fields: Array<[name: string, render: (said: Said) => ReactElement]> = [
  ["TextField", (said) => <TextField label={LABEL} {...said} value="" onChange={noop} />],
  ["PasswordField", (said) => <PasswordField label={LABEL} {...said} value="" onChange={noop} />],
  ["TextareaField", (said) => <TextareaField label={LABEL} {...said} value="" onChange={noop} />],
  ["NumberField", (said) => <NumberField label={LABEL} {...said} value={null} onChange={noop} />],
  ["SliderField", (said) => <SliderField label={LABEL} {...said} value={1} onChange={noop} />],
  ["ColorField", (said) => <ColorField label={LABEL} {...said} value="#000000" onChange={noop} />],
  ["SelectField", (said) => <SelectField label={LABEL} {...said} value="one" onChange={noop} options={options} />],
  ["SwitchField", (said) => <SwitchField label={LABEL} {...said} value={false} onChange={noop} />],
  ["CheckboxField", (said) => <CheckboxField label={LABEL} {...said} value={false} onChange={noop} />],
  ["RadioGroupField", (said) => <RadioGroupField label={LABEL} {...said} value="one" onChange={noop} options={options} />],
  ["ComboboxField", (said) => <ComboboxField label={LABEL} {...said} value="one" onChange={noop} options={options} />],
  ["MultiSelectField (tags)", (said) => <MultiSelectField label={LABEL} {...said} value={["one"]} onChange={noop} options={options} />],
  ["TreeSelectField", (said) => <TreeSelectField label={LABEL} {...said} value={null} onChange={noop} treeData={treeData} />],
  ["TreeMultiSelectField", (said) => <TreeMultiSelectField label={LABEL} {...said} value={[]} onChange={noop} treeData={treeData} />],
  ["CountryField", (said) => <CountryField label={LABEL} {...said} value="" onChange={noop} />],
  ["CurrencyField", (said) => <CurrencyField label={LABEL} {...said} value="" onChange={noop} />],
  ["TimezoneField", (said) => <TimezoneField label={LABEL} {...said} value="" onChange={noop} />],
  ["PhoneField", (said) => <PhoneField label={LABEL} {...said} value="" onChange={noop} />],
  ["IconField", (said) => <IconField label={LABEL} {...said} value="" onChange={noop} />],
  ["DateField", (said) => <DateField label={LABEL} {...said} value={null} onChange={noop} />],
  ["DateTimeField", (said) => <DateTimeField label={LABEL} {...said} value={null} onChange={noop} />],
  ["DateRangeField", (said) => <DateRangeField label={LABEL} {...said} value={{ from: undefined, to: undefined }} onChange={noop} />],
  ["TimeField", (said) => <TimeField label={LABEL} {...said} value={null} onChange={noop} />],
  ["I18nTextField", (said) => <I18nTextField label={LABEL} {...said} value={{}} onChange={noop} languages={languages} />],
  ["I18nTextareaField", (said) => <I18nTextareaField label={LABEL} {...said} value={{}} onChange={noop} languages={languages} />],
  ["FileField", (said) => <FileField label={LABEL} {...said} value={[]} onChange={noop} api={api} />],
  ["ImageField", (said) => <ImageField label={LABEL} {...said} value={[]} onChange={noop} api={api} maxCount={1} />],
  ["GroupedToggleField", (said) => <GroupedToggleField label={LABEL} {...said} value={{}} onChange={noop} groups={[{ id: "g", label: "Group", options }]} selectAllLabel="All" />],
  ["Field (custom content)", (said) => <Field label={LABEL} {...said}>{({ id, describedBy }) => <input id={id} aria-describedby={describedBy} />}</Field>],
  ["Field (plain children)", (said) => <Field label={LABEL} {...said}><input aria-label="inner" /></Field>],
];

/** What each element the label names is described by, as a reader hears it. */
const heard = (): string[] =>
  screen.getAllByLabelText(LABEL).map((named) =>
    (named.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .filter(Boolean)
      .map((id) => document.getElementById(id)?.textContent ?? `missing ${id}`)
      .join(" / "),
  );

describe("what a field says of itself", () => {
  it.each(fields)("%s ties its error and its help to what its label names, the error first", (_name, field) => {
    render(field({ error: ERROR, description: HELP }));
    expect(heard().filter((said) => said.endsWith(`${ERROR} / ${HELP}`))).toHaveLength(1);
  });

  it.each(fields)("%s names no message that is not drawn", (_name, field) => {
    render(field({}));
    for (const said of heard()) expect(said).not.toContain("missing");
    expect(heard().join("")).not.toContain(HELP);
  });

  it("says a warning where no error stands", () => {
    render(<TextField label={LABEL} value="" onChange={noop} warning={WARNING} description={HELP} />);
    expect(heard()).toEqual([`${WARNING} / ${HELP}`]);
  });

  it("draws no description on a text field that says nothing", () => {
    render(<TextField label={LABEL} value="" onChange={noop} />);
    expect(screen.getByRole("textbox").hasAttribute("aria-describedby")).toBe(false);
    expect(screen.getByRole("group").hasAttribute("aria-describedby")).toBe(false);
  });

  it("keeps what the caller describes the input by, after the field's own", () => {
    render(
      <>
        <TextField label={LABEL} value="" onChange={noop} error={ERROR} inputProps={{ "aria-describedby": "caller" }} />
        <p id="caller">Shown to every visitor</p>
      </>,
    );
    expect(heard()).toEqual([`${ERROR} / Shown to every visitor`]);
  });

  it("says a picked date before what the field says of it", () => {
    render(
      <>
        <label htmlFor="day">{LABEL}</label>
        <DatePicker id="day" value={new Date(2026, 11, 25)} onChange={noop} aria-describedby="why" />
        <p id="why">{ERROR}</p>
      </>,
    );
    expect(heard()[0]).toMatch(new RegExp(`2026.* / ${ERROR}$`));
  });
});
