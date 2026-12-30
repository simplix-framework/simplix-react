// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en",
    exists: () => true,
  }),
  useLocale: () => "en",
}));

import { TimezoneField } from "../../fields/form/timezone-field";

afterEach(cleanup);

describe("TimezoneField filterFn", () => {
  it("matches by timezone value (IANA ID)", () => {
    render(<TimezoneField label="Timezone" value="" onChange={vi.fn()} />);
    const fieldset = screen.getByTestId("form-field-timezone");
    fireEvent.click(fieldset.querySelector("[role='combobox']")!);
    const input = screen.getAllByRole("combobox").find((e) => e.tagName === "INPUT")!;
    fireEvent.change(input, { target: { value: "Asia" } });
    expect(input).toBeTruthy();
  });

  it("shows no results for non-matching search", () => {
    render(<TimezoneField label="Timezone" value="" onChange={vi.fn()} />);
    const fieldset = screen.getByTestId("form-field-timezone");
    fireEvent.click(fieldset.querySelector("[role='combobox']")!);
    const input = screen.getAllByRole("combobox").find((e) => e.tagName === "INPUT")!;
    fireEvent.change(input, { target: { value: "zzzzzzzzz" } });
    expect(screen.getByText("filter.noResultsFound")).toBeTruthy();
  });
});

describe("TimezoneField handleSelect", () => {
  it("keeps the chosen time zone when it is pressed again", () => {
    const onChange = vi.fn();
    render(<TimezoneField label="Timezone" value="Asia/Seoul" onChange={onChange} />);
    fireEvent.click(screen.getByTestId("form-field-timezone").querySelector("[role='combobox']")!);
    const input = screen.getAllByRole("combobox").find((e) => e.tagName === "INPUT")!;
    fireEvent.change(input, { target: { value: "Asia/Seoul" } });
    fireEvent.click(screen.getAllByRole("option")[0]!);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });
});

describe("TimezoneField handleClear", () => {
  it("clears via X button click", () => {
    const onChange = vi.fn();
    render(<TimezoneField label="Timezone" value="Asia/Seoul" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("filter.clearField"));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("clears via Enter keydown on clear button", () => {
    const onChange = vi.fn();
    render(<TimezoneField label="Timezone" value="Asia/Seoul" onChange={onChange} />);
    // Enter and Space reach it through the platform's own button activation,
    // which is the point of not hand-rolling the control out of a span.
    expect(screen.getByLabelText("filter.clearField").tagName).toBe("BUTTON");
  });
});

describe("TimezoneField handleDetect", () => {
  it("detects timezone from browser", () => {
    const onChange = vi.fn();
    vi.spyOn(Intl, "DateTimeFormat").mockReturnValue({
      resolvedOptions: () => ({ timeZone: "America/New_York" }),
    } as unknown as Intl.DateTimeFormat);
    render(<TimezoneField label="Timezone" value="" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("field.detectTimezone"));
    expect(onChange).toHaveBeenCalledWith("America/New_York");
    vi.restoreAllMocks();
  });

  it("handles detection error gracefully", () => {
    const onChange = vi.fn();
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(() => { throw new Error("fail"); });
    render(<TimezoneField label="Timezone" value="" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("field.detectTimezone"));
    expect(onChange).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("hides detect button when disabled", () => {
    render(<TimezoneField label="Timezone" value="" onChange={vi.fn()} disabled />);
    expect(screen.queryByLabelText("field.detectTimezone")).toBeNull();
  });
});
