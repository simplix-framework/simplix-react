// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useSingleDayWindow } from "../datetime/single-day-window";

const SEOUL = "Asia/Seoul";

afterEach(() => cleanup());

function windowOf(startAt: string | null, endAt: string | null) {
  const onChange = vi.fn();
  const { result } = renderHook(() => useSingleDayWindow({ zone: SEOUL, startAt, endAt, onChange }));
  return { window: result.current, onChange };
}

describe("useSingleDayWindow", () => {
  it("reads the day and the two times in the zone", () => {
    const { window } = windowOf("2026-12-01T01:00:00Z", "2026-12-01T03:30:00Z");
    expect(window.day).toBe("2026-12-01");
    expect(window.startTime).toEqual({ hours: 10, minutes: 0 });
    expect(window.endTime).toEqual({ hours: 12, minutes: 30 });
  });

  it("gives both ends a time when the day is picked first", () => {
    const { window, onChange } = windowOf(null, null);
    expect(window.day).toBeNull();
    window.setDay("2026-12-01");
    expect(onChange).toHaveBeenCalledWith({ startAt: "2026-12-01T09:00:00+09:00", endAt: "2026-12-01T10:00:00+09:00" });
  });

  it("keeps the times when the day changes", () => {
    const { window, onChange } = windowOf("2026-12-01T01:00:00Z", "2026-12-01T03:30:00Z");
    window.setDay("2026-12-05");
    expect(onChange).toHaveBeenCalledWith({ startAt: "2026-12-05T10:00:00+09:00", endAt: "2026-12-05T12:30:00+09:00" });
  });

  it("leaves an end the start has not reached", () => {
    const { window, onChange } = windowOf("2026-12-01T01:00:00Z", "2026-12-01T03:30:00Z");
    window.setStartTime({ hours: 11, minutes: 0 });
    expect(onChange).toHaveBeenCalledWith({ startAt: "2026-12-01T11:00:00+09:00", endAt: "2026-12-01T12:30:00+09:00" });
  });

  it("moves the end behind a start that would pass it", () => {
    const { window, onChange } = windowOf("2026-12-01T01:00:00Z", "2026-12-01T03:30:00Z");
    window.setStartTime({ hours: 13, minutes: 0 });
    expect(onChange).toHaveBeenCalledWith({ startAt: "2026-12-01T13:00:00+09:00", endAt: "2026-12-01T14:00:00+09:00" });
  });

  it("holds the end inside the day", () => {
    const { window, onChange } = windowOf("2026-12-01T01:00:00Z", "2026-12-01T03:30:00Z");
    window.setStartTime({ hours: 23, minutes: 30 });
    expect(onChange).toHaveBeenCalledWith({ startAt: "2026-12-01T23:30:00+09:00", endAt: "2026-12-01T23:59:00+09:00" });
  });

  it("sends an unset start as an empty string", () => {
    const { window, onChange } = windowOf("2026-12-01T01:00:00Z", "2026-12-01T03:30:00Z");
    window.setStartTime(null);
    expect(onChange).toHaveBeenCalledWith({ startAt: "", endAt: "2026-12-01T12:30:00+09:00" });
  });
});
