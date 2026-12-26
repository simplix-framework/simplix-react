import { useCallback, useMemo, useState } from "react";

/** What {@link useRowSelection} answers: the selected rows, by record and by where they stand now. */
export interface RowSelection<T> {
  /** The selected rows, in the order they are drawn. */
  readonly rows: readonly T[];
  /** Where the selected rows stand among the drawn ones, for `selectedIndices` of `CrudList.Table`. */
  readonly selected: Set<number>;
  /** Selects the row that stands at `index`, or lets it go. */
  readonly toggle: (index: number) => void;
  /** Selects every drawn row, or lets them all go where every one is selected. */
  readonly toggleAll: () => void;
  /** Lets every selected row go. */
  readonly clear: () => void;
  /** Whether the row that stands at `index` is selected. */
  readonly isSelected: (index: number) => boolean;
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Selects rows of a list by the record each one is, not by where it stands.
 *
 * <p>A selection kept as positions names other records as soon as the rows change under it: a page is
 * turned, a column is sorted, a chip narrows the list, or the list is read again and a new record
 * stands first. An action on "the selected rows" then runs on rows nobody selected. Here a row that
 * moved stays selected where it stands now, and one that is drawn no longer is let go, so what the
 * reader sees ticked is always what an action receives.
 *
 * @param rows the rows as they are drawn
 * @param rowKey the record's key, the one `rowId` of `CrudList.Table` answers
 */
export function useRowSelection<T>(rows: readonly T[], rowKey: (row: T, index: number) => string): RowSelection<T> {
  const [held, setHeld] = useState<ReadonlySet<string>>(NONE);
  const keys = rows.map(rowKey);

  const drawn = new Set(keys);
  const standing = [...held].filter((key) => drawn.has(key));
  // Let go for good, during the render that no longer draws the row: kept aside, it would come back
  // ticked with a page the reader has left, after they selected others.
  if (standing.length !== held.size) setHeld(standing.length === 0 ? NONE : new Set(standing));

  const signature = keys.map((key, index) => (held.has(key) ? index : -1)).filter((index) => index >= 0).join(",");
  const selected = useMemo(() => new Set(signature === "" ? [] : signature.split(",").map(Number)), [signature]);

  const toggle = (index: number) => {
    const key = keys[index];
    if (key === undefined) return;
    setHeld((before) => {
      const next = new Set(before);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };
  const toggleAll = () => {
    setHeld((before) => (keys.length > 0 && keys.every((key) => before.has(key)) ? NONE : new Set(keys)));
  };
  const clear = useCallback(() => setHeld(NONE), []);

  return {
    rows: rows.filter((_, index) => selected.has(index)),
    selected,
    toggle,
    toggleAll,
    clear,
    isSelected: (index) => selected.has(index),
  };
}
