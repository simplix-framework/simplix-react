// @vitest-environment jsdom
// The theme's colours where the design's stylesheet arrives after the chart was drawn.
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useChartTheme } from "../../base/charts/apexcharts/use-chart-theme";

const root = document.documentElement;
let sheet: HTMLStyleElement;

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
  // jsdom paints nothing: the canvas here gives a fill back as it was set.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ fillStyle: "" } as unknown as null);
  sheet = document.createElement("style");
  sheet.textContent = `:root { --muted: #f1f5f9; --primary: #0f172b; }
    :root[data-design="clarity"] { --muted: #f5f5f5; --primary: #333333; }`;
  document.head.append(sheet);
});

afterEach(() => {
  cleanup();
  sheet.remove();
  root.removeAttribute("data-design");
  root.removeAttribute("data-color-theme");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the colours of a chart drawn before its design stands", () => {
  it("follow the design once it is put on the document", async () => {
    const { result } = renderHook(() => useChartTheme());
    expect(result.current).toMatchObject({ muted: "#f1f5f9", primary: "#0f172b" });
    await act(async () => {
      root.setAttribute("data-design", "clarity");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(result.current).toMatchObject({ muted: "#f5f5f5", primary: "#333333" });
  });

  it("stay one object while no colour changes, so the chart is not drawn again", async () => {
    const { result } = renderHook(() => useChartTheme());
    const first = result.current;
    await act(async () => {
      root.setAttribute("data-color-theme", "teal");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(result.current).toBe(first);
  });
});
