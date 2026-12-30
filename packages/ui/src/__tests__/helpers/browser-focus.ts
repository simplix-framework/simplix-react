import { act } from "@testing-library/react";
import { vi } from "vitest";

const FOCUS_EVENTS = ["blur", "focusout", "focus", "focusin"] as const;

/**
 * Gives up a move of the focus that a listener turned elsewhere, as a browser does. The trap of an overlay puts the
 * focus back as it hears that it leaves; a browser ends the first move there, and what it was to reach is never told of
 * it. jsdom carries the first move out all the same, with the `focusin` of a control that a browser would pass over.
 *
 * @returns how to stop
 */
export function focusAsBrowsersDo(): () => void {
  const native = HTMLElement.prototype.focus;
  let depth = 0;
  let quiet = false;
  /** Where a move that began within another one ended. */
  let turnedTo: HTMLElement | undefined;
  const swallow = (event: Event) => {
    if (quiet || turnedTo) event.stopImmediatePropagation();
  };
  for (const name of FOCUS_EVENTS) window.addEventListener(name, swallow, true);
  const moving = vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, options?: FocusOptions) {
    turnedTo = undefined;
    depth += 1;
    native.call(this, options);
    depth -= 1;
    const instead = turnedTo as HTMLElement | undefined;
    if (instead) {
      quiet = true;
      native.call(instead);
      quiet = false;
    }
    const held = document.activeElement;
    turnedTo = depth > 0 && held instanceof HTMLElement && held !== document.body ? held : undefined;
  });
  return () => {
    moving.mockRestore();
    for (const name of FOCUS_EVENTS) window.removeEventListener(name, swallow, true);
  };
}

/**
 * Lets a menu leave by an animation, as the stylesheet has it, which jsdom does not read: the menu stands with its entries
 * until the animation has ended, and only then hands the focus to its button.
 *
 * @returns how to end the animations under way, and how to stop
 */
export function menusLeaveByAnimation(): { readonly end: () => Promise<void>; readonly stop: () => void } {
  const native = window.getComputedStyle.bind(window);
  const styles = vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
    const drawn = native(element, pseudo);
    if (element.getAttribute("role") !== "menu") return drawn;
    return new Proxy(drawn, {
      get: (of, name) => {
        if (name === "animationName") return element.getAttribute("data-state") ?? "none";
        const value: unknown = Reflect.get(of, name, of);
        return typeof value === "function" ? value.bind(of) : value;
      },
    });
  });
  const css = globalThis.CSS;
  // jsdom has no `CSS`, which Radix asks to escape the animation's name.
  globalThis.CSS ??= { escape: String } as unknown as typeof CSS;
  return {
    end: async () => {
      act(() => {
        for (const menu of document.querySelectorAll('[role="menu"][data-state="closed"]')) {
          menu.dispatchEvent(Object.assign(new Event("animationend", { bubbles: true }), { animationName: "closed" }));
        }
      });
      // The menu hands the focus on a moment after it is gone.
      await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));
    },
    stop: () => {
      styles.mockRestore();
      globalThis.CSS = css;
    },
  };
}
