import { type FocusEvent, type HTMLAttributes, type MouseEvent, useCallback, useReducer, useRef } from "react";
import { flushSync } from "react-dom";

/** A press of a button that is off does nothing, submits no form and opens no row it stands on. */
function swallow(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
}

/** How each button is told to take the focus while it is off. */
const holds = new WeakMap<Element, () => void>();

/**
 * Gives the focus to a button that is off, as one that was drawn anew in the place of the button that held it. It is
 * `aria-disabled` then until the focus leaves it, as a button is that went off under the focus.
 *
 * @returns whether the button took it; anything that is no button of this library does not
 * @internal
 */
export function holdFocus(button: HTMLElement): boolean {
  holds.get(button)?.();
  button.focus({ preventScroll: true });
  return document.activeElement === button;
}

type Handlers = Pick<HTMLAttributes<HTMLButtonElement>, "onFocus" | "onBlur">;

/**
 * The attributes of a button that is off, which keeps the focus it held when it went off.
 *
 * A browser takes the focus from a button that becomes `disabled`, and gives it to nothing: a
 * reader who pressed 「Save」 with the keyboard stands nowhere while the work runs, and the next Tab
 * starts at the page, behind the dialog the button stands in. Such a button is `aria-disabled`
 * until the focus leaves it, and `disabled` from then on. It looks the same and does nothing.
 *
 * @returns the attributes, and the ref by which {@link holdFocus} finds the button
 */
export function useKeptFocus(off: boolean, handlers: Handlers): readonly [HTMLAttributes<HTMLButtonElement> & { disabled: boolean }, (button: HTMLButtonElement | null) => void] {
  const focused = useRef(false);
  const [, redraw] = useReducer((times: number) => times + 1, 0);
  const kept = off && focused.current;
  const heldBy = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    holds.set(button, () => {
      focused.current = true;
      flushSync(redraw);
    });
  }, []);
  const attributes = {
    disabled: off && !kept,
    onFocus: (event: FocusEvent<HTMLButtonElement>) => {
      focused.current = true;
      handlers.onFocus?.(event);
    },
    onBlur: (event: FocusEvent<HTMLButtonElement>) => {
      focused.current = false;
      if (kept) redraw();
      handlers.onBlur?.(event);
    },
    ...(kept
      ? {
          "aria-disabled": true,
          onClick: swallow,
          onDoubleClick: swallow,
          onPointerDown: undefined,
          onPointerUp: undefined,
          onMouseDown: undefined,
          onMouseUp: undefined,
          onKeyDown: undefined,
          onKeyUp: undefined,
        }
      : null),
  };
  return [attributes, heldBy];
}
