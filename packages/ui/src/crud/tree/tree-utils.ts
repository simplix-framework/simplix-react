import type { TreeConfig, TreeNodeMetadata } from "./tree-types";

function getId<T>(item: T, config: TreeConfig<T>): string {
  const field = config.idField ?? ("id" as keyof T & string);
  return String((item as Record<string, unknown>)[field]);
}

function getChildren<T>(item: T, config: TreeConfig<T>): T[] {
  const field = config.childrenField ?? ("children" as keyof T & string);
  return ((item as Record<string, unknown>)[field] as T[] | undefined) ?? [];
}

/**
 * Convert recursive tree data to a flat array for table rendering.
 * Walks DFS, only expanding nodes present in expandedIds.
 */
export function treeToFlat<T>(
  data: T[],
  expandedIds: Set<string>,
  config: TreeConfig<T>,
  loadingIds?: Set<string>,
): Array<T & TreeNodeMetadata> {
  const result: Array<T & TreeNodeMetadata> = [];

  function walk(items: T[], depth: number) {
    for (const item of items) {
      const id = getId(item, config);
      const children = getChildren(item, config);
      const hasChildren = children.length > 0;
      const isExpanded = expandedIds.has(id);

      result.push({
        ...item,
        _treeDepth: depth,
        _hasChildren: hasChildren,
        _isExpanded: isExpanded,
        _isLoading: loadingIds?.has(id),
      });

      if (hasChildren && isExpanded) {
        walk(children, depth + 1);
      }
    }
  }

  walk(data, 0);
  return result;
}

/** Get all node IDs from recursive tree (for expandAll). */
export function getAllNodeIds<T>(data: T[], config: TreeConfig<T>): string[] {
  const ids: string[] = [];

  function walk(items: T[]) {
    for (const item of items) {
      ids.push(getId(item, config));
      const children = getChildren(item, config);
      if (children.length > 0) {
        walk(children);
      }
    }
  }

  walk(data);
  return ids;
}

/** Get node IDs up to a certain depth (for initial expansion). */
export function getNodeIdsUpToDepth<T>(
  data: T[],
  depth: number,
  config: TreeConfig<T>,
): string[] {
  const ids: string[] = [];

  function walk(items: T[], currentDepth: number) {
    if (currentDepth >= depth) return;
    for (const item of items) {
      const children = getChildren(item, config);
      if (children.length > 0) {
        ids.push(getId(item, config));
        walk(children, currentDepth + 1);
      }
    }
  }

  walk(data, 0);
  return ids;
}

/** Get all descendant IDs of a node (for move dialog - prevent circular refs). */
export function getDescendantIds<T>(
  data: T[],
  nodeId: string,
  config: TreeConfig<T>,
): Set<string> {
  const descendants = new Set<string>();

  function findAndCollect(items: T[]): boolean {
    for (const item of items) {
      if (getId(item, config) === nodeId) {
        collectAll(getChildren(item, config));
        return true;
      }
      const children = getChildren(item, config);
      if (children.length > 0 && findAndCollect(children)) {
        return true;
      }
    }
    return false;
  }

  function collectAll(items: T[]) {
    for (const item of items) {
      descendants.add(getId(item, config));
      collectAll(getChildren(item, config));
    }
  }

  findAndCollect(data);
  return descendants;
}

/** Get ancestor IDs of a node (for expandToNode). */
export function getAncestorIds<T>(
  data: T[],
  targetId: string,
  config: TreeConfig<T>,
): string[] {
  const path: string[] = [];

  function walk(items: T[]): boolean {
    for (const item of items) {
      const id = getId(item, config);
      if (id === targetId) return true;
      const children = getChildren(item, config);
      if (children.length > 0) {
        path.push(id);
        if (walk(children)) return true;
        path.pop();
      }
    }
    return false;
  }

  walk(data);
  return path;
}

/** Get siblings (same parent children). */
export function getSiblings<T>(
  data: T[],
  parentId: string | null,
  config: TreeConfig<T>,
): T[] {
  if (parentId === null || parentId === undefined) return data;

  function find(items: T[]): T[] | null {
    for (const item of items) {
      if (getId(item, config) === parentId) {
        return getChildren(item, config);
      }
      const children = getChildren(item, config);
      if (children.length > 0) {
        const found = find(children);
        if (found) return found;
      }
    }
    return null;
  }

  return find(data) ?? [];
}

/**
 * Filter tree preserving ancestors of matching nodes.
 *
 * With `withDescendants`, a matching node also keeps every node under it, unfiltered: a search
 * that names an organization then shows its people.
 */
export function filterTreeWithAncestors<T>(
  data: T[],
  matchFn: (item: T) => boolean,
  config: TreeConfig<T>,
  options?: { withDescendants?: boolean },
): T[] {
  const childrenField = config.childrenField ?? ("children" as keyof T & string);

  function filterNodes(items: T[]): T[] {
    const result: T[] = [];
    for (const item of items) {
      const children = getChildren(item, config);
      const selfMatches = matchFn(item);
      if (selfMatches && options?.withDescendants) {
        result.push(item);
        continue;
      }
      const filteredChildren = children.length > 0 ? filterNodes(children) : [];

      if (selfMatches || filteredChildren.length > 0) {
        result.push({
          ...item,
          [childrenField]: filteredChildren,
        });
      }
    }
    return result;
  }

  return filterNodes(data);
}

/** How {@link mergeTree} reads its groups and items and builds its nodes. */
export interface MergeTreeOptions<G, I, N> {
  /** The id of a group, as {@link MergeTreeOptions.groupOf} names it. */
  getGroupId: (group: G) => string;
  /** The groups directly under a group. */
  getChildren: (group: G) => readonly G[] | undefined;
  /** The id of the group an item hangs under. */
  groupOf: (item: I) => string;
  /** The node of a group, given the nodes under it. */
  toGroupNode: (group: G, children: N[]) => N;
  /** The node of an item. */
  toItemNode: (item: I) => N;
}

/**
 * One tree of two kinds of record: a tree of groups (organizations) with a flat list of items
 * (staff) hung under the group each names. A group's children are its child groups first, then
 * its items in the order given. An item whose group is not in the tree is left out.
 *
 * The node ids must be unique across both kinds: the tree fields find, open and pick nodes by
 * id, so an organization and a person that share `7` would be taken for one node. Prefix them
 * where the two come from separate sequences, as the example does.
 *
 * @example
 * ```ts
 * const tree = mergeTree(organizations, staff, {
 *   getGroupId: (org) => org.id,
 *   getChildren: (org) => org.children,
 *   groupOf: (person) => person.orgId,
 *   toGroupNode: (org, children) => ({ id: `org:${org.id}`, name: org.name, kind: "org", children }),
 *   toItemNode: (person) => ({ id: `staff:${person.id}`, name: person.name, kind: "staff" }),
 * });
 * ```
 */
export function mergeTree<G, I, N>(groups: readonly G[], items: readonly I[], options: MergeTreeOptions<G, I, N>): N[] {
  const byGroup = new Map<string, I[]>();
  for (const item of items) {
    const groupId = options.groupOf(item);
    const list = byGroup.get(groupId);
    if (list) list.push(item);
    else byGroup.set(groupId, [item]);
  }
  function build(group: G): N {
    const childGroups = (options.getChildren(group) ?? []).map(build);
    const childItems = (byGroup.get(options.getGroupId(group)) ?? []).map(options.toItemNode);
    return options.toGroupNode(group, [...childGroups, ...childItems]);
  }
  return groups.map(build);
}
