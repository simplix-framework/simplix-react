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

/**
 * The width the table drawn in `container` takes when that is more than the container holds: what
 * a list or a tree remembers as the width its table needs. `null` when the table fits, when none
 * is drawn, and when the reading is not one to remember.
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
  return drawn !== null && drawn > Math.max(width, reportedWidth) + SLACK ? drawn : null;
}
