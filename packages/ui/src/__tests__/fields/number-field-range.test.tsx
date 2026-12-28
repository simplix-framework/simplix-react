// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The hook echoes the key with the bounds it was given, so an assertion reads which sentence the
// field asked the catalogue for and with which numbers.
vi.mock(import("@simplix-react/i18n/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    locale: "en" as const,
    exists: () => true,
  }),
}));

import { NumberField, numberRangeError } from "../../fields/form/number-field";
import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";

afterEach(cleanup);

/** A field that holds its own value, as a form does. */
function Held({ start, min, max, outOfRange, error, disabled }: { start: number | null; min?: number; max?: number; outOfRange?: "clamp" | "keep"; error?: string; disabled?: boolean }) {
  const [value, setValue] = useState<number | null>(start);
  return (
    <>
      <NumberField label="Stay" value={value} onChange={setValue} min={min} max={max} outOfRange={outOfRange} error={error} disabled={disabled} />
      <output data-testid="held">{value === null ? "null" : String(value)}</output>
    </>
  );
}

const box = () => screen.getByRole("spinbutton") as HTMLInputElement;
const held = () => screen.getByTestId("held").textContent;
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });

describe("NumberField: a typed value outside the bounds", () => {
  it("keeps 501 in a 1 to 500 box, through the blur and Enter too", () => {
    render(<Held start={30} min={1} max={500} />);
    type("501");
    expect(held()).toBe("501");
    fireEvent.keyDown(box(), { key: "Enter" });
    fireEvent.blur(box());
    expect(held()).toBe("501");
    expect(box().value).toBe("501");
  });

  it("keeps 0 under a minimum of 1 when focus leaves", () => {
    render(<Held start={30} min={1} max={500} />);
    type("0");
    fireEvent.blur(box());
    expect(held()).toBe("0");
    expect(box().value).toBe("0");
  });

  it("states both bounds as the field's error and marks the box invalid", () => {
    render(<Held start={30} min={1} max={500} />);
    expect(screen.queryByRole("alert")).toBeNull();
    type("501");
    expect(screen.getByRole("alert").textContent).toBe('field.numberOutOfRange {"min":1,"max":500}');
    expect(box().getAttribute("aria-invalid")).toBe("true");
  });

  it("takes the error away once the value is inside the bounds again", () => {
    render(<Held start={30} min={1} max={500} />);
    type("501");
    type("500");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(box().getAttribute("aria-invalid")).toBe("false");
  });

  it("names the one bound a field has", () => {
    const { unmount } = render(<Held start={30} min={10} />);
    type("5");
    expect(screen.getByRole("alert").textContent).toBe('field.numberBelowMin {"min":10}');
    unmount();
    render(<Held start={30} max={99} />);
    type("100");
    expect(screen.getByRole("alert").textContent).toBe('field.numberAboveMax {"max":99}');
  });

  it("shows the caller's error in place of its own", () => {
    render(<Held start={30} min={1} max={500} error="Shorter than the send log" />);
    type("501");
    expect(screen.getByRole("alert").textContent).toBe("Shorter than the send log");
  });

  it("says nothing of an empty box, which is left to required", () => {
    render(<Held start={null} min={1} max={500} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says nothing of a stored value the reader cannot change", () => {
    render(<Held start={900} min={1} max={500} disabled />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(box().getAttribute("aria-invalid")).toBe("false");
  });

  it("holds a spinner press to the bounds, since a press is no typed value", () => {
    render(<Held start={500} min={1} max={500} />);
    fireEvent.click(screen.getByRole("button", { name: "common.increase" }));
    expect(held()).toBe("500");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("clamps without a word when the caller asks for it", () => {
    render(<Held start={30} min={1} max={500} outOfRange="clamp" />);
    type("501");
    expect(held()).toBe("500");
    type("0");
    fireEvent.blur(box());
    expect(held()).toBe("1");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("numberRangeError", () => {
  it("answers nothing inside the bounds, on a bound, and for an empty or unbounded field", () => {
    expect(numberRangeError(1, 1, 500)).toBeNull();
    expect(numberRangeError(500, 1, 500)).toBeNull();
    expect(numberRangeError(null, 1, 500)).toBeNull();
    expect(numberRangeError(Number.NaN, 1, 500)).toBeNull();
    expect(numberRangeError(9_999)).toBeNull();
  });

  it("names both bounds where the field has both, whichever one was passed", () => {
    expect(numberRangeError(0, 1, 500)).toEqual({ key: "field.numberOutOfRange", values: { min: 1, max: 500 } });
    expect(numberRangeError(501, 1, 500)).toEqual({ key: "field.numberOutOfRange", values: { min: 1, max: 500 } });
  });

  it("names the bound that was passed where the field has one", () => {
    expect(numberRangeError(-1, 0)).toEqual({ key: "field.numberBelowMin", values: { min: 0 } });
    expect(numberRangeError(101, undefined, 100)).toEqual({ key: "field.numberAboveMax", values: { max: 100 } });
  });
});

describe("the range sentences", () => {
  it.each([
    ["en", en],
    ["ko", ko],
    ["ja", ja],
  ] as const)("%s names its bounds in each of the three", (_language, catalog) => {
    expect(catalog.field.numberOutOfRange).toContain("{{min}}");
    expect(catalog.field.numberOutOfRange).toContain("{{max}}");
    expect(catalog.field.numberBelowMin).toContain("{{min}}");
    expect(catalog.field.numberAboveMax).toContain("{{max}}");
  });
});
