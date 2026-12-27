import { enUS, ja, ko } from "date-fns/locale";
import { describe, expect, it } from "vitest";

import { calculateMonthItemPositions, getMonthCellItems, getVisibleHours, groupItems, navigateDate } from "../helpers";
import { formatDateRange, formatTimeRange } from "../lib/date-formats";
import { ITEMS } from "./fixtures";

describe("helpers", () => {
  it("navigateDate steps a month forward and back", () => {
    const base = new Date(2026, 6, 15);
    expect(navigateDate(base, "month", "next").getMonth()).toBe(7);
    expect(navigateDate(base, "month", "previous").getMonth()).toBe(5);
  });

  it("navigateDate steps the year view by ±1 year", () => {
    const base = new Date(2026, 6, 15);
    expect(navigateDate(base, "year", "next").getFullYear()).toBe(2027);
    expect(navigateDate(base, "year", "previous").getFullYear()).toBe(2025);
  });

  it("navigateDate maps the data-driven views to day/month granularity", () => {
    const base = new Date(2026, 6, 15);
    expect(navigateDate(base, "resource-timeline", "next").getDate()).toBe(16);
    expect(navigateDate(base, "heatmap-month", "next").getMonth()).toBe(7);
  });

  it("groupItems lanes non-overlapping items together", () => {
    const day = [ITEMS[0], ITEMS[1]]; // 09:00-09:30 and 14:00-15:00, no overlap
    const groups = groupItems(day);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveLength(2);
  });

  it("getVisibleHours expands to include early/late items", () => {
    const early = { ...ITEMS[0], start: new Date(2026, 6, 10, 5, 0), end: new Date(2026, 6, 10, 6, 0) };
    const { earliestItemHour } = getVisibleHours({ from: 7, to: 18 }, [early]);
    expect(earliestItemHour).toBe(5);
  });

  it("getMonthCellItems tags single vs multi-day items for a date", () => {
    const date = new Date(2026, 6, 19); // inside the multi-day Release Window
    const positions = calculateMonthItemPositions([ITEMS[2]], [ITEMS[0], ITEMS[1]], new Date(2026, 6, 15));
    const cellItems = getMonthCellItems(date, ITEMS, positions);
    const release = cellItems.find((item) => item.id === "i3");
    expect(release?.isMultiDay).toBe(true);
  });

  it("respects locale for week-based helpers without throwing", () => {
    expect(() => calculateMonthItemPositions([], ITEMS, new Date(2026, 6, 15))).not.toThrow();
    expect(enUS.code).toBe("en-US");
  });

  it("joins a range by the mark every other range of that language takes", () => {
    const [from, to, next, year] = [new Date(2026, 11, 1), new Date(2026, 11, 31), new Date(2026, 10, 1), new Date(2027, 0, 2)];
    expect(formatDateRange(from, to, "ko", ko)).toBe("2026년 12월 1일 ~ 31일");
    expect(formatDateRange(next, to, "ko", ko)).toBe("2026년 11월 1일 ~ 12월 31일");
    expect(formatDateRange(from, year, "ko", ko)).toBe("2026년 12월 1일 ~ 2027년 1월 2일");
    expect(formatDateRange(from, to, "ja", ja)).toBe("2026年12月1日 \u301c 31日");
    expect(formatDateRange(from, to, "en", enUS)).toBe("Dec 1 \u2013 31, 2026");
    expect(formatDateRange(next, to, "en", enUS)).toBe("Nov 1 \u2013 Dec 31, 2026");
    const [open, close] = [new Date(2026, 11, 1, 9, 0), new Date(2026, 11, 1, 18, 30)];
    expect(formatTimeRange(open, close, "ko", ko, true)).toBe("09:00 ~ 18:30");
    expect(formatTimeRange(open, close, "ja", ja, true)).toBe("09:00 \u301c 18:30");
    expect(formatTimeRange(open, close, "en", enUS, true)).toBe("09:00 \u2013 18:30");
  });
});
