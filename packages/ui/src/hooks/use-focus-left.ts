import { useEffect, useRef, type RefObject } from "react";

/**
 * Calls `onLeft` once the focus has arrived outside the element, while `active`.
 *
 * A control that removes its own floating list has to wait for this moment. During the `blur` that
 * leaves it the document has no focused element, and a dialog around the control (Radix
 * `FocusScope`) that sees something removed at that moment takes the focus to itself: Tab then goes
 * back to the top of the dialog, and the fields after the control are out of reach.
 *
 * @param ref the element the focus leaves
 * @param active whether there is something to close
 * @param onLeft called with the focus already on its next element
 */
export function useFocusLeft(ref: RefObject<HTMLElement | null>, active: boolean, onLeft: () => void): void {
  const latest = useRef(onLeft);
  useEffect(() => {
    latest.current = onLeft;
  });
  useEffect(() => {
    if (!active) return;
    const handleFocusIn = (e: FocusEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) latest.current();
    };
    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [ref, active]);
}
