// @vitest-environment jsdom
// The bars of the time strip against the chart library's own React wrapper, which is what decides
// whether a new width reaches the chart.
import { act, cleanup, render } from "@testing-library/react";
import ApexCharts from "apexcharts/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HeatmapCanvas } from "../../base/inputs/time-range-selector/components";

const OPTIONS: ApexCharts.ApexOptions = { chart: { type: "heatmap", sparkline: { enabled: true } } };
const SERIES = [{ name: "", data: [{ x: "00:00", y: 1 }] }];

let resizeTo: (width: number) => void = () => undefined;

/** The widths the chart was told to draw, the one it was created with first. */
const drawn: unknown[] = [];

beforeEach(() => {
  drawn.length = 0;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly cb: ResizeObserverCallback) {
        resizeTo = (width) => act(() => this.cb([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver));
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(ApexCharts.prototype, "render").mockImplementation(function (this: ApexCharts) {
    drawn.push((this as unknown as { opts: ApexCharts.ApexOptions }).opts.chart?.width);
    return Promise.resolve(this);
  });
  vi.spyOn(ApexCharts.prototype, "updateOptions").mockImplementation(function (this: ApexCharts, options) {
    drawn.push((options as ApexCharts.ApexOptions).chart?.width);
    return Promise.resolve(this);
  });
  vi.spyOn(ApexCharts.prototype, "destroy").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the bars of a time strip", () => {
  it("come back to the width the chart was created with", () => {
    const view = render(<HeatmapCanvas chartKey="l-7d" options={OPTIONS} series={SERIES} />);
    resizeTo(885);
    // A press on another window draws a new chart, created at the width the box has by then.
    view.rerender(<HeatmapCanvas chartKey="l-1d" options={OPTIONS} series={SERIES} />);
    expect(drawn.at(-1)).toBe(885);
    // The menu is folded, and opened again.
    resizeTo(1205);
    expect(drawn.at(-1)).toBe(1205);
    resizeTo(885);
    expect(drawn.at(-1)).toBe(885);
  });
});
