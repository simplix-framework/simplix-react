// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ResponsivePopover } from "../../base/overlay/responsive-popover";

let phone = false;
const listeners = new Set<() => void>();
const resizeTo = (next: boolean) =>
  act(() => {
    phone = next;
    listeners.forEach((listener) => listener());
  });

beforeEach(() => {
  phone = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return phone;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  listeners.clear();
  vi.unstubAllGlobals();
});

const picker = (open: boolean) => (
  <ResponsivePopover open={open} onOpenChange={() => {}} title="Pick" trigger={<button type="button">Pick a day</button>}>
    <input aria-label="hour" />
  </ResponsivePopover>
);

it("keeps an open picker, what was typed in it and the focus when the window changes its width", () => {
  const { rerender } = render(picker(true));
  const hour = screen.getByLabelText("hour") as HTMLInputElement;
  fireEvent.change(hour, { target: { value: "1" } });
  act(() => hour.focus());
  for (const narrow of [true, false]) {
    resizeTo(narrow);
    expect([screen.getByLabelText("hour") === hour, hour.value, document.activeElement === hour]).toEqual([true, "1", true]);
  }
  resizeTo(true);
  rerender(picker(false));
  rerender(picker(true));
  // Opened again on a phone: the dialog.
  expect(screen.getByLabelText("hour").closest("[data-slot=dialog-content]")).not.toBeNull();
});
