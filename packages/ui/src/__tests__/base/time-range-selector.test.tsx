// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import React, { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("react-apexcharts", () => ({
  default: ({ width, series }: { width?: number | string; series: { data: { y: number }[] }[] }) => (
    <div data-testid="apex-chart" data-width={width} data-bars={series[0]?.data.map((one) => one.y).join(",")} />
  ),
}));

vi.mock("../../base/charts/apexcharts/use-chart-theme", () => ({
  useChartTheme: () => ({
    foreground: "#09090b",
    mutedForeground: "#71717a",
    border: "#e4e4e7",
    borderLight: "rgba(0,0,0,0.12)",
    background: "#ffffff",
    muted: "#f4f4f5",
    primary: "#18181b",
    ring: "#a1a1aa",
    fontFamily: "inherit",
    tooltipTheme: "light" as const,
  }),
  hideGridRect: vi.fn(),
  toHex6: (c: string) => c,
}));

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
    locale: "en",
    exists: () => true,
  }),
}));

import { TimeRangeSelector } from "../../base/inputs/time-range-selector";
import { DateTimeInput, TimeLabels } from "../../base/inputs/time-range-selector/components";
import type { TimeRange } from "../../base/inputs/time-range-selector/types";

afterEach(cleanup);

const fetchCounts = async (_from: Date, _to: Date, buckets: number) => Array.from({ length: buckets }, () => 0);

function Controlled({
  initial,
  clearable = false,
  onClear,
}: {
  initial: TimeRange | null;
  clearable?: boolean;
  onClear?: () => void;
}) {
  const [value, setValue] = useState<TimeRange | null>(initial);
  return (
    <TimeRangeSelector
      value={value}
      onChange={(next) => setValue({ from: next.from, to: next.to })}
      onClear={
        clearable
          ? () => {
              onClear?.();
              setValue(null);
            }
          : undefined
      }
      fetchCounts={fetchCounts}
    />
  );
}

const pressedPresets = () => screen.queryAllByRole("button").filter((b) => b.getAttribute("aria-pressed") === "true");
// The selected range, written in the calendar button; absent while nothing is selected.
const rangeBadge = () => document.querySelector('[data-slot="time-range-range-button"] .truncate');

describe("TimeRangeSelector with nothing selected", () => {
  it("lights no preset and writes no range label for a null value", () => {
    render(<Controlled initial={null} />);
    expect(screen.getAllByRole("button").some((b) => b.getAttribute("aria-pressed") !== null)).toBe(true);
    expect(pressedPresets()).toHaveLength(0);
    expect(rangeBadge()).toBeNull();
  });

  it("lights the pressed preset and writes its window once a preset is chosen", () => {
    render(<Controlled initial={null} />);
    fireEvent.click(screen.getByRole("button", { name: "7d" }));
    const pressed = pressedPresets();
    expect(pressed).toHaveLength(1);
    expect(pressed[0]?.textContent).toBe("7d");
    expect(rangeBadge()?.textContent ?? "").not.toBe("");
  });

  it("lights the default preset for a committed value", () => {
    const to = new Date(2026, 10, 9);
    const from = new Date(to.getTime() - 24 * 60 * 60 * 1000);
    render(<Controlled initial={{ from, to }} />);
    const pressed = pressedPresets();
    expect(pressed).toHaveLength(1);
    expect(pressed[0]?.textContent).toBe("1d");
    expect(rangeBadge()).not.toBeNull();
  });

  it("returns to unselected when the parent clears the value", () => {
    const to = new Date(2026, 10, 9);
    const from = new Date(to.getTime() - 24 * 60 * 60 * 1000);
    const props = { onChange: vi.fn(), fetchCounts };
    const view = render(<TimeRangeSelector {...props} value={{ from, to }} />);
    expect(pressedPresets()).toHaveLength(1);
    view.rerender(<TimeRangeSelector {...props} value={null} />);
    expect(pressedPresets()).toHaveLength(0);
    expect(rangeBadge()).toBeNull();
  });
});

const POPULATED: TimeRange = { from: new Date(2026, 10, 8), to: new Date(2026, 10, 9) };
const preset = (label: string) => screen.getByRole("button", { name: label });

describe("TimeRangeSelector clearing", () => {
  it("lights a preset on the first press and clears it on the second, when the host answers onClear", () => {
    const onClear = vi.fn();
    render(<Controlled initial={null} clearable onClear={onClear} />);
    fireEvent.click(preset("1d"));
    expect(pressedPresets().map((b) => b.textContent)).toEqual(["1d"]);
    expect(onClear).not.toHaveBeenCalled();
    fireEvent.click(preset("1d"));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(pressedPresets()).toHaveLength(0);
    expect(rangeBadge()).toBeNull();
    // Pressed once more it selects again: the toggle is a toggle both ways.
    fireEvent.click(preset("1d"));
    expect(pressedPresets().map((b) => b.textContent)).toEqual(["1d"]);
  });

  it("selects another preset instead of clearing when a different one is pressed", () => {
    const onClear = vi.fn();
    render(<Controlled initial={null} clearable onClear={onClear} />);
    fireEvent.click(preset("1d"));
    fireEvent.click(preset("7d"));
    expect(onClear).not.toHaveBeenCalled();
    expect(pressedPresets().map((b) => b.textContent)).toEqual(["7d"]);
  });

  it("selects the same window again on a second press when the host gives no onClear", () => {
    const onChange = vi.fn();
    const view = render(<TimeRangeSelector value={null} onChange={onChange} fetchCounts={fetchCounts} />);
    fireEvent.click(preset("1d"));
    expect(onChange).toHaveBeenCalledTimes(1);
    view.rerender(<TimeRangeSelector value={POPULATED} onChange={onChange} fetchCounts={fetchCounts} />);
    fireEvent.click(preset("1d"));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("clears through the clear action beside a partial selection", () => {
    const onClear = vi.fn();
    const from = new Date(2026, 10, 8, 3);
    const to = new Date(2026, 10, 8, 5);
    render(<Controlled initial={{ from, to }} clearable onClear={onClear} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(rangeBadge()).toBeNull();
  });

  it("clears on Escape over the strip, and does nothing there while nothing is selected", () => {
    const onClear = vi.fn();
    const onChange = vi.fn();
    const view = render(<TimeRangeSelector value={null} onChange={onChange} onClear={onClear} fetchCounts={fetchCounts} />);
    fireEvent.keyDown(screen.getByRole("group"), { key: "Escape" });
    expect(onClear).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    view.rerender(<TimeRangeSelector value={POPULATED} onChange={onChange} onClear={onClear} fetchCounts={fetchCounts} />);
    fireEvent.keyDown(screen.getByRole("group"), { key: "Escape" });
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("clears the selection with the small 「×」 after the narrow bar's preset menu, drawn only while a window is lit", () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        cb: ResizeObserverCallback;
        constructor(cb: ResizeObserverCallback) {
          this.cb = cb;
        }
        observe() {
          this.cb([{ contentRect: { width: 100 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      const onClear = vi.fn();
      const view = render(<TimeRangeSelector value={null} onChange={vi.fn()} onClear={onClear} fetchCounts={fetchCounts} />);
      expect(view.container.querySelector('[data-slot="time-range-clear"]')).toBeNull();
      view.rerender(<TimeRangeSelector value={POPULATED} onChange={vi.fn()} onClear={onClear} fetchCounts={fetchCounts} />);
      fireEvent.click(view.container.querySelector('[data-slot="time-range-clear"]')!);
      expect(onClear).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("TimeRangeSelector assistive summary", () => {
  const liveRegions = () => document.querySelectorAll("[aria-live]");

  it("renders no live region and no count while nothing is selected", () => {
    render(<Controlled initial={null} />);
    expect(liveRegions()).toHaveLength(0);
    expect(screen.getByRole("group").getAttribute("aria-label") ?? "").not.toContain("·");
  });

  it("renders the range in one live region for a selection, and its count once it was answered", async () => {
    render(<Controlled initial={POPULATED} />);
    const regions = liveRegions();
    expect(regions).toHaveLength(1);
    expect(regions[0]?.textContent).not.toContain("·");
    await act(async () => undefined);
    expect(regions[0]?.textContent).toMatch(/·\s*0$/);
    expect(screen.getByRole("group").getAttribute("aria-label")).toBe(regions[0]?.textContent);
  });

  it("drops the live region again when the selection is cleared", () => {
    render(<Controlled initial={POPULATED} clearable />);
    expect(liveRegions()).toHaveLength(1);
    fireEvent.click(preset("1d"));
    expect(liveRegions()).toHaveLength(0);
  });
});

describe("TimeLabels", () => {
  function renderAt(width: number, count: number) {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        cb: ResizeObserverCallback;
        constructor(cb: ResizeObserverCallback) {
          this.cb = cb;
        }
        observe() {
          this.cb([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const labels = Array.from({ length: count }, (_, i) => ({ pct: i / (count - 1), text: `L${i}` }));
    const view = render(<TimeLabels labels={labels} />);
    const texts = Array.from(view.container.querySelectorAll("span")).map((s) => s.textContent);
    vi.unstubAllGlobals();
    return texts;
  }

  it("drops the kept label before the last when the two would touch", () => {
    // Eight labels over 250px keep every second one; L6 sits 35px from L7, closer than a label needs.
    expect(renderAt(250, 8)).toEqual(["L0", "L2", "L4", "L7"]);
  });

  it("keeps the label before the last when there is room for both", () => {
    // Eight labels over 600px keep every one; neighbours are 85px apart.
    expect(renderAt(600, 8)).toEqual(["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7"]);
  });
});

describe("TimeRangeSelector narrow bar", () => {
  function renderNarrow(value: TimeRange | null) {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        cb: ResizeObserverCallback;
        constructor(cb: ResizeObserverCallback) {
          this.cb = cb;
        }
        observe() {
          this.cb([{ contentRect: { width: 343 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    return render(<TimeRangeSelector value={value} onChange={vi.fn()} fetchCounts={fetchCounts} />);
  }

  it("names the selected range on the calendar button, set with Now, the preset menu at the end of the line", () => {
    try {
      const view = renderNarrow(POPULATED);
      const controls = view.container.querySelector('[data-slot="time-range-controls"]')!;
      expect(controls.getAttribute("data-layout")).toBe("compact");
      const calendar = controls.querySelector('[data-slot="time-range-range-button"]')!;
      expect(calendar.getAttribute("data-filled")).toBe("true");
      expect(calendar.textContent).toMatch(/\d/);
      // The selection's own actions are the wide bar's; the narrow one keeps them in its menu.
      expect(controls.querySelector('[data-kind="expand"]')).toBeNull();
      expect(controls.querySelector("select")).toBeNull();
      // The calendar and Now are one set, the preset menu at the end.
      expect(Array.from(controls.querySelectorAll("button")).map((b) => b.getAttribute("data-slot") + ":" + (b.getAttribute("data-kind") ?? ""))).toEqual([
        "time-range-range-button:",
        "time-range-action:now",
        "time-range-preset-trigger:",
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("draws the calendar as its glyph alone while nothing is selected", () => {
    try {
      const view = renderNarrow(null);
      const calendar = view.container.querySelector('[data-slot="time-range-range-button"]')!;
      expect(calendar.getAttribute("data-filled")).toBe("false");
      expect(calendar.textContent).toBe("");
      expect(screen.getByRole("button", { name: "Range" })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("TimeRangeSelector custom window", () => {
  it("draws no custom chip: a window no preset names lights none, and the 「×」 clears it", () => {
    const onClear = vi.fn();
    // A one-hour window inside a day that no preset is: the selector reads it as custom.
    const custom: TimeRange = { from: new Date(2026, 10, 8, 9), to: new Date(2026, 10, 8, 10, 30) };
    const view = render(<TimeRangeSelector value={custom} onChange={vi.fn()} onClear={onClear} fetchCounts={fetchCounts} />);
    expect(view.container.querySelector('[data-slot="time-range-custom-chip"]')).toBeNull();
    fireEvent.click(view.container.querySelector('[data-slot="time-range-clear"]')!);
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});

describe("the strip's bars", () => {
  it("take the width of their box and follow it, whatever the page missed while it was hidden", () => {
    let grow: (width: number) => void = () => undefined;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        private readonly cb: ResizeObserverCallback;
        constructor(cb: ResizeObserverCallback) {
          this.cb = cb;
        }
        observe(target: Element) {
          if (!target.querySelector('[data-testid="apex-chart"]')) return;
          grow = (width) => this.cb([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      render(<TimeRangeSelector value={null} onChange={vi.fn()} fetchCounts={fetchCounts} />);
      const bars = () => screen.getByTestId("apex-chart");
      // Nothing is laid out here, so the first width is the chart's own.
      expect(bars().dataset.width).toBe("100%");
      act(() => grow(1125));
      act(() => grow(885.4));
      expect(bars().dataset.width).toBe("885");
      expect(bars().parentElement?.className).toContain("overflow-clip");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("the counts of another window", () => {
  /** A read answered by hand, in the order it was asked. */
  function heldReads() {
    const asked: { buckets: number; answer: (counts: number[]) => Promise<void>; fail: () => Promise<void> }[] = [];
    const read = (_from: Date, _to: Date, buckets: number) =>
      new Promise<number[]>((resolve, reject) => {
        asked.push({
          buckets,
          answer: (counts) => act(async () => resolve(counts)),
          fail: () => act(async () => reject(new Error("read failed"))),
        });
      });
    return { asked, read };
  }
  const bars = () => (screen.getByTestId("apex-chart").dataset.bars ?? "").split(",").map(Number);
  const skeleton = () => document.querySelector('[data-slot="time-range-heatmap"] [data-slot="skeleton"]');
  const strip = () => screen.getByRole("group");
  const filled = (n: number) => Array.from({ length: n }, (_, at) => at + 1);
  const failure = () => document.querySelector('[data-slot="time-range-error"]');

  it("are never drawn under the window on screen: the strip draws its placeholder until the answer", async () => {
    const { asked, read } = heldReads();
    render(<TimeRangeSelector value={null} onChange={vi.fn()} fetchCounts={read} />);
    expect(skeleton()).not.toBeNull();
    await asked[0]!.answer(filled(24));
    expect(bars()).toEqual(filled(24));
    expect(skeleton()).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "1mo" }));
    expect(asked).toHaveLength(2);
    expect(bars()).toHaveLength(asked[1]!.buckets);
    expect(bars().every((count) => count === 0)).toBe(true);
    expect(skeleton()).not.toBeNull();
    expect(strip().getAttribute("aria-busy")).toBe("true");

    await asked[1]!.answer(filled(asked[1]!.buckets));
    expect(bars()).toEqual(filled(asked[1]!.buckets));
    expect(skeleton()).toBeNull();
    expect(strip().getAttribute("aria-busy")).toBe("false");
  });

  it("are dropped for a window of the same number of slices too", async () => {
    const { asked, read } = heldReads();
    render(<TimeRangeSelector value={null} onChange={vi.fn()} fetchCounts={read} />);
    await asked[0]!.answer(filled(24));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(asked[1]!.buckets).toBe(24);
    expect(bars().every((count) => count === 0)).toBe(true);
    expect(skeleton()).not.toBeNull();
  });

  it("stay, dimmed, while the same window is read again under other filters", async () => {
    const first = heldReads();
    const second = heldReads();
    const { rerender } = render(<TimeRangeSelector value={null} onChange={vi.fn()} fetchCounts={first.read} />);
    await first.asked[0]!.answer(filled(24));
    rerender(<TimeRangeSelector value={null} onChange={vi.fn()} fetchCounts={second.read} />);
    expect(bars()).toEqual(filled(24));
    expect(skeleton()).toBeNull();
    expect(strip().dataset.loading).toBe("true");
    await second.asked[0]!.answer(filled(24).reverse());
    expect(bars()).toEqual(filled(24).reverse());
    expect(strip().dataset.loading).toBe("false");
  });

  it("are told as not read where the read failed, and read again by the button, which leaves the focus on the strip", async () => {
    const { asked, read } = heldReads();
    render(<TimeRangeSelector value={POPULATED} onChange={vi.fn()} fetchCounts={read} />);
    await asked[0]!.fail();
    expect(failure()?.textContent).toContain("Counts could not be loaded");
    expect(failure()?.getAttribute("role")).toBe("status");
    // A zero would say that the range holds nothing.
    expect(strip().getAttribute("aria-label")).not.toContain("·");
    const retry = screen.getByRole("button", { name: "Retry" });
    retry.focus();
    fireEvent.click(retry);
    expect(failure()).toBeNull();
    expect(skeleton()).not.toBeNull();
    expect(document.activeElement).toBe(strip());
    await asked[1]!.answer(filled(24));
    expect(bars()).toEqual(filled(24));
  });

  it("take the failure of a window with it when another one is opened", async () => {
    const { asked, read } = heldReads();
    render(<TimeRangeSelector value={null} onChange={vi.fn()} fetchCounts={read} />);
    await asked[0]!.fail();
    fireEvent.click(screen.getByRole("button", { name: "7d" }));
    expect(failure()).toBeNull();
    expect(skeleton()).not.toBeNull();
  });

  it("leave a slice nobody counted without a number in the tip over it", async () => {
    render(<TimeRangeSelector value={null} onChange={vi.fn()} fetchCounts={async () => []} />);
    await act(async () => undefined);
    vi.spyOn(strip(), "getBoundingClientRect").mockReturnValue({ left: 0, width: 240, top: 0, height: 20, right: 240, bottom: 20, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerMove(strip(), { clientX: 100, clientY: 10, pointerType: "mouse" });
    const tip = document.querySelector('[data-slot="time-range-tooltip"]');
    expect(tip?.textContent).toMatch(/\d/);
    expect(tip?.textContent).not.toContain("—");
  });
});

describe("the clock boxes of the calendar", () => {
  it("take 14 digit by digit, and take no hour or minute a clock does not show", () => {
    const changed = vi.fn();
    function Held() {
      const [value, setValue] = useState(new Date(2026, 11, 24, 9, 30));
      return <DateTimeInput label="From" value={value} onChange={(next) => { setValue(next); changed(next); }} />;
    }
    render(<Held />);
    const hour = screen.getByRole("textbox", { name: "From date.hour" }) as HTMLInputElement;
    fireEvent.change(hour, { target: { value: "1" } });
    expect(hour.value).toBe("1");
    fireEvent.change(hour, { target: { value: `${hour.value}4` } });
    expect(changed.mock.lastCall?.[0].getHours()).toBe(14);
    fireEvent.change(hour, { target: { value: "27" } });
    expect(hour.value).toBe("14");
    fireEvent.blur(hour);
    const minute = screen.getByRole("textbox", { name: "From date.minute" }) as HTMLInputElement;
    fireEvent.change(minute, { target: { value: "75" } });
    expect(minute.value).toBe("30");
    expect(changed.mock.lastCall?.[0].getMinutes()).toBe(30);
  });
});
