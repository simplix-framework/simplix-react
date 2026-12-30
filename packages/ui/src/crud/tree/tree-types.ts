import type { ReactNode } from "react";

/**
 * Internal metadata injected into flattened tree rows for rendering.
 *
 * @remarks
 * These fields are added by `treeToFlat()` and consumed by `CrudTree.Table`
 * to render indentation, expand/collapse chevrons, and loading states.
 */
export interface TreeNodeMetadata {
  /** Nesting depth (0 = root). */
  _treeDepth: number;
  /** Whether this node has children. */
  _hasChildren: boolean;
  /** Whether this node is currently expanded. */
  _isExpanded: boolean;
  /** Whether this node's children are loading (for lazy loading). */
  _isLoading?: boolean;
}

/**
 * Configuration for tree data structure mapping.
 *
 * @typeParam T - Tree node data type.
 */
export interface TreeConfig<T> {
  /** Field name for node ID. Defaults to `"id"`. */
  idField?: keyof T & string;
  /** Field name for parent ID (flat-list mode). */
  parentIdField?: keyof T & string;
  /** Field name for nested children array. Defaults to `"children"`. */
  childrenField?: keyof T & string;
  /** Number of levels to expand initially. Defaults to `1`. */
  initialExpandedDepth?: number;
  /**
   * A node that is in sight from the start however deep it stands: the nodes it stands under are expanded beside
   * the initial levels. For a page opened at a record. A tree that comes back as the reader left it stays as it is.
   */
  initialRevealedId?: string | null;
  /**
   * The node the reader is at: the record that is open beside the tree, or that was closed to it. The nodes it stands
   * under are expanded, whatever else is folded, when another node is named, when the tree comes to hold it, and when
   * it moves under another node, and a row that is out of sight then is scrolled to. What the reader folds after that
   * stays folded. The node a tree is drawn with first is scrolled to only where the tree was opened anew, which one with
   * a `placeKey` under a `ListPlaceProvider` can tell from a reader who comes back.
   */
  revealedId?: string | null;
}

/**
 * Configuration for drag-and-drop reordering within a tree level.
 *
 * @typeParam T - Tree node data type.
 */
export interface TreeReorderConfig<T> {
  /** Field name for sort order (e.g. `"displayOrder"`). */
  orderField: keyof T & string;
  /** Field name for node ID. Defaults to `"id"`. */
  idField?: keyof T & string;
  /** Called after reorder with the parent ID and reordered sibling items. */
  onReorder: (parentId: string | null, items: T[]) => void | Promise<void>;
}

/**
 * Configuration for moving a node to a different parent in the tree.
 *
 * @typeParam T - Tree node data type.
 */
export interface TreeMoveConfig<T> {
  /** Field name for node ID. Defaults to `"id"`. */
  idField?: keyof T & string;
  /** Field name for parent ID. */
  parentIdField?: keyof T & string;
  /** Extract a display name from a node for the move dialog. */
  getDisplayName: (item: T) => string | ReactNode;
  /** Called when the user confirms the move. `null` parent means root level. */
  onMove: (itemId: string, newParentId: string | null) => void | Promise<void>;
}
