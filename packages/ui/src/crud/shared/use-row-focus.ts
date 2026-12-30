import { type RefObject, useLayoutEffect, useRef } from "react";

/** A record as a table or a tree draws it, and as a list draws it on a narrow screen. */
const ROW = 'tbody > tr, [data-slot="crud-card"]';

const rowsIn = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>(ROW)];
const controlOf = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>("button:enabled, a[href]")].find((one) => one.tabIndex >= 0);

/** The row that holds the keyboard now, and its place among the rows. */
function rowHeld(container: HTMLElement | null) {
  // Nothing is drawn yet, on a server for one.
  if (!container) return undefined;
  const held = document.activeElement;
  if (!held || !container.contains(held) || !held.matches(":focus-visible")) return undefined;
  const row = held.closest<HTMLElement>(ROW);
  return row ? { row, index: rowsIn(container).indexOf(row) } : undefined;
}

/**
 * Keeps the keyboard among the rows when the row that held the focus was taken out: the row that stands in its place takes
 * it, or the last one. Left to the browser the focus falls to the page. Where no row is drawn at that moment, as while the
 * page before an emptied one is read, the first rows that come take it, unless the reader has moved on meanwhile. A row
 * that moves keeps its elements, and the focus with them. A reader with a pointer sees nothing of it, since no control
 * lights up or opens its hint.
 *
 * @internal
 */
export function useRowFocus(container: RefObject<HTMLElement | null>): void {
  // Read while the rows are drawn, when those of the draw before still stand.
  const held = rowHeld(container.current);
  const vacant = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    if (held && !held.row.isConnected) vacant.current = held.index;
    if (vacant.current === undefined || !container.current) return;
    if (document.activeElement === document.body) {
      const rows = rowsIn(container.current);
      const place = Math.min(vacant.current, rows.length - 1);
      // The heading of a group is a row without a control.
      const next = [...rows.slice(place), ...rows.slice(0, place).reverse()].map(controlOf).find((one) => one !== undefined);
      if (!next) return;
      next.focus({ preventScroll: true });
    }
    vacant.current = undefined;
  });
}
