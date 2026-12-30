import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { TreeConfig } from "./tree-types";
import { getAllNodeIds, getAncestorIds, getNodeIdsUpToDepth } from "./tree-utils";

/** @internal Options for the {@link useTreeExpansion} hook. */
export interface UseTreeExpansionOptions<T> {
  /** Flat or nested tree data array. */
  data: T[];
  /** Tree structure configuration (id field, children field, etc.). */
  config: TreeConfig<T>;
  /** The nodes the tree opens with in place of its initial levels: those a reader who comes back had left expanded. */
  leftExpandedIds?: readonly string[];
}

/** @internal The nodes a node stands under, or `undefined` where the tree does not hold it. */
export function wayTo<T>(data: T[], id: string | null | undefined, config: TreeConfig<T>): string[] | undefined {
  return id != null && getAllNodeIds(data, config).includes(id) ? getAncestorIds(data, id, config) : undefined;
}

/** The nodes an untouched tree stands with: its initial levels, and the way to each node it is to show. */
function openingIds<T>(data: T[], config: TreeConfig<T>): string[] {
  const ways = [config.initialRevealedId, config.revealedId].flatMap((id) => wayTo(data, id, config) ?? []);
  return [...getNodeIdsUpToDepth(data, config.initialExpandedDepth ?? 1, config), ...ways];
}

/** The nodes a tree is drawn with first. The node a page was opened at leaves the folds of a reader who comes back alone. */
function firstIds<T>(data: T[], config: TreeConfig<T>, left: readonly string[] | undefined): readonly string[] {
  if (!left) return openingIds(data, config);
  return config.revealedId === config.initialRevealedId ? left : [...left, ...(wayTo(data, config.revealedId, config) ?? [])];
}

/**
 * Return value of the {@link useTreeExpansion} hook.
 */
export interface UseTreeExpansionResult {
  /** Set of currently expanded node IDs. */
  expandedIds: Set<string>;
  /** Toggle a single node between expanded/collapsed. */
  toggleExpand: (id: string) => void;
  /** Expand all nodes in the tree. */
  expandAll: () => void;
  /** Collapse all nodes in the tree. */
  collapseAll: () => void;
  /** Check whether a specific node is expanded. */
  isExpanded: (id: string) => boolean;
  /** Expand all ancestor nodes to reveal a specific node. */
  expandToNode: (id: string) => void;
}

/**
 * Manage expand/collapse state for a tree data structure.
 *
 * @remarks
 * Initializes with nodes expanded up to `config.initialExpandedDepth` (default 1), and with the way to
 * `config.initialRevealedId`. `leftExpandedIds` stands in place of both. The way to `config.revealedId` is
 * expanded over either, each time that node or its place in the tree is another one.
 * Provides `expandAll`, `collapseAll`, and `expandToNode` for programmatic control.
 *
 * @typeParam T - Tree node data type.
 * @param options - Tree data and configuration.
 * @returns Expansion state and control functions.
 *
 * @example
 * ```ts
 * const { expandedIds, toggleExpand, expandAll } = useTreeExpansion({
 *   data: categories,
 *   config: { idField: "id", childrenField: "children" },
 * });
 * ```
 */
export function useTreeExpansion<T>({
  data,
  config,
  leftExpandedIds,
}: UseTreeExpansionOptions<T>): UseTreeExpansionResult {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(firstIds(data, config, leftExpandedIds)),
  );

  // Re-apply initial expansion on data changes until user manually interacts.
  // This handles async multi-stage loading (e.g. parent loads first, children later).
  const userHasInteracted = useRef(leftExpandedIds !== undefined);
  useEffect(() => {
    if (data.length === 0 || userHasInteracted.current) return;
    const ids = openingIds(data, config);
    setExpandedIds((prev) => (ids.every((id) => prev.has(id)) ? prev : new Set([...prev, ...ids])));
  }, [data, config]);

  // Where `revealedId` stood when it was brought in sight, so that a tree read again leaves a later fold alone. The way
  // to it is expanded in the very draw that holds it: a row that was folded away for one draw came back as another
  // element, and the focus in it was gone.
  const { initialRevealedId, revealedId } = config;
  const way = useMemo(() => wayTo(data, revealedId, config), [data, config, revealedId]);
  const place = way && [revealedId, ...way].join("\n");
  const [shownAt, setShownAt] = useState<string | undefined>(undefined);
  if (way && place !== shownAt) {
    setShownAt(place);
    // The node a tree is drawn with first was expanded by its opening levels, or stands as the reader left it.
    const asLeft = shownAt === undefined && revealedId === initialRevealedId;
    if (!asLeft && !way.every((id) => expandedIds.has(id))) setExpandedIds(new Set([...expandedIds, ...way]));
  }

  const toggleExpand = useCallback((id: string) => {
    userHasInteracted.current = true;
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    userHasInteracted.current = true;
    setExpandedIds(new Set(getAllNodeIds(data, config)));
  }, [data, config]);

  const collapseAll = useCallback(() => {
    userHasInteracted.current = true;
    setExpandedIds(new Set());
  }, []);

  const isExpanded = useCallback(
    (id: string) => expandedIds.has(id),
    [expandedIds],
  );

  const expandToNode = useCallback(
    (id: string) => {
      const ancestors = getAncestorIds(data, id, config);
      if (ancestors.length === 0) return;
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const ancestorId of ancestors) {
          next.add(ancestorId);
        }
        return next;
      });
    },
    [data, config],
  );

  return {
    expandedIds,
    toggleExpand,
    expandAll,
    collapseAll,
    isExpanded,
    expandToNode,
  };
}
