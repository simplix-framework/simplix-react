// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { msToNextSecond, useSecondClock } from "../datetime/second-clock";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 9, 22, 0, 40, 0, 400));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useSecondClock", () => {
  it("waits until the next second boundary", () => {
    expect(msToNextSecond(1_000_400)).toBe(600);
    expect(msToNextSecond(1_000_000)).toBe(1000);
  });

  it("moves on at each second boundary, not every 1000 ms from mount", () => {
    const start = Date.UTC(2026, 9, 22, 0, 40, 0);
    const { result } = renderHook(() => useSecondClock());
    expect(result.current).toBe(start);
    act(() => vi.advanceTimersByTime(599));
    expect(result.current).toBe(start);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(start + 1000);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(start + 2000);
  });

  it("holds no timer after unmount", () => {
    const { unmount } = renderHook(() => useSecondClock());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
