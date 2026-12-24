// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => false }),
}));

import { DatePicker } from "../../base/inputs/date-picker";
import { DateRangePicker } from "../../base/inputs/date-range-picker";

// First popover mount pays one-time Radix/jsdom initialization cost
vi.setConfig({ testTimeout: 20_000 });

const holiday = (...days: number[]) => (date: Date) => (days.includes(date.getDate()) ? { disabled: true, reason: "Holiday" } : undefined);
const press = (name: string) => screen.getByText(name).closest("button") as HTMLButtonElement;
const open = (container: HTMLElement) => fireEvent.click(container.querySelector("button") as HTMLButtonElement);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2024, 0, 10, 9, 30) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("a date picker with closed days", () => {
  it("offers no draft while today is closed, so Select hands over no day the reader cannot press", () => {
    const onChange = vi.fn();
    const { container } = render(<DatePicker value={undefined} onChange={onChange} showTime dayState={holiday(10)} />);
    open(container);
    expect(press("common.select").disabled).toBe(true);
    expect(press("date.now").disabled).toBe(true);
    fireEvent.click(press("11"));
    expect(press("common.select").disabled).toBe(false);
    fireEvent.click(press("common.select"));
    expect(onChange).toHaveBeenCalledOnce();
    expect((onChange.mock.calls[0]?.[0] as Date | undefined)?.getDate()).toBe(11);
  });

  it("preselects today as before while it is open", () => {
    const { container } = render(<DatePicker value={undefined} onChange={() => {}} showTime dayState={holiday(11)} />);
    open(container);
    expect(press("common.select").disabled).toBe(false);
    expect(press("date.now").disabled).toBe(false);
  });

  it("keeps a stored day that was closed since, for a reader who changes its time alone", () => {
    const { container } = render(<DatePicker value={new Date(2024, 0, 15, 14)} onChange={() => {}} showTime dayState={holiday(15)} />);
    open(container);
    expect(press("common.select").disabled).toBe(false);
  });
});

describe("a date range picker with closed days", () => {
  it("takes no ready-made range whose first or last day is closed, and says why", () => {
    const { container } = render(<DateRangePicker value={{ from: undefined, to: undefined }} onChange={() => {}} numberOfMonths={2} dayState={holiday(9)} />);
    open(container);
    expect(press("date.yesterday").disabled).toBe(true);
    expect(press("date.yesterday").title).toBe("Holiday");
    // The 8th to the 10th passes over the closed day.
    expect(press("date.last3Days").disabled).toBe(false);
  });
});
