import type { WheelEvent, WheelEventHandler } from "react";

/**
 * The wheel handler of a number field: the field gives up the focus, so the wheel scrolls the page.
 *
 * @remarks
 * A browser steps the value of a focused `<input type="number">` by each turn of the wheel and holds
 * the page still. Someone who typed a value and scrolled on changed it without seeing it, and saved
 * what they never typed. The browser steps the field only while it holds the focus once the handlers
 * have run, so giving the focus up is what keeps the value; the arrow keys step it as before.
 *
 * @param onWheel - the caller's own handler, called first
 */
export function leaveOnWheel(onWheel?: WheelEventHandler<HTMLInputElement>): WheelEventHandler<HTMLInputElement> {
  return (event: WheelEvent<HTMLInputElement>) => {
    onWheel?.(event);
    event.currentTarget.blur();
  };
}
