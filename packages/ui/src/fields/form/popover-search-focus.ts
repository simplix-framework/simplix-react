/**
 * The open handler of a popover whose search box sits inside it: the popover's own focus move puts
 * the caret in the search box, so a keyboard reader types and tabs inside it, except on a coarse
 * pointer (a touch screen), where a focused box would raise a screen keyboard over the list.
 *
 * @param event the popover's open auto-focus event
 */
export function focusSearchUnlessTouch(event: Event): void {
  if (typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches) event.preventDefault();
}
