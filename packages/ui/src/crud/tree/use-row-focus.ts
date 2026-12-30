import { type RefObject, useLayoutEffect } from "react";

/** The row of the table that holds the keyboard now, and its place among the rows. */
function rowHeld(container: HTMLElement | null) {
  // Nothing is drawn yet, on a server for one.
  if (!container) return undefined;
  const held = document.activeElement;
  if (!held || !container.contains(held) || !held.matches(":focus-visible")) return undefined;
  const row = held.closest("tbody > tr");
  return row?.parentElement ? { row, index: [...row.parentElement.children].indexOf(row) } : undefined;
}

/**
 * Keeps the keyboard in a table whose row was taken out while it held the focus: the row that stands in its place takes
 * it, or the last one. Left to the browser the focus falls to the page. A row that moves keeps its elements, and the
 * focus with them. A reader with a pointer sees nothing of it, since no control lights up or opens its hint.
 *
 * @internal
 */
export function useRowFocus(container: RefObject<HTMLElement | null>): void {
  // Read while the table is drawn, when the rows of the draw before still stand.
  const held = rowHeld(container.current);
  useLayoutEffect(() => {
    if (!held || held.row.isConnected || document.activeElement !== document.body) return;
    const rows = container.current?.querySelectorAll("tbody > tr") ?? [];
    const controls = rows[Math.min(held.index, rows.length - 1)]?.querySelectorAll<HTMLElement>("button:enabled, a[href]") ?? [];
    [...controls].find((one) => one.tabIndex >= 0)?.focus({ preventScroll: true });
  });
}
