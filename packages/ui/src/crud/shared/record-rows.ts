/** A record as a list draws it, in its table and on a card, and as a tree draws it. */
const RECORD_ROW = '[data-testid^="list-row-"], [data-testid^="tree-row-"]';

/** The rows that stand for a record on the page now, in their order. */
export const recordRows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(RECORD_ROW)];

/**
 * The row of a record in a list or a tree: a table row and a card share a test id, and a tree has its own.
 *
 * @param within the part of the page that is looked through
 * @param recordId the record, by the id its list or tree is keyed by
 */
export function recordRowOf(within: ParentNode, recordId: string): HTMLElement | undefined {
  const names = [`list-row-${recordId}`, `tree-row-${recordId}`];
  return [...within.querySelectorAll<HTMLElement>(RECORD_ROW)].find((one) => names.includes(one.dataset.testid ?? ""));
}

/** The controls of a row the keyboard reaches, in their order. */
export const controlsOf = (row: HTMLElement): HTMLElement[] => [...row.querySelectorAll<HTMLElement>("button:enabled, a[href]")].filter((one) => one.tabIndex >= 0);
