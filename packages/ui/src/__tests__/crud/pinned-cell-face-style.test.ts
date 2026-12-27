import { describe, expect, it } from "vitest";
import { crudListPinnedCellStyle } from "../../crud/list/crud-list.style";

// The borders of a collapsed table are painted under a sticky cell. The cell of the row's buttons
// covered the line between two rows, on some screens and not on others by where a row's edge falls on
// the device's pixels, although nothing scrolled under it.
describe("the face of the cell pinned to a table's end", () => {
  const classes = crudListPinnedCellStyle.base.split(/\s+/);
  const faces = classes.filter((name) => /(^|:)bg-/.test(name) && !name.includes("before:"));

  it("is drawn only while more of the table lies past the cell", () => {
    expect(faces.length).toBeGreaterThan(0);
    for (const name of faces) expect(name).toMatch(/^\[:is\(\[data-scroll-edge=end\],\[data-scroll-edge=both\]\)_&\]:bg-/);
  });

  it("is opaque there, in the row's tint", () => {
    expect(faces.some((name) => name.endsWith(":bg-card"))).toBe(true);
    expect(faces.some((name) => name.includes("--pin-tint"))).toBe(true);
  });
});
