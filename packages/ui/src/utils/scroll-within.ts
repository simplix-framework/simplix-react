/**
 * Scrolls `box`, and nothing else, by the least distance that shows `child` whole: up when the child
 * starts above the box's view, down when it ends below it, not at all when it is already in view.
 *
 * `Element.scrollIntoView` scrolls every scrolling ancestor of the element, the page among them, so
 * a part that only keeps a row of its own list in view would pull the whole page to itself. A part
 * that draws a list inside a page uses this instead.
 */
export function scrollWithin(box: HTMLElement, child: HTMLElement): void {
  const view = box.getBoundingClientRect();
  const row = child.getBoundingClientRect();
  if (row.top < view.top) box.scrollTop -= view.top - row.top;
  else if (row.bottom > view.bottom) box.scrollTop += row.bottom - view.bottom;
}
