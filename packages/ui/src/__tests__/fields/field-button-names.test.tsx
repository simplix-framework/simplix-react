// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";
import { ComboboxField } from "../../fields/form/combobox-field";
import { DateField } from "../../fields/form/date-field";
import { DateRangeField } from "../../fields/form/date-range-field";
import { DateTimeField } from "../../fields/form/datetime-field";
import { MultiSelectField } from "../../fields/form/multi-select-field";
import { PhoneField } from "../../fields/form/phone-field";
import { TreeMultiSelectField } from "../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../fields/form/tree-select-field";

/** A button inside a field is called by the field, since a form holds many of them, and a field of several says what it holds. */

const adapters = new Map<string, I18nextAdapter>();
beforeAll(async () => {
  for (const [code, words] of [["en", en], ["ko", ko], ["ja", ja]] as const) {
    const adapter = new I18nextAdapter({ defaultLocale: code, fallbackLocale: code, locales: [{ code, name: code, englishName: code }], resources: { [code]: { "simplix/ui": words } } });
    await adapter.initialize();
    adapters.set(code, adapter);
  }
});
afterEach(cleanup);
const draw = (node: ReactNode, language = "en") => render(<I18nProvider adapter={adapters.get(language)!}>{node}</I18nProvider>);
const nothing = () => {};
const OPTIONS = [
  { label: "Red", value: "red" },
  { label: "Green", value: "green" },
];
const TREE = [{ id: "a", name: "Seoul" }, { id: "b", name: "Busan" }];
const nameOf = (node: { name: string }) => node.name;

describe("the button that empties a field", () => {
  it.each([
    ["DateField", () => <DateField label="Visit date" value={new Date(2026, 0, 5)} onChange={nothing} />],
    ["DateTimeField", () => <DateTimeField label="Visit date" value={new Date(2026, 0, 5)} onChange={nothing} />],
    ["DateRangeField", () => <DateRangeField label="Visit date" value={{ from: new Date(2026, 0, 5), to: new Date(2026, 0, 6) }} onChange={nothing} />],
    ["ComboboxField", () => <ComboboxField label="Visit date" value="red" onChange={nothing} options={OPTIONS} />],
    ["TreeSelectField", () => <TreeSelectField label="Visit date" value="a" onChange={nothing} treeData={TREE} getDisplayName={nameOf} />],
  ])("is called by the field: %s", (_name, field) => {
    draw(field());
    expect(screen.getByRole("button", { name: "Clear Visit date" })).toBeTruthy();
  });

  it.each([
    ["ko", "방문 날짜", "방문 날짜 지우기"],
    ["ja", "訪問日", "訪問日をクリア"],
  ])("is named in the reader's language: %s", (language, label, name) => {
    draw(<DateField label={label} value={new Date(2026, 0, 5)} onChange={nothing} />, language);
    expect(screen.getByRole("button", { name })).toBeTruthy();
  });

  it("reads what it did where the field has no label", () => {
    draw(<DateField value={new Date(2026, 0, 5)} onChange={nothing} />);
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
  });
});

it("calls the country of a phone number by its field, and reads the country it is set to", async () => {
  draw(<PhoneField label="Mobile" value="+821012345678" onChange={nothing} />);
  const country = screen.getByRole("button", { name: "Select country for Mobile" });
  // The countries are read after the field is drawn.
  await waitFor(() => expect(country.getAttribute("aria-description") ?? "").toContain("+82"));
});

describe("a field of several choices", () => {
  /** What is read after the name of the field. */
  const described = () =>
    (screen.getByRole("combobox").getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join("|");

  it.each([
    ["MultiSelectField", (value: string[]) => <MultiSelectField label="Tags" description="Any." value={value} onChange={nothing} options={OPTIONS} />, ["red", "green"], "Red|Green|Any."],
    ["TreeMultiSelectField", (value: string[]) => <TreeMultiSelectField label="Places" description="Any." value={value} onChange={nothing} treeData={TREE} getDisplayName={nameOf} />, ["a", "b"], "Seoul|Busan|Any."],
  ])("reads out what was chosen ahead of its help: %s", (_name, field, value, words) => {
    const { rerender } = draw(field(value));
    expect(described()).toBe(words);
    rerender(<I18nProvider adapter={adapters.get("en")!}>{field([])}</I18nProvider>);
    expect(described()).toBe("Any.");
  });

  it("reads what its caller draws beside it, as the records picked from a search", () => {
    draw(
      <>
        <ComboboxField label="People" description="Any." value={null} picked={["9"]} describedBy="kim" onChange={nothing} options={OPTIONS} />
        <span id="kim">Kim Minji</span>
      </>,
    );
    expect(described()).toBe("Kim Minji|Any.");
  });
});
