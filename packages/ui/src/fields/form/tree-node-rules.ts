import type { ReactNode } from "react";

/**
 * Per-node rules a tree select field takes, so one tree can hold several kinds of node: an
 * organization drawn as a folder that only opens, and the staff under it that are picked. Every
 * rule is optional; a field given none draws and picks every node as before.
 *
 * @typeParam T - Tree node data type.
 */
export interface TreeNodeRules<T> {
  /** Drawn before the node's name, in its row and in its chip; replaces the built-in folder icon. */
  getIcon?: (item: T) => ReactNode;
  /**
   * Whether the node is a folder. Defaults to "has children". A group with nothing under it is
   * still a folder, so `leaf-cascade` never stores it as an item.
   */
  isBranch?: (item: T) => boolean;
  /**
   * Whether the node can be picked. Defaults to true. A folder that cannot be picked shows no
   * checkbox, and its name opens and closes it.
   */
  isSelectable?: (item: T) => boolean;
  /**
   * Why a node that could be picked cannot be picked now. The node is drawn shut with the reason
   * in small text beside its name, since a tooltip is not there for a touch screen; an empty
   * string shuts it with no word, and `undefined` leaves it open.
   */
  getDisabledReason?: (item: T) => string | undefined;
}

function childrenOf<T>(item: T, childrenField: string): T[] {
  return ((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? [];
}

/**
 * The id of the tree's only root, when it has nodes under it. A tree with one root shows nothing
 * to pick until that root is opened, so a tree select field opens it from the start; over several
 * roots the reader chooses which to open, and `undefined` is returned.
 */
export function soleRootId<T>(items: T[], idField: string, childrenField: string): string | undefined {
  const [root] = items;
  if (items.length !== 1 || root === undefined || childrenOf(root, childrenField).length === 0) return undefined;
  return String((root as Record<string, unknown>)[idField]);
}

/** Whether `item` is a folder under `rules`. */
export function isBranchNode<T>(item: T, childrenField: string, rules: TreeNodeRules<T>): boolean {
  return rules.isBranch?.(item) ?? childrenOf(item, childrenField).length > 0;
}

/**
 * The ids `leaf-cascade` picks for `item`: the items under it (itself when it is not a folder)
 * that can be picked and carry no disabled reason.
 */
export function pickableItemIds<T>(item: T, idField: string, childrenField: string, rules: TreeNodeRules<T>): string[] {
  if (!isBranchNode(item, childrenField, rules)) {
    const pickable = (rules.isSelectable?.(item) ?? true) && rules.getDisabledReason?.(item) === undefined;
    return pickable ? [String((item as Record<string, unknown>)[idField])] : [];
  }
  return childrenOf(item, childrenField).flatMap((child) => pickableItemIds(child, idField, childrenField, rules));
}

/**
 * How many nodes a tree holds that are there to be picked, the branches included where they are: what a search is said to
 * have found. An organization that only opens is the way to the people under it and no result.
 */
export function treePickCount<T>(items: readonly T[], childrenField: string, rules: TreeNodeRules<T>): number {
  return items.reduce((count, item) => count + ((rules.isSelectable?.(item) ?? true) ? 1 : 0) + treePickCount(childrenOf(item, childrenField), childrenField, rules), 0);
}
