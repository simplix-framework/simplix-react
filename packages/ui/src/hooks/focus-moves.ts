/**
 * Whether the element can take the focus now.
 *
 * @internal
 */
export function takesFocus(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected) return false;
  if (element.matches(":disabled, input[type='hidden']") || element.closest("[hidden], [inert]")) return false;
  return typeof element.checkVisibility !== "function" || element.checkVisibility({ visibilityProperty: true });
}

/**
 * What an overlay opened from this control is given back to. The entry of a menu goes away with its menu, whose button
 * stays; the entry of a submenu leads there through the entry that opened the submenu.
 *
 * @internal
 */
export function openerFor(control: HTMLElement): HTMLElement {
  const menu = control.closest('[role="menu"]');
  const button = menu && document.getElementById(menu.getAttribute("aria-labelledby") ?? "");
  return button && !menu.contains(button) ? openerFor(button) : control;
}

/**
 * Whether something on the page took the focus while an overlay went away, which then keeps it.
 *
 * @param overlay what is going away, whose own controls count for nothing
 * @internal
 */
export function focusTaken(overlay: EventTarget | null): boolean {
  const held = document.activeElement;
  return held !== null && held !== document.body && !(overlay instanceof Node && overlay.contains(held));
}

/**
 * The element that holds the focus; nothing where it is with the page as a whole.
 *
 * @internal
 */
export function focusNow(): HTMLElement | undefined {
  const held = typeof document === "undefined" ? null : document.activeElement;
  return held instanceof HTMLElement && held !== document.body ? held : undefined;
}

/**
 * Puts the focus on an element that takes none by itself, where it stands.
 *
 * @internal
 */
export function focusOn(element: HTMLElement): void {
  if (element.tabIndex < 0 && !element.hasAttribute("tabindex")) element.tabIndex = -1;
  element.focus({ preventScroll: true });
}

/**
 * Makes a move of the focus now, or as soon as what it goes to is drawn, unless the reader does something first.
 *
 * @param move makes the move, and answers whether it is settled
 * @param over is told once it is settled or given up
 * @param within gives it up after so many milliseconds
 * @returns how to stop
 * @internal
 */
export function onceDrawn(move: () => boolean, over: () => void, within?: number): () => void {
  if (move()) {
    over();
    return () => undefined;
  }
  const stop = () => {
    drawn.disconnect();
    clearTimeout(timer);
    window.removeEventListener("keydown", act, true);
    window.removeEventListener("pointerdown", act, true);
  };
  const end = () => {
    stop();
    over();
  };
  // A key that is held down repeats the press that opened the record.
  const act = (event: Event) => {
    if (!(event as KeyboardEvent).repeat) end();
  };
  const drawn = new MutationObserver(() => {
    if (move()) end();
  });
  drawn.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-hidden", "inert"] });
  const timer = within === undefined ? undefined : setTimeout(end, within);
  window.addEventListener("keydown", act, true);
  window.addEventListener("pointerdown", act, true);
  return stop;
}
