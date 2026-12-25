// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en",
    exists: () => false,
  }),
}));

import { Calendar } from "../../base/controls/calendar";
import { DatePicker } from "../../base/inputs/date-picker";
import { DisplayZoneProvider } from "../../crud/shared/display-zone-context";
import { drawnClasses } from "../helpers/drawn-classes";

afterEach(cleanup);

describe("Calendar", () => {
  it("renders with default single mode", () => {
    const { container } = render(<Calendar />);
    // Should have weekday headers
    const headers = container.querySelectorAll("header span");
    expect(headers.length).toBe(7);
  });

  it("renders day buttons", () => {
    render(<Calendar month={new Date(2024, 0, 1)} />);
    // January 2024 has 31 days
    const buttons = screen.getAllByRole("button");
    // Includes navigation buttons + day buttons
    expect(buttons.length).toBeGreaterThanOrEqual(31);
  });

  it("calls onSelect in single mode", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        mode="single"
        month={new Date(2024, 0, 1)}
        onSelect={onSelect}
      />,
    );
    // Click day "15"
    const day15 = screen.getByText("15");
    fireEvent.click(day15);
    expect(onSelect).toHaveBeenCalledOnce();
    const selectedDate = onSelect.mock.calls[0][0] as Date;
    expect(selectedDate.getDate()).toBe(15);
    expect(selectedDate.getMonth()).toBe(0);
    expect(selectedDate.getFullYear()).toBe(2024);
  });

  it("navigates to previous month", () => {
    render(<Calendar month={new Date(2024, 1, 1)} />);
    const prevBtn = screen.getByLabelText("date.previousMonth");
    fireEvent.click(prevBtn);
    // After clicking prev, header should show January
    // The component uses Intl.DateTimeFormat, so look for month name
    const header = screen.getByText(/January|2024/i);
    expect(header).toBeDefined();
  });

  it("navigates to next month", () => {
    render(<Calendar month={new Date(2024, 0, 1)} />);
    const nextBtn = screen.getByLabelText("date.nextMonth");
    fireEvent.click(nextBtn);
    const header = screen.getByText(/February|2024/i);
    expect(header).toBeDefined();
  });

  it("disables dates before minDate", () => {
    render(
      <Calendar
        mode="single"
        month={new Date(2024, 0, 1)}
        minDate={new Date(2024, 0, 10)}
      />,
    );
    const day5 = screen.getByText("5");
    expect(day5).toHaveProperty("disabled", true);
  });

  it("disables dates after maxDate", () => {
    render(
      <Calendar
        mode="single"
        month={new Date(2024, 0, 1)}
        maxDate={new Date(2024, 0, 20)}
      />,
    );
    const day25 = screen.getByText("25");
    expect(day25).toHaveProperty("disabled", true);
  });

  it("highlights selected date in single mode", () => {
    render(
      <Calendar
        mode="single"
        selected={new Date(2024, 0, 15)}
        month={new Date(2024, 0, 1)}
      />,
    );
    const day15 = screen.getByText("15");
    expect(drawnClasses(day15)).toContain("bg-primary");
  });

  it("hides navigation when hideNavigation is true", () => {
    render(<Calendar hideNavigation />);
    expect(screen.queryByLabelText("date.previousMonth")).toBeNull();
    expect(screen.queryByLabelText("date.nextMonth")).toBeNull();
  });

  it("hides header when hideHeader is true", () => {
    const { container } = render(<Calendar hideHeader />);
    const nav = container.querySelector("nav");
    expect(nav).toBeNull();
  });

  it("renders multiple months with numberOfMonths", () => {
    render(<Calendar numberOfMonths={2} month={new Date(2024, 0, 1)} />);
    // Should have 2 month grids
    const headers = screen.getAllByText(/January|February/i);
    expect(headers.length).toBe(2);
  });

  it("calls onSelectRange in range mode", () => {
    const onSelectRange = vi.fn();
    render(
      <Calendar
        mode="range"
        month={new Date(2024, 0, 1)}
        onSelectRange={onSelectRange}
      />,
    );
    // First click starts the range
    fireEvent.click(screen.getByText("10"));
    expect(onSelectRange).toHaveBeenCalledTimes(1);
    const firstCall = onSelectRange.mock.calls[0][0];
    expect(firstCall.from).toBeDefined();
    expect(firstCall.to).toBeUndefined();

    // Second click completes the range
    fireEvent.click(screen.getByText("20"));
    expect(onSelectRange).toHaveBeenCalledTimes(2);
    const secondCall = onSelectRange.mock.calls[1][0];
    expect(secondCall.from).toBeDefined();
    expect(secondCall.to).toBeDefined();
  });

  it("calls onSelectRange in week mode", () => {
    const onSelectRange = vi.fn();
    render(
      <Calendar
        mode="week"
        month={new Date(2024, 0, 1)}
        onSelectRange={onSelectRange}
      />,
    );
    fireEvent.click(screen.getByText("15"));
    expect(onSelectRange).toHaveBeenCalledOnce();
    const range = onSelectRange.mock.calls[0][0];
    expect(range.from).toBeDefined();
    expect(range.to).toBeDefined();
  });

  it("renders month grid in month mode", () => {
    const onSelectRange = vi.fn();
    render(
      <Calendar
        mode="month"
        month={new Date(2024, 0, 1)}
        onSelectRange={onSelectRange}
      />,
    );
    // Month mode uses year navigation
    expect(screen.getByLabelText("date.previousYear")).toBeDefined();
    expect(screen.getByLabelText("date.nextYear")).toBeDefined();
    // Month names should be rendered
    expect(screen.getByText("Jan")).toBeDefined();
    expect(screen.getByText("Dec")).toBeDefined();
  });

  it("selects a month in month mode", () => {
    const onSelectRange = vi.fn();
    render(
      <Calendar
        mode="month"
        month={new Date(2024, 0, 1)}
        onSelectRange={onSelectRange}
      />,
    );
    fireEvent.click(screen.getByText("Mar"));
    expect(onSelectRange).toHaveBeenCalledOnce();
    const range = onSelectRange.mock.calls[0][0];
    expect(range.from.getMonth()).toBe(2); // March
    expect(range.to.getMonth()).toBe(2);
  });

  it("calls onMonthChange in controlled mode", () => {
    const onMonthChange = vi.fn();
    render(
      <Calendar
        month={new Date(2024, 0, 1)}
        onMonthChange={onMonthChange}
      />,
    );
    fireEvent.click(screen.getByLabelText("date.nextMonth"));
    expect(onMonthChange).toHaveBeenCalledOnce();
  });

  it("resets rangeStart when clicking earlier date in range mode", () => {
    const onSelectRange = vi.fn();
    render(
      <Calendar
        mode="range"
        month={new Date(2024, 0, 1)}
        onSelectRange={onSelectRange}
      />,
    );
    // Click day 20 first
    fireEvent.click(screen.getByText("20"));
    // Click day 5 (earlier) — should reset range start
    fireEvent.click(screen.getByText("5"));
    expect(onSelectRange).toHaveBeenCalledTimes(2);
    const secondCall = onSelectRange.mock.calls[1][0];
    expect(secondCall.from.getDate()).toBe(5);
    expect(secondCall.to).toBeUndefined();
  });
});

describe("the chosen days", () => {
  const pressed = (container: HTMLElement) => [...container.querySelectorAll('button[aria-pressed="true"]')].map((button) => button.textContent);

  it("are told by more than their colour, in every mode", () => {
    const { container, rerender } = render(<Calendar month={new Date(2024, 0, 1)} selected={new Date(2024, 0, 9)} />);
    expect(pressed(container)).toEqual(["9"]);
    rerender(<Calendar mode="range" month={new Date(2024, 0, 1)} selectedRange={{ from: new Date(2024, 0, 9), to: new Date(2024, 0, 11) }} />);
    expect(pressed(container)).toEqual(["9", "10", "11"]);
    rerender(<Calendar mode="month" month={new Date(2024, 0, 1)} selectedRange={{ from: new Date(2024, 2, 1), to: new Date(2024, 2, 31) }} />);
    expect(pressed(container)).toHaveLength(1);
  });
});

describe("the days a caller closes or marks", () => {
  const JANUARY = new Date(2024, 0, 1);
  /** The 1st is a holiday, Sundays are off, and the 10th is worth a mark. */
  const dayState = (date: Date) => {
    if (date.getMonth() !== 0) return undefined;
    if (date.getDate() === 1) return { disabled: true, reason: "New Year's Day" };
    if (date.getDate() === 10) return { reason: "Site tour" };
    return date.getDay() === 0 ? { disabled: true, reason: "Closed on Sundays" } : undefined;
  };
  const day = (number: string) => screen.getAllByText(number).map((el) => el.closest("button")).find((el) => el !== null) as HTMLButtonElement;

  it("takes no press of a closed day, which keeps the focus and tells its reason", () => {
    const onSelect = vi.fn();
    render(<Calendar month={JANUARY} onSelect={onSelect} dayState={dayState} />);
    const closed = day("7");
    fireEvent.click(closed);
    expect(onSelect).not.toHaveBeenCalled();
    expect(closed.disabled).toBe(false);
    expect(closed.getAttribute("aria-disabled")).toBe("true");
    expect(closed.getAttribute("aria-label")).toBe("Sunday, January 7, 2024, Closed on Sundays");
    expect(closed.title).toBe("Closed on Sundays");
    expect(drawnClasses(closed)).toContain("opacity-50");
  });

  it("picks a marked day as any other, and draws its dot", () => {
    const onSelect = vi.fn();
    const { container } = render(<Calendar month={JANUARY} onSelect={onSelect} dayState={dayState} />);
    const marked = day("10");
    expect(container.querySelectorAll('[data-slot="calendar-day-mark"]')).toHaveLength(1);
    expect(marked.querySelector('[data-slot="calendar-day-mark"]')).not.toBeNull();
    expect(marked.getAttribute("aria-label")).toBe("Wednesday, January 10, 2024, Site tour");
    fireEvent.click(marked);
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("reads an ordinary day by its date alone, open as it was", () => {
    render(<Calendar month={JANUARY} dayState={dayState} />);
    expect(day("9").getAttribute("aria-label")).toBe("Tuesday, January 9, 2024");
    expect(day("9").getAttribute("aria-disabled")).toBeNull();
  });

  it("says each reason once under the month, with the days it speaks of", () => {
    const { container, rerender } = render(<Calendar month={JANUARY} dayState={dayState} />);
    const lines = () => [...container.querySelectorAll('[data-slot="calendar-legend"] li')].map((li) => li.textContent);
    expect(lines()).toEqual(["1 New Year's Day", "7, 14, 21 … Closed on Sundays", "10 Site tour"]);
    rerender(<Calendar month={JANUARY} dayState={dayState} locale="ja" />);
    expect(lines()[1]).toBe("7\u300114\u300121 \u2026 Closed on Sundays");
    rerender(<Calendar month={new Date(2024, 1, 1)} dayState={dayState} />);
    expect(lines()).toEqual([]);
  });

  it("starts and ends no range on a closed day, and lets a range pass over one", () => {
    const onSelectRange = vi.fn();
    render(<Calendar mode="range" month={JANUARY} onSelectRange={onSelectRange} dayState={dayState} />);
    fireEvent.click(day("7"));
    expect(onSelectRange).not.toHaveBeenCalled();
    fireEvent.click(day("5"));
    fireEvent.click(day("9"));
    expect(onSelectRange).toHaveBeenLastCalledWith({ from: new Date(2024, 0, 5), to: new Date(2024, 0, 9) });
  });
});

describe("the arrow keys of a calendar", () => {
  const press = (key: string, init = {}) => fireEvent.keyDown(document.activeElement as Element, { key, ...init });
  const focused = () => document.activeElement?.getAttribute("aria-label");

  it("move the focus by a day and by a week, into another month too, and choose nothing", () => {
    const onSelect = vi.fn();
    render(<Calendar selected={new Date(2024, 0, 3)} onSelect={onSelect} />);
    screen.getByText("3").focus();
    press("ArrowRight");
    expect(focused()).toBe("Thursday, January 4, 2024");
    press("ArrowUp");
    expect(focused()).toBe("Thursday, December 28, 2023");
    press("ArrowDown");
    press("ArrowLeft");
    expect(focused()).toBe("Wednesday, January 3, 2024");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("stop at the bounds, and reach a closed day for its reason to be read", () => {
    render(<Calendar selected={new Date(2024, 0, 9)} minDate={new Date(2024, 0, 8)} dayState={(date) => (date.getDate() === 8 ? { disabled: true, reason: "Closed" } : undefined)} />);
    screen.getByText("9").focus();
    press("ArrowLeft");
    expect(focused()).toBe("Monday, January 8, 2024, Closed");
    press("ArrowLeft");
    press("ArrowUp");
    expect(focused()).toBe("Monday, January 8, 2024, Closed");
  });

  it("leave a shortcut of the browser alone", () => {
    render(<Calendar selected={new Date(2024, 0, 9)} />);
    screen.getByText("9").focus();
    expect(press("ArrowLeft", { altKey: true })).toBe(true);
    expect(focused()).toBe("Tuesday, January 9, 2024");
  });
});

describe("the page keys, Home and End of a calendar", () => {
  const press = (key: string, init = {}) => fireEvent.keyDown(document.activeElement as Element, { key, ...init });
  const focused = () => document.activeElement?.getAttribute("aria-label");

  it("go to the month before and after, to its last day where it is shorter, and choose nothing", () => {
    const onSelect = vi.fn();
    render(<Calendar selected={new Date(2024, 0, 31)} onSelect={onSelect} />);
    screen.getByText("31").focus();
    press("PageDown");
    expect(focused()).toBe("Thursday, February 29, 2024");
    press("PageUp");
    press("PageUp");
    expect(focused()).toBe("Friday, December 29, 2023");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("go to the ends of the week's row, over the edge of the month too", () => {
    render(<Calendar selected={new Date(2024, 0, 17)} />);
    screen.getByText("17").focus();
    press("End");
    expect(focused()).toBe("Saturday, January 20, 2024");
    press("End");
    expect(focused()).toBe("Saturday, January 20, 2024");
    press("Home");
    expect(focused()).toBe("Sunday, January 14, 2024");
    screen.getByText("3").focus();
    press("Home");
    expect(focused()).toBe("Sunday, December 31, 2023");
  });

  it("go as far as the bounds, and turn no month that holds no open day", () => {
    render(<Calendar selected={new Date(2024, 1, 7)} minDate={new Date(2024, 0, 10)} maxDate={new Date(2024, 1, 8)} />);
    screen.getByText("7").focus();
    press("End");
    expect(focused()).toBe("Thursday, February 8, 2024");
    press("PageUp");
    expect(focused()).toBe("Wednesday, January 10, 2024");
    // Taken at the bound as well, so that nothing scrolls under the day.
    expect(press("PageUp")).toBe(false);
    press("Home");
    expect(focused()).toBe("Wednesday, January 10, 2024");
  });

  it("move between two months side by side before they turn them", () => {
    const onMonthChange = vi.fn();
    render(<Calendar mode="range" numberOfMonths={2} month={new Date(2024, 0, 1)} onMonthChange={onMonthChange} selectedRange={{ from: new Date(2024, 0, 17), to: undefined }} />);
    screen.getAllByText("17")[0]!.focus();
    press("PageDown");
    expect(focused()).toBe("Saturday, February 17, 2024");
    expect(onMonthChange).not.toHaveBeenCalled();
    press("PageDown");
    expect(onMonthChange.mock.calls[0]?.[0]).toEqual(new Date(2024, 1, 1));
  });

  it("leave a shortcut of the browser alone", () => {
    render(<Calendar selected={new Date(2024, 0, 9)} />);
    screen.getByText("9").focus();
    expect(press("PageDown", { ctrlKey: true })).toBe(true);
    expect(focused()).toBe("Tuesday, January 9, 2024");
  });
});

describe("the one day of a calendar in the Tab order", () => {
  const JANUARY = new Date(2024, 0, 1);
  const stops = () => [...document.querySelectorAll('[data-slot="calendar-day"][tabindex="0"]')].map((day) => day.getAttribute("aria-label"));

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is the chosen one, else today, else the first that can be pressed", () => {
    vi.useFakeTimers({ now: new Date(2024, 0, 20, 9), toFake: ["Date"] });
    const { rerender } = render(<Calendar month={JANUARY} selected={new Date(2024, 0, 9, 14, 30)} />);
    expect(stops()).toEqual(["Tuesday, January 9, 2024"]);
    rerender(<Calendar month={JANUARY} />);
    expect(stops()).toEqual(["Saturday, January 20, 2024"]);
    rerender(<Calendar month={new Date(2024, 2, 1)} selected={new Date(2024, 0, 9)} />);
    expect(stops()).toEqual(["Friday, March 1, 2024"]);
    rerender(<Calendar month={new Date(2024, 2, 1)} minDate={new Date(2024, 2, 5)} dayState={(date) => (date.getDate() < 7 ? { disabled: true, reason: "Closed" } : undefined)} />);
    expect(stops()).toEqual(["Thursday, March 7, 2024"]);
    // Every day closed: the reasons are still to be read.
    rerender(<Calendar month={new Date(2024, 2, 1)} dayState={() => ({ disabled: true, reason: "Closed" })} />);
    expect(stops()).toEqual(["Friday, March 1, 2024, Closed"]);
  });

  it("passes over a chosen day out of the bounds, which takes no focus", () => {
    render(<Calendar month={JANUARY} selected={new Date(2024, 0, 3)} minDate={new Date(2024, 0, 10)} />);
    expect(stops()).toEqual(["Wednesday, January 10, 2024"]);
  });

  it("moves with the focus, and goes back to a new choice", () => {
    const { rerender } = render(<Calendar month={JANUARY} selected={new Date(2024, 0, 9)} />);
    fireEvent.focus(screen.getByText("9"));
    fireEvent.keyDown(screen.getByText("9"), { key: "ArrowDown" });
    expect(stops()).toEqual(["Tuesday, January 16, 2024"]);
    rerender(<Calendar month={JANUARY} selected={new Date(2024, 0, 25)} />);
    expect(stops()).toEqual(["Thursday, January 25, 2024"]);
  });

  it("is one over two months, and the end of a range that was just chosen there", () => {
    const { rerender } = render(<Calendar mode="range" numberOfMonths={2} month={JANUARY} selectedRange={{ from: new Date(2024, 0, 30), to: undefined }} />);
    expect(stops()).toEqual(["Tuesday, January 30, 2024"]);
    screen.getAllByText("5")[1]!.focus();
    rerender(<Calendar mode="range" numberOfMonths={2} month={JANUARY} selectedRange={{ from: new Date(2024, 0, 30), to: new Date(2024, 1, 5) }} />);
    expect(stops()).toEqual(["Monday, February 5, 2024"]);
    // The month after the start still opens on a day of the range.
    rerender(<Calendar mode="range" month={new Date(2024, 1, 1)} selectedRange={{ from: new Date(2024, 0, 30), to: new Date(2024, 1, 3) }} />);
    expect(stops()).toHaveLength(1);
  });

  it("stays on the day pressed in a week, though the choice is its whole week", () => {
    const week = { from: new Date(2024, 0, 15), to: new Date(2024, 0, 21) };
    const { rerender } = render(<Calendar mode="week" month={JANUARY} />);
    screen.getByText("17").focus();
    rerender(<Calendar mode="week" month={JANUARY} selectedRange={week} />);
    expect(stops()).toEqual(["Wednesday, January 17, 2024"]);
    cleanup();
    render(<Calendar mode="week" month={JANUARY} selectedRange={week} />);
    expect(stops()).toEqual(["Monday, January 15, 2024"]);
  });
});

describe("the way out of the bounds of a calendar", () => {
  const button = (name: string) => screen.getByLabelText(name) as HTMLButtonElement;

  it("stops at the month of a bound, and keeps the focus that took it there", () => {
    render(<Calendar selected={new Date(2024, 1, 9)} minDate={new Date(2024, 0, 31)} maxDate={new Date(2024, 2, 1)} />);
    const back = button("date.previousMonth");
    back.focus();
    expect(back.getAttribute("aria-disabled")).toBeNull();
    fireEvent.click(back);
    expect(screen.getByText("January 2024")).toBeDefined();
    expect(back.getAttribute("aria-disabled")).toBe("true");
    expect(back.disabled).toBe(false);
    expect(document.activeElement).toBe(back);
    fireEvent.click(back);
    expect(screen.getByText("January 2024")).toBeDefined();
    fireEvent.click(button("date.nextMonth"));
    fireEvent.click(button("date.nextMonth"));
    expect(screen.getByText("March 2024")).toBeDefined();
    expect(button("date.nextMonth").getAttribute("aria-disabled")).toBe("true");
  });

  it("counts from the outer month where two stand side by side", () => {
    render(<Calendar numberOfMonths={2} month={new Date(2024, 0, 1)} maxDate={new Date(2024, 1, 20)} />);
    expect(button("date.nextMonth").getAttribute("aria-disabled")).toBe("true");
    expect(button("date.previousMonth").getAttribute("aria-disabled")).toBeNull();
  });

  it("leads back to the bounds from a month outside them", () => {
    render(<Calendar month={new Date(2020, 0, 1)} minDate={new Date(2024, 0, 10)} maxDate={new Date(2024, 1, 20)} />);
    expect(button("date.previousMonth").getAttribute("aria-disabled")).toBe("true");
    expect(button("date.nextMonth").getAttribute("aria-disabled")).toBeNull();
  });

  it("stops at the year of a bound where months are picked", () => {
    render(<Calendar mode="month" month={new Date(2024, 5, 1)} minDate={new Date(2023, 11, 31)} maxDate={new Date(2024, 11, 1)} />);
    expect(button("date.nextYear").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(button("date.nextYear"));
    expect(screen.getByText("2024")).toBeDefined();
    expect(button("date.previousYear").getAttribute("aria-disabled")).toBeNull();
  });
});

describe("Calendar, the day that is today", () => {
  const marked = () => [...document.querySelectorAll('[aria-current="date"]')].map((day) => day.getAttribute("aria-label"));

  afterEach(() => {
    vi.useRealTimers();
  });

  // The same moment is another day in each, so one of them is not the day of this machine.
  it.each([
    ["Asia/Seoul", "Friday, December 25, 2026"],
    ["America/New_York", "Thursday, December 24, 2026"],
  ])("is the day it is in the application's zone (%s)", (zone, day) => {
    vi.useFakeTimers({ now: new Date("2026-12-24T20:30:00Z"), toFake: ["Date"] });
    render(<DisplayZoneProvider zone={zone}><Calendar /></DisplayZoneProvider>);
    expect(marked()).toEqual([day]);
  });

  it("is the one it is given", () => {
    render(<Calendar today={new Date(2024, 0, 31)} />);
    expect(marked()).toEqual(["Wednesday, January 31, 2024"]);
  });

  it("is the application's in a field of a day, and the browser's in one that holds a time without a zone", () => {
    const now = new Date("2026-12-24T20:30:00Z");
    vi.useFakeTimers({ now, toFake: ["Date"] });
    const named = (day: Date) => new Intl.DateTimeFormat("en", { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(day);
    for (const zone of ["Asia/Seoul", "America/New_York"]) {
      const { unmount } = render(<DisplayZoneProvider zone={zone}><DatePicker value={undefined} onChange={() => {}} open /></DisplayZoneProvider>);
      expect(marked()).toEqual([zone === "Asia/Seoul" ? "Friday, December 25, 2026" : "Thursday, December 24, 2026"]);
      unmount();
      const timed = render(<DisplayZoneProvider zone={zone}><DatePicker value={undefined} onChange={() => {}} open showTime /></DisplayZoneProvider>);
      expect(marked()).toEqual([named(now)]);
      timed.unmount();
    }
  });
});
