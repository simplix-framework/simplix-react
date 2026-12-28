// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { addToast, removeToast, runToastAction, toastHoldProps, useToastStore } from "../toast-store";
import { act, renderHook } from "@testing-library/react";

describe("toast run action", () => {
  it("runs once and closes the toast", () => {
    const run = vi.fn();
    addToast({ type: "success", message: "3건을 정지했습니다", action: { label: "실행 취소", run } });
    const { result } = renderHook(() => useToastStore());
    const id = result.current.find((t) => t.message === "3건을 정지했습니다")!.id;
    act(() => runToastAction(id));
    act(() => runToastAction(id));
    expect(run).toHaveBeenCalledTimes(1);
    expect(result.current.some((t) => t.id === id)).toBe(false);
  });

  it("leaves a link action to the container", () => {
    addToast({ type: "info", message: "보고서를 만들었습니다", action: { label: "열기", href: "/r/1" } });
    const { result } = renderHook(() => useToastStore());
    const id = result.current.find((t) => t.message === "보고서를 만들었습니다")!.id;
    act(() => runToastAction(id));
    expect(result.current.some((t) => t.id === id)).toBe(true);
  });
});

describe("the id of a raised toast", () => {
  it("withdraws the toast it names, the one already on screen for a message said twice", () => {
    const { result } = renderHook(() => useToastStore());
    const standing = () => result.current.filter((t) => t.message === "저장하지 못했습니다");
    let first = "";
    let second = "";
    act(() => {
      first = addToast({ type: "error", message: "저장하지 못했습니다" });
      second = addToast({ type: "error", message: "저장하지 못했습니다" });
    });
    expect(second).toBe(first);
    expect(standing()).toHaveLength(1);
    act(() => removeToast(second));
    expect(standing()).toHaveLength(0);
  });
});

describe("how long a toast stays", () => {
  const standing = (result: { current: readonly { message: string }[] }, message: string) => result.current.some((t) => t.message === message);

  it("keeps one that offers an action for ten seconds at least", () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useToastStore());
      act(() => {
        addToast({ type: "success", message: "saved" });
        addToast({ type: "success", message: "saved, with a way on", action: { label: "open", href: "/r/1" } });
      });
      act(() => void vi.advanceTimersByTime(5000));
      expect(standing(result, "saved")).toBe(false);
      act(() => void vi.advanceTimersByTime(4900));
      expect(standing(result, "saved, with a way on")).toBe(true);
      act(() => void vi.advanceTimersByTime(200));
      expect(standing(result, "saved, with a way on")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("holds it while the pointer is over it or the focus inside it, and lets the rest of its time run afterwards", () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useToastStore());
      let id = "";
      act(() => {
        id = addToast({ type: "success", message: "held" });
      });
      const props = toastHoldProps(id);
      act(() => void vi.advanceTimersByTime(4900));
      props.onPointerEnter();
      props.onFocus();
      act(() => void vi.advanceTimersByTime(60000));
      expect(standing(result, "held")).toBe(true);
      // The focus still holds it once the pointer has left.
      props.onPointerLeave();
      act(() => void vi.advanceTimersByTime(60000));
      expect(standing(result, "held")).toBe(true);
      props.onBlur();
      // A tenth of a second was left of it: it does not vanish in that moment.
      act(() => void vi.advanceTimersByTime(1900));
      expect(standing(result, "held")).toBe(true);
      act(() => void vi.advanceTimersByTime(200));
      expect(standing(result, "held")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
