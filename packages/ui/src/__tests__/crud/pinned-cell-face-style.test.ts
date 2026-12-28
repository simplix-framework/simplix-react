import { describe, expect, it } from "vitest";
import { crudListPinnedCellStyle } from "../../crud/list/crud-list.style";
import { listSlots } from "../../design/clarity/list";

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

  it("fades the columns under it through a strip of its own face, never through a second colour", () => {
    const strip = classes.filter((name) => name.includes("]:before:")).map((name) => name.split("]:before:").pop());
    expect(strip).toContain("[background:inherit]");
    expect(strip).toContain("[mask-image:linear-gradient(to_right,transparent,black)]");
    expect(strip.filter((name) => name?.startsWith("bg-"))).toEqual([]);
  });

  it("stands in the head in the head's face, at rest and while the table scrolls under it", () => {
    const design = (listSlots["crud-list-pinned-cell"] ?? "").split(/\s+/);
    expect(design).toContain("[thead_&]:bg-[var(--table-head)]");
    // The rule of a scrolled table outweighs the plain one of the head, so the head states its face under it too.
    expect(design).toContain("[:is([data-scroll-edge=end],[data-scroll-edge=both])_thead_&]:bg-[var(--table-head)]");
  });
});
