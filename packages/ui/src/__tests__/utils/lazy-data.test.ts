// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createLazyData } from "../../utils/lazy-data";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const settle = () => act(async () => {});
const pass = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

describe("createLazyData", () => {
  it("loads once and shares it with every reader", async () => {
    const source = vi.fn(async () => "data");
    const lazy = createLazyData(source);
    const first = renderHook(() => lazy.useData());
    const second = renderHook(() => lazy.useData());
    expect(first.result.current).toBeNull();
    await settle();
    expect(first.result.current).toBe("data");
    expect(second.result.current).toBe("data");
    // A reader that comes later has it on its first drawing.
    expect(renderHook(() => lazy.useData()).result.current).toBe("data");
    expect(source).toHaveBeenCalledTimes(1);
  });

  it("asks again after a load that failed, while the reader stands", async () => {
    const source = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("broke off")).mockRejectedValueOnce(new Error("broke off")).mockResolvedValue("data");
    const lazy = createLazyData(source);
    const { result } = renderHook(() => lazy.useData());
    await settle();
    expect(result.current).toBeNull();
    await pass(1_000);
    expect(source).toHaveBeenCalledTimes(2);
    expect(result.current).toBeNull();
    await pass(3_000);
    expect(result.current).toBe("data");
    expect(source).toHaveBeenCalledTimes(3);
  });

  it("stops asking once no reader stands", async () => {
    const source = vi.fn(() => Promise.reject(new Error("broke off")));
    const { unmount } = renderHook(createLazyData(source).useData);
    await settle();
    unmount();
    await pass(60_000);
    expect(source).toHaveBeenCalledTimes(1);
  });

  it("keeps no failure for a caller outside a component", async () => {
    const source = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("broke off")).mockResolvedValue("data");
    const lazy = createLazyData(source);
    await expect(lazy.load()).rejects.toThrow("broke off");
    await expect(lazy.load()).resolves.toBe("data");
  });

  it("holds a function as it is", async () => {
    const parse = () => "parsed";
    const lazy = createLazyData(async () => parse);
    const { result } = renderHook(() => lazy.useData());
    await settle();
    expect(result.current).toBe(parse);
  });
});
