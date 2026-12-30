/** What a reader does that says where a list is to stand: a row is not brought back any more. */
export const READER_ACTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * Brings a row in sight by the nearest edge, and again whenever what stands around it changes its size, until the reader
 * acts. A page that has just been opened is still taking its shape: a tree beside a record draws its rows anew once it has
 * measured its column, and the column may lose height to what is drawn under it. Brought in sight once, the row was left
 * past the foot of the box.
 *
 * A change of size is what is watched, and no scroll: a reader who moves the list with a screen reader, which tells the
 * page nothing, is not pulled back.
 *
 * @returns how to let go of the row
 * @internal
 */
export function keepInSight(row: HTMLElement): () => void {
  const show = () => row.scrollIntoView?.({ block: "nearest" });
  show();
  if (typeof ResizeObserver === "undefined") return () => undefined;
  const sizes = new ResizeObserver(show);
  // The boxes that scroll the row are among these, and so is the table, which grows with the rows over it.
  for (let around = row.parentElement; around && around !== document.body; around = around.parentElement) sizes.observe(around);
  const letGo = () => {
    sizes.disconnect();
    for (const act of READER_ACTS) window.removeEventListener(act, letGo, true);
  };
  for (const act of READER_ACTS) window.addEventListener(act, letGo, { capture: true, passive: true });
  return letGo;
}
