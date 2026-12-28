/**
 * Reading a drawn table against the container that holds it, both at one moment.
 *
 * <p><b>Why the container is read here and not taken from `useContainerWidth`.</b> That hook's
 * width is state a `ResizeObserver` fills, and the observer delivers a width only after the render
 * that changed it has been laid out and has run its layout effects. Such an effect therefore sees
 * the new layout beside the old width. The render that closes a form beside a list is the case
 * that matters: the list's pane has already grown and its table is stretched across it, while the
 * state still holds the narrow pane. Measured against that state the stretched table reads as
 * overflowing, and a list or a tree that remembers the reading as the width its table needs keeps
 * a column dropped, or its row actions folded, at widths where everything fits.
 *
 * <p>The containers read are the list's and the tree's own wrappers. They carry no padding, so
 * `clientWidth` and the content width the observer reports are one number, up to rounding.
 */

/** How far two readings of one width may differ: a rounded integer beside a fractional width. */
const SLACK = 1;

/** How far the width an observer reports may stand under the rounded width a table was judged by to fit. */
const ROUNDING = 0.5;

/** The width of the table drawn in `container`, rounded up, or `null` when none is drawn. */
function drawnTableWidth(container: HTMLElement): number | null {
  const table = container.querySelector("table");
  return table ? Math.ceil(table.getBoundingClientRect().width) : null;
}

/** Whether the table drawn in `container` is wider than the container is at this moment. */
export function tableOverflows(container: HTMLElement | null): boolean {
  if (!container) return false;
  const width = container.clientWidth;
  const drawn = drawnTableWidth(container);
  return drawn !== null && width > 0 && drawn > width + SLACK;
}

/** Marks the header cell of a column that is drawn only because the reader asked for it. */
export const ASKED_COLUMN_ATTR = "data-column-asked";

/** The width the columns the reader asked for take in the table drawn in `container`. */
function askedWidth(container: HTMLElement): number {
  let width = 0;
  for (const head of container.querySelectorAll(`thead [${ASKED_COLUMN_ATTR}]`)) width += head.getBoundingClientRect().width;
  return width;
}

/**
 * The narrowest container the table drawn in `container` fits, when this one is narrower: what a
 * list or a tree remembers as the width its table needs. `null` when the table fits, when none is
 * drawn, and when the reading is not one to remember.
 *
 * <p>It is the table's own width less {@link SLACK}, which a table that fits is allowed over its
 * container. Remembered whole, a table one pixel wider than its list was drawn when the list opened
 * and lost a column for good once a record beside it had closed: the first was judged with the
 * slack and the second without it. The {@link ROUNDING} goes with it, since the remembered width is
 * compared with the one the observer reports: a list of 908.7 is drawn as one of 909.
 *
 * <p>A column the reader switched on where the width had dropped it is left out of the reading: the
 * table scrolls sideways for that column alone, and the others are the ones the list draws without it.
 *
 * <p>`reportedWidth` is the width the render being measured decided its columns from, as
 * `useContainerWidth` returned it. A reading is remembered only when the container still has that
 * width: where it differs, the observer has yet to deliver the width the table is drawn in, and the
 * columns on screen were chosen for another one. That pass records nothing. The delivery renders
 * the caller again, and that render is measured.
 */
export function measureTableNeed(container: HTMLElement | null, reportedWidth: number): number | null {
  if (!container || reportedWidth === 0) return null;
  const width = container.clientWidth;
  if (Math.abs(width - reportedWidth) > SLACK) return null;
  const drawn = drawnTableWidth(container);
  if (drawn === null) return null;
  const need = Math.ceil(drawn - askedWidth(container));
  return need > Math.max(width, reportedWidth) + SLACK ? need - SLACK - ROUNDING : null;
}
