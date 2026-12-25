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
