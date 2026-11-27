import { describe, expect, it } from "vitest";
import { crudListDetailDividerStyle } from "../../crud/patterns/list-detail.style";

// The handle draws nothing at rest wherever it stands: between two cards, on the edge of a drawer
// and on the side edges of a dialog. Its rule and its grip appear on hover, press and focus.
describe("crudListDetailDividerStyle", () => {
  const { base, variants } = crudListDetailDividerStyle;

  it("hides the grip at rest and centres it on the rule", () => {
    expect(base).toContain("before:opacity-0");
    expect(base).toContain("before:left-1/2");
    expect(base).toContain("before:-translate-x-1/2");
  });

  it("has no rest state that draws the grip", () => {
    expect(Object.keys(variants)).toEqual(["collapsed"]);
    expect(base).not.toContain("before:opacity-40");
  });

  it("draws the grip whole on hover, press and keyboard focus", () => {
    for (const state of ["hover", "active", "focus-visible"]) expect(base).toContain(`${state}:before:opacity-100`);
  });
});
