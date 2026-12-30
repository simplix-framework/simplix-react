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

/**
 * What a row that belongs to no list and no tree names itself by, as `<group>/<id>`: a lane of a day, a card of a board. The
 * record it opened gives the focus back to the row of that name, which was drawn anew where the record had taken its place. A
 * row that opens a record from a window of its own (a tile whose list closes) lies within the name of what opened that window.
 */
const FOCUS_KEY = "data-focus-key";

const namedRows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[${FOCUS_KEY}]`)];
const nameIn = (row: Element): string => row.getAttribute(FOCUS_KEY) ?? "";
const groupOf = (name: string): string => name.slice(0, name.lastIndexOf("/") + 1);

/** Where a control stands among the rows that name themselves: each name around it, from the inside, and its place in its group. */
export type NamedPlace = readonly { readonly name: string; readonly at: number }[];

/** The names a control stands under now. Read while it stands: the page may be drawn without it a moment later. */
export function namedPlaceOf(control: Element): NamedPlace {
  const place: { name: string; at: number }[] = [];
  for (let row = control.closest(`[${FOCUS_KEY}]`); row; row = row.parentElement?.closest(`[${FOCUS_KEY}]`) ?? null) {
    const name = nameIn(row);
    place.push({ name, at: namedRows().filter((one) => nameIn(one).startsWith(groupOf(name))).indexOf(row as HTMLElement) });
  }
  return place;
}

/** The row of a place as it is drawn now, or the one of its group that took its place, as where the row was filtered out. */
export function namedRowAt(place: NamedPlace): HTMLElement | undefined {
  const rows = namedRows();
  for (const { name, at } of place) {
    const row = rows.find((one) => nameIn(one) === name);
    if (row) return row;
    const group = rows.filter((one) => nameIn(one).startsWith(groupOf(name)));
    if (group.length > 0) return group[Math.min(Math.max(at, 0), group.length - 1)];
  }
  return undefined;
}
