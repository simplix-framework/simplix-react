import { useState } from "react";

import { useMediaQuery } from "./use-media-query";

/** What {@link useHeldMediaQuery} answers. */
export interface HeldMediaQuery {
  /** Whether the query matches now. */
  readonly now: boolean;
  /** Whether it matched when what is open was opened; the same as `now` while nothing is open. */
  readonly held: boolean;
}

/**
 * A media query for a choice between two trees around something a reader works in.
 *
 * <p>React mounts a part anew in another branch of the tree, so a choice that follows the window
 * drops what was typed there when a phone is turned. The answer is held while the part is open, and
 * read again for the next one.
 *
 * @param query a CSS media query, as `useMediaQuery` takes it
 * @param open names what is open, or `undefined` while nothing is; another name reads the query again
 */
export function useHeldMediaQuery(query: string, open: string | undefined): HeldMediaQuery {
  const now = useMediaQuery(query);
  const [last, setLast] = useState({ open, matched: now });
  // Set while rendering, so no frame is drawn in the branch the part does not stand in.
  const stale = last.open !== open || (open === undefined && last.matched !== now);
  if (stale) setLast({ open, matched: now });
  return { now, held: stale ? now : last.matched };
}
