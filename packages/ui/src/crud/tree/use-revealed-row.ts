import { type RefObject, useEffect, useMemo, useRef } from "react";

import { keepInSight } from "../shared/keep-in-sight";
import type { TreeConfig } from "./tree-types";
import { wayTo } from "./use-tree-expansion";

/** @internal Options for the {@link useRevealedRow} hook. */
export interface UseRevealedRowOptions<T> {
  data: T[];
  config: TreeConfig<T>;
  expandedIds: ReadonlySet<string>;
  /** The tree was opened anew, and not by a reader who comes back to where they left it. */
  openedAnew: boolean;
}

/** What marks the row of `revealedId`, for whoever moves the tree meanwhile (`ListDetail` when its detail closes). */
export const REVEALED_ROW = '[data-revealed="true"]';

/**
 * Scrolls the tree to the row of `config.revealedId`, once the way to it is expanded: when another node is named, when
 * the tree comes to hold it, and when it moves under another node. A row in sight moves nothing, and one out of sight
 * comes in by the nearest edge, and stays there while the page takes its shape ({@link keepInSight}). The node a tree is
 * drawn with first is scrolled to where the tree was opened anew, at the address of a record. A reader who comes back finds
 * the place they left, which is kept elsewhere.
 *
 * @internal
 */
export function useRevealedRow<T>(container: RefObject<HTMLElement | null>, { data, config, expandedIds, openedAnew }: UseRevealedRowOptions<T>): void {
  const { revealedId } = config;
  const way = useMemo(() => wayTo(data, revealedId, config), [data, config, revealedId]);
  const place = way && [revealedId, ...way].join("\n");
  const open = way?.every((id) => expandedIds.has(id)) === true;
  const drawnWith = useRef(revealedId);
  const shownAt = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (place === undefined) return;
    if (!openedAnew && shownAt.current === undefined && revealedId === drawnWith.current) shownAt.current = place;
    if (!open || place === shownAt.current) return;
    shownAt.current = place;
    // A search may leave the row out.
    const row = container.current?.querySelector<HTMLElement>(REVEALED_ROW);
    if (!row) return;
    // The head of the table stays over the rows that scroll under it.
    row.style.scrollMarginTop = `${container.current?.querySelector("thead")?.offsetHeight ?? 0}px`;
    return keepInSight(row);
  }, [container, place, open, revealedId, openedAnew]);
}
