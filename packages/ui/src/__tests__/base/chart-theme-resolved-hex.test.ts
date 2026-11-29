import { describe, expect, it } from "vitest";

import { resolvedHex } from "../../base/charts/apexcharts/use-chart-theme";

describe("resolvedHex", () => {
  const pixel = () => new Uint8ClampedArray([241, 243, 247, 255]);

  it("keeps a colour the canvas already states in sRGB", () => {
    expect(resolvedHex("#f4f4f5", pixel)).toBe("#f4f4f5");
    expect(resolvedHex("rgba(24, 24, 27, 0.5)", pixel)).toBe("rgba(24, 24, 27, 0.5)");
  });

  it("reads the painted pixel for a colour the canvas states in a wider space, which no hex arithmetic can take", () => {
    expect(resolvedHex("oklch(0.954 0.006 260)", pixel)).toBe("#f1f3f7");
    expect(resolvedHex("color(display-p3 0.1 0.2 0.3)", pixel)).toBe("#f1f3f7");
  });
});
