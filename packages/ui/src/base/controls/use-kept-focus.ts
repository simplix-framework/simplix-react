import { type FocusEvent, type HTMLAttributes, type MouseEvent, useReducer, useRef } from "react";

/** A press of a button that is off does nothing, submits no form and opens no row it stands on. */
function swallow(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
}

type Handlers = Pick<HTMLAttributes<HTMLButtonElement>, "onFocus" | "onBlur">;

/**
 * The attributes of a button that is off, which keeps the focus it held when it went off.
 *
 * A browser takes the focus from a button that becomes `disabled`, and gives it to nothing: a
 * reader who pressed 「Save」 with the keyboard stands nowhere while the work runs, and the next Tab
 * starts at the page, behind the dialog the button stands in. Such a button is `aria-disabled`
 * until the focus leaves it, and `disabled` from then on. It looks the same and does nothing.
 */
export function useKeptFocus(off: boolean, handlers: Handlers): HTMLAttributes<HTMLButtonElement> & { disabled: boolean } {
  const focused = useRef(false);
  const [, redraw] = useReducer((times: number) => times + 1, 0);
  const kept = off && focused.current;
  return {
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
}
