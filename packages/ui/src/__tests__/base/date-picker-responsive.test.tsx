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

import { DatePicker } from "../../base/inputs/date-picker";
import { DateRangePicker } from "../../base/inputs/date-range-picker";

// First popover/dialog mount pays one-time Radix/jsdom initialization cost
vi.setConfig({ testTimeout: 20_000 });

const originalMatchMedia = window.matchMedia;

/** Force the mobile (max-width) media query to a fixed result for the next render. */
function setMobile(mobile: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: mobile && query.includes("max-width"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function openTrigger(container: HTMLElement) {
  fireEvent.click(container.querySelector("button") as HTMLButtonElement);
}

/** The dialog overlay is unique to the mobile (modal-dialog) branch. */
function hasDialogOverlay(): boolean {
  return document.body.querySelector('[data-slot="dialog-overlay"]') != null;
}

afterEach(() => {
  cleanup();
  window.matchMedia = originalMatchMedia;
});

describe("a window too low for a calendar under its field", () => {
  it("opens it as a dialog, however wide the window is", () => {
    // 844x390, a phone on its side.
    window.matchMedia = ((query: string) => ({
      matches: query.split(",").some((part) => /max-width: (\d+)/.test(part) ? Number(RegExp.$1) >= 844 : /max-height: (\d+)/.test(part) && Number(RegExp.$1) >= 390),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    const { container } = render(<DatePicker value={new Date(2026, 11, 24)} onChange={vi.fn()} />);
    openTrigger(container);
    expect(hasDialogOverlay()).toBe(true);
  });
});

describe("the year and month boxes over a calendar", () => {
  it("are named by what they pick, in a single picker and over both months of a range", () => {
    setMobile(false);
    const single = render(<DatePicker value={new Date(2026, 11, 24)} onChange={vi.fn()} />);
    openTrigger(single.container);
    expect(screen.getAllByRole("combobox").map((box) => box.getAttribute("aria-label")).sort()).toEqual(["date.selectMonth", "date.selectYear"]);
    single.unmount();
    const range = render(<DateRangePicker value={{ from: new Date(2026, 11, 1), to: new Date(2026, 11, 24) }} onChange={vi.fn()} />);
    openTrigger(range.container);
    expect(screen.getAllByRole("combobox", { name: "date.selectYear" })).toHaveLength(2);
    expect(screen.getAllByRole("combobox", { name: "date.selectMonth" })).toHaveLength(2);
  });
});

describe("date pickers — responsive overlay", () => {
  it("DatePicker opens a centered dialog on mobile", () => {
    setMobile(true);
    const { container } = render(<DatePicker value={undefined} onChange={vi.fn()} />);
    openTrigger(container);
    expect(hasDialogOverlay()).toBe(true);
    expect(screen.getByLabelText("date.previousMonth")).toBeDefined();
  });

  it("DatePicker opens an anchored popover (no dialog overlay) on desktop", () => {
    setMobile(false);
    const { container } = render(<DatePicker value={undefined} onChange={vi.fn()} />);
    openTrigger(container);
    expect(hasDialogOverlay()).toBe(false);
    expect(screen.getByLabelText("date.previousMonth")).toBeDefined();
  });

  it("DateRangePicker collapses to a single month inside a dialog on mobile", () => {
    setMobile(true);
    const { container } = render(
      <DateRangePicker
        value={{ from: undefined, to: undefined }}
        onChange={vi.fn()}
        numberOfMonths={2}
      />,
    );
    openTrigger(container);
    expect(hasDialogOverlay()).toBe(true);
    // One visible calendar → a single month/year select pair
    expect(screen.getAllByRole("combobox").length).toBe(2);
  });

  it("DateRangePicker keeps two months in a popover on desktop", () => {
    setMobile(false);
    const { container } = render(
      <DateRangePicker
        value={{ from: undefined, to: undefined }}
        onChange={vi.fn()}
        numberOfMonths={2}
      />,
    );
    openTrigger(container);
    expect(hasDialogOverlay()).toBe(false);
    expect(screen.getAllByRole("combobox").length).toBe(4);
  });
});

describe("where the focus starts in a calendar that was opened", () => {
  const focused = () => document.activeElement?.getAttribute("aria-label");

  it.each([["a popover", false], ["a phone's dialog", true]])("is the chosen day of a day, of a day and a time, and of a range, in %s", (_name, mobile) => {
    setMobile(mobile);
    const pickers = [
      <DatePicker key="day" value={new Date(2024, 0, 27)} onChange={vi.fn()} />,
      <DatePicker key="time" value={new Date(2024, 0, 27, 14, 30)} onChange={vi.fn()} showTime />,
      <DateRangePicker key="range" value={{ from: new Date(2024, 0, 27), to: new Date(2024, 1, 2) }} onChange={vi.fn()} />,
    ];
    for (const picker of pickers) {
      const { container } = render(picker);
      openTrigger(container);
      expect(focused()).toBe("Saturday, January 27, 2024");
      expect(document.querySelectorAll('[data-slot="calendar-day"][tabindex="0"]')).toHaveLength(1);
      cleanup();
    }
  });

  it("is today where nothing is chosen, and the day a draft moved to by \"Now\" takes the place back", () => {
    setMobile(false);
    const { container } = render(<DatePicker value={undefined} onChange={vi.fn()} showTime />);
    openTrigger(container);
    const today = document.activeElement;
    expect(today?.getAttribute("aria-current")).toBe("date");
    fireEvent.keyDown(today as Element, { key: "PageDown" });
    expect(document.activeElement?.getAttribute("aria-current")).toBeNull();
    fireEvent.click(screen.getByText("date.now"));
    expect(document.querySelector('[data-slot="calendar-day"][tabindex="0"]')?.getAttribute("aria-current")).toBe("date");
  });
});

describe("the months a day picker leads to", () => {
  it("end at the ones that hold a day to press, by the buttons over it as well", () => {
    setMobile(false);
    const { container } = render(<DatePicker value={new Date(2026, 11, 27)} onChange={vi.fn()} minDate={new Date(2026, 11, 25)} maxDate={new Date(2027, 0, 8)} />);
    openTrigger(container);
    const [back, on] = ["date.previousMonth", "date.nextMonth"].map((name) => screen.getByLabelText(name) as HTMLButtonElement);
    expect(back?.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(back as Element);
    expect(screen.getByLabelText("Friday, December 25, 2026")).toBeDefined();
    on?.focus();
    fireEvent.click(on as Element);
    expect(screen.getByLabelText("Friday, January 8, 2027")).toBeDefined();
    expect(on?.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(on);
    expect(back?.getAttribute("aria-disabled")).toBeNull();
  });

  it("keep a day whose bound carries a time, where the time is picked too", () => {
    setMobile(false);
    const { container } = render(<DatePicker value={new Date(2027, 0, 4, 9)} onChange={vi.fn()} showTime minDate={new Date(2026, 11, 31, 10, 30)} />);
    openTrigger(container);
    const back = screen.getByLabelText("date.previousMonth");
    expect(back.getAttribute("aria-disabled")).toBeNull();
    fireEvent.click(back);
    expect(back.getAttribute("aria-disabled")).toBe("true");
  });
});
