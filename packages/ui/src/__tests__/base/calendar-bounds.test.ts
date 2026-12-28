import { describe, expect, it } from "vitest";

import { monthsOut, monthWithin } from "../../utils/calendar-bounds";

const [min, max] = [new Date(2026, 11, 25), new Date(2027, 2, 1)];

describe("the months outside the bounds of a calendar", () => {
  it("are the ones with no day to press, on either side", () => {
    expect(monthsOut(2026, 10, 1, min, max)).toBe("before");
    expect(monthsOut(2026, 11, 1, min, max)).toBeUndefined();
    expect(monthsOut(2027, 2, 1, min, max)).toBeUndefined();
    expect(monthsOut(2027, 3, 1, min, max)).toBe("after");
    // A month counted past its year is the one it falls on.
    expect(monthsOut(2027, -1, 1, min, max)).toBeUndefined();
    expect(monthsOut(1990, 0, 1)).toBeUndefined();
  });

  it("make a year out only as a whole", () => {
    expect([2025, 2026, 2027, 2028].map((year) => monthsOut(year, 0, 12, min, max))).toEqual(["before", undefined, undefined, "after"]);
  });

  it("give way to the nearest month that holds one", () => {
    expect(monthWithin(2026, 2, min, max)).toEqual(new Date(2026, 11, 1));
    expect(monthWithin(2027, 8, min, max)).toEqual(new Date(2027, 2, 1));
    expect(monthWithin(2027, 0, min, max)).toEqual(new Date(2027, 0, 1));
  });
});
