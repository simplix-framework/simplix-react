import { useTranslation } from "@simplix-react/i18n/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { OptionsUnread } from "../../crud/entity/options-read";
import type { CommonFieldProps } from "../../crud/shared/types";
import type { TreeConfig } from "../../crud/tree/tree-types";
import { filterTreeWithAncestors } from "../../crud/tree/tree-utils";
import { FieldChevron } from "../../base/inputs/field-chevron";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { Stack } from "../../primitives";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import { describedByIds } from "../../utils/described-by";
import { comboboxPanelStyle, comboboxSearchStyle, comboboxStatusStyle } from "./combobox-field.style";
import { FieldWrapper } from "../shared/field-wrapper";
import { SearchedListStatus } from "../../base/inputs/searched-list-status";
import { OptionsFailure } from "./options-failure";
import { multiSelectChipStyle, multiSelectChipsStyle, multiSelectRemoveStyle } from "./multi-select-field.style";
import {
  treeMultiSelectBoxStyle,
  treeMultiSelectOpenStyle,
  treeMultiSelectPlaceholderStyle,
  treeSelectCascadeStyle,
  treeSelectCheckEndStyle,
  treeSelectCheckStyle,
  treeSelectChooseStyle,
  treeSelectIconStyle,
  treeSelectLimitCountStyle,
  treeSelectLimitStyle,
  treeSelectRowStyle,
  treeSelectToggleStyle,
} from "./tree-select-field.style";
import { TreeNodeName } from "./tree-node-name";
import { isBranchNode, pickableItemIds, soleRootId, treePickCount, type TreeNodeRules } from "./tree-node-rules";
import { focusSearchUnlessTouch } from "./popover-search-focus";
import { treeKeyDown, treeRowAttributes } from "./tree-keys";

// ── Icons ──

function ChevronRightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M2 4.5C2 3.67 2.67 3 3.5 3H6l1.5 1.5H12.5C13.33 4.5 14 5.17 14 6V11.5C14 12.33 13.33 13 12.5 13H3.5C2.67 13 2 12.33 2 11.5V4.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true" {...slotAttributes(treeSelectCheckStyle, {})}>
      <path d="M13 5L6.5 11.5L3 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RemoveIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 15 15" fill="none" className="h-3 w-3" aria-hidden="true">
      <path
        d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}

// ── Tree walking ──

/** How much of a branch is selected. A leaf is only ever "none" or "all". */
type BranchState = "none" | "some" | "all";

/** Whether none, some, or all of `leaves` are selected. */
function branchState(leaves: string[], selected: Set<string>): BranchState {
  const on = leaves.filter((leaf) => selected.has(leaf)).length;
  if (on === 0) return "none";
  return on === leaves.length ? "all" : "some";
}

/** The node carrying `id`, or null when the tree does not hold it. */
function findNode<T>(items: T[], id: string, idField: string, childrenField: string): T | null {
  for (const item of items) {
    if (String((item as Record<string, unknown>)[idField]) === id) return item;
    const children = ((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? [];
    const hit = findNode(children, id, idField, childrenField);
    if (hit) return hit;
  }
  return null;
}

/** One chip in the field box. `ids` is what removing it clears. */
interface TreeChip<T> {
  key: string;
  label: ReactNode;
  ids: string[];
  /** The node the chip stands for; none for a stored id the tree does not hold. */
  item?: T;
  /** The icon the node rule gives the node, drawn before the label. */
  icon?: ReactNode;
}

/**
 * One chip per selected leaf — except that a selectable branch whose pickable leaves are ALL
 * selected collapses into a single chip carrying every one of them, its label given the count.
 * Picking a building of twelve floors then costs one chip instead of twelve, and removing that
 * chip clears all twelve.
 */
function chipsOf<T>(
  items: T[],
  selected: Set<string>,
  idField: string,
  childrenField: string,
  rules: TreeNodeRules<T>,
  label: (item: T, count?: number) => string | ReactNode,
): TreeChip<T>[] {
  const out: TreeChip<T>[] = [];
  for (const item of items) {
    const id = String((item as Record<string, unknown>)[idField]);
    const children = ((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? [];
    if (!isBranchNode(item, childrenField, rules)) {
      if (selected.has(id)) out.push({ key: id, label: label(item), ids: [id], item });
      continue;
    }
    const leaves = pickableItemIds(item, idField, childrenField, rules);
    const collapses = (rules.isSelectable?.(item) ?? true) && leaves.length > 0 && branchState(leaves, selected) === "all";
    if (collapses) {
      out.push({ key: id, label: label(item, leaves.length), ids: leaves, item });
    } else {
      out.push(...chipsOf(children, selected, idField, childrenField, rules, label));
    }
  }
  return out;
}

/** How one row of the tree reads: whether it has a checkbox, how full it is, and why it is shut. */
interface RowInfo {
  /** The row can be checked; a folder that cannot be picked only opens. */
  checkable: boolean;
  state: BranchState;
  disabled: boolean;
  /** Why this one cannot be picked (`getDisabledReason`): said beside its name. */
  reason?: string;
  /** Why the row is shut for another cause (the cap, which the line under the list counts; an empty folder): its tooltip. */
  tip?: string;
}

// ── Recursive tree item ──

interface TreeMultiSelectItemProps<T> {
  item: T;
  depth: number;
  idField: string;
  childrenField: string;
  getDisplayName: (item: T) => string | ReactNode;
  getIcon?: (item: T) => ReactNode;
  describe: (item: T) => RowInfo;
  /** The name of the button that opens a branch, and of the one that closes it. */
  expandLabel: string;
  collapseLabel: string;
  expandedIds: Set<string>;
  selectionMode: "node" | "leaf-cascade";
  Checkbox: ReturnType<typeof useFlatUIComponents>["Checkbox"];
  /** Whether the node's own name holds the search text; false while nothing is searched. */
  named: (item: T) => boolean;
  /** Whether something is typed, so that the rows are what was found. */
  searching: boolean;
  onToggleSelect: (id: string) => void;
  onToggleExpand: (id: string) => void;
}

function TreeMultiSelectItem<T>({
  item,
  depth,
  idField,
  childrenField,
  getDisplayName,
  getIcon,
  describe,
  expandLabel,
  collapseLabel,
  expandedIds,
  selectionMode,
  Checkbox,
  named,
  searching,
  onToggleSelect,
  onToggleExpand,
}: TreeMultiSelectItemProps<T>) {
  const id = String((item as Record<string, unknown>)[idField]);
  const children = ((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? [];
  const hasChildren = children.length > 0;
  const isExpanded = expandedIds.has(id);
  const cascade = selectionMode === "leaf-cascade";
  const info = describe(item);
  // In cascade mode a branch that is only partly selected must not read as picked, so the row
  // highlight follows the full state rather than mere membership.
  const isSelected = info.state === "all";
  const displayName = getDisplayName(item);
  const ruleIcon = getIcon?.(item);
  const icon = ruleIcon != null ? <span {...slotAttributes(treeSelectIconStyle, {})}>{ruleIcon}</span> : <FolderIcon />;

  return (
    <>
      {/* Expanding a branch and selecting it are two different acts, so they are two sibling
          controls inside the row rather than one nested in the other — a control inside a control
          leaves the keyboard and assistive technology to guess which of the two a press belongs
          to, and the guesses disagree. */}
      <span
        className="flex w-full items-center"
        data-tree-select-id={id}
        title={info.tip}
        {...slotAttributes(treeSelectRowStyle, {
          selected: isSelected,
          hoverable: !isSelected && !info.disabled,
          disabled: info.disabled,
          dim: info.reason ? "muted" : info.disabled ? "faint" : "none",
        })}
        {...treeRowAttributes(depth, hasChildren ? (isExpanded ? "open" : "closed") : undefined, !info.checkable || info.disabled ? undefined : named(item) ? "match" : "yes")}
      >
        <span className="shrink-0" style={{ width: depth * 16 }} />
        <button
          type="button"
          // The left and right arrows of the row open and close it, so Tab passes over it.
          tabIndex={-1}
          data-tree-toggle=""
          aria-label={hasChildren ? (isExpanded ? collapseLabel : expandLabel) : undefined}
          className={cn(
            "inline-flex h-4 w-4 shrink-0 items-center justify-center",
            !hasChildren && "invisible",
          )}
          {...slotAttributes(treeSelectToggleStyle, { branch: hasChildren })}
          onClick={() => {
            if (hasChildren) onToggleExpand(id);
          }}
        >
          {hasChildren ? (isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />) : null}
        </button>
        {!info.checkable ? (
          // A folder that cannot be picked opens and closes on its name.
          <button
            type="button"
            aria-disabled={info.disabled || undefined}
            aria-expanded={hasChildren ? isExpanded : undefined}
            onClick={() => {
              // A press on the name of an organization folds nothing away that a search has found; its arrow does.
              if (hasChildren && !(searching && isExpanded)) onToggleExpand(id);
            }}
            className="flex min-w-0 flex-1 items-center"
            {...slotAttributes(treeSelectChooseStyle, {})}
          >
            {icon}
            <TreeNodeName name={displayName} />
          </button>
        ) : cascade ? (
          <span
            className="flex min-w-0 flex-1 items-center"
            {...slotAttributes(treeSelectCascadeStyle, {})}
          >
            <Checkbox
              checked={info.state === "all" ? true : info.state === "some" ? "indeterminate" : false}
              disabled={info.disabled}
              onCheckedChange={() => onToggleSelect(id)}
              aria-label={typeof displayName === "string" ? displayName : undefined}
              aria-description={info.reason ?? info.tip}
            />
            {ruleIcon != null ? icon : null}
            {info.reason ? <TreeNodeName name={displayName} reason={info.reason} /> : <span className="truncate">{displayName}</span>}
          </span>
        ) : (
          <button
            type="button"
            disabled={info.disabled}
            aria-description={info.reason ?? info.tip}
            onClick={() => onToggleSelect(id)}
            className={cn("flex min-w-0 flex-1 items-center", info.disabled && "cursor-not-allowed")}
            {...slotAttributes(treeSelectChooseStyle, {})}
          >
            {icon}
            <TreeNodeName name={displayName} reason={info.reason} />
            {isSelected && (
              <span className="shrink-0" {...slotAttributes(treeSelectCheckEndStyle, {})}><CheckIcon /></span>
            )}
          </button>
        )}
      </span>
      {hasChildren && isExpanded && children.map((child) => (
        <TreeMultiSelectItem
          key={String((child as Record<string, unknown>)[idField])}
          item={child}
          depth={depth + 1}
          idField={idField}
          childrenField={childrenField}
          getDisplayName={getDisplayName}
          getIcon={getIcon}
          describe={describe}
          expandLabel={expandLabel}
          collapseLabel={collapseLabel}
          expandedIds={expandedIds}
          selectionMode={selectionMode}
          Checkbox={Checkbox}
          named={named}
          searching={searching}
          onToggleSelect={onToggleSelect}
          onToggleExpand={onToggleExpand}
        />
      ))}
    </>
  );
}

// ── TreeMultiSelectField ──

export interface TreeMultiSelectFieldProps<T> extends CommonFieldProps, TreeNodeRules<T> {
  /** Currently selected item ids. */
  value: string[];
  /** Called with the full selection whenever an item is toggled or removed. */
  onChange: (value: string[]) => void;
  /**
   * The nodes to pick from. A tree with one root opens with that root expanded, since nothing
   * under it can be picked until it is opened; a tree of several roots stands closed.
   */
  treeData: T[];
  isLoading?: boolean;
  /**
   * Why the nodes could not be read (`optionsUnread`), as on `ComboboxField`. `denied` closes the
   * field and says under it that this account may not read the list; `failed` says so in the open
   * list, with a retry where `onRetry` is given. Neither is drawn as "no results", and a value whose
   * node is not there is not told as its id meanwhile.
   */
  unread?: OptionsUnread;
  onRetry?: () => void;
  /**
   * What the open tree says where nothing was found, in place of the package's `list.noResults`: a
   * list that holds some of the records a reader knows says here which ones, or a name that is
   * missing reads as misspelled.
   */
  emptyMessage?: string;
  config?: Pick<TreeConfig<T>, "idField" | "childrenField">;
  getDisplayName?: (item: T) => string | ReactNode;
  /**
   * What the closed field reads while nothing is picked. It defaults to the package's
   * `field.selectOption` ("Select..."), the prompt a closed combobox shows, since a closed field
   * is pressed to pick and not to search: pass the sentence that says what is picked here. The
   * search box of the open tree reads `tree.searchPlaceholder`.
   */
  placeholder?: string;
  /** Maximum number of selections allowed. */
  maxCount?: number;
  /**
   * Selection mode.
   *
   * `"node"` (default) — every node selects on its own and its id enters `value`.
   *
   * `"leaf-cascade"` — only leaf ids enter `value`; a branch renders a tri-state checkbox
   * computed from the leaves beneath it, and toggling it selects or clears all of them. Use it
   * where the branch level is a grouping the caller does not store — a building over its floors,
   * a category over its items. Under node rules the leaves are the pickable items only
   * (`isBranch`, `isSelectable`, `getDisabledReason`), and a branch whose pick would pass
   * `maxCount`, or that holds nothing to pick, is shut with the reason as its tooltip.
   */
  selectionMode?: "node" | "leaf-cascade";
  /**
   * Label for a selected item's chip, when it must differ from its row label. A leaf row sitting
   * inside its branch can be named `1층`, while the chip that stands alone outside the tree needs
   * `본관 1층` to stay unambiguous. Defaults to `getDisplayName`. `count` is given for the one
   * chip a fully picked branch collapses into, the number of items it stands for (「영업1팀 3명」);
   * the unit is the caller's.
   */
  getChipLabel?: (item: T, count?: number) => string | ReactNode;
  /**
   * The id of a node the reader came for: when the tree opens, the branches above it are opened
   * and its row is scrolled into view, so it does not have to be looked for. It selects nothing.
   */
  revealId?: string;
}

/**
 * Multi-select variant of {@link TreeSelectField}: picks any number of nodes
 * from a hierarchical dataset. Selected nodes render as removable badge chips
 * in the trigger; the popover keeps the tree open across toggles and supports
 * search with ancestor-preserving filtering.
 *
 * @example
 * ```tsx
 * <TreeMultiSelectField<OrgNode>
 *   label="Organizations"
 *   value={orgIds}
 *   onChange={setOrgIds}
 *   treeData={orgTree}
 *   config={{ idField: "orgId", childrenField: "children" }}
 *   getDisplayName={(org) => org.orgName}
 * />
 * ```
 */
export function TreeMultiSelectField<T>({
  value,
  onChange,
  treeData,
  isLoading,
  unread,
  onRetry,
  emptyMessage,
  config,
  getDisplayName: getDisplayNameProp,
  getChipLabel: getChipLabelProp,
  revealId,
  placeholder,
  maxCount,
  selectionMode = "node",
  getIcon,
  isBranch,
  isSelectable,
  getDisabledReason,
  label,
  labelKey,
  error,
  description,
  required,
  disabled: disabledProp,
  warning,
  className,
  ...variantProps
}: TreeMultiSelectFieldProps<T>) {
  const { Badge, Checkbox, Input, Popover, PopoverAnchor, PopoverTrigger, PopoverContent } = useFlatUIComponents();
  const boxRef = useRef<HTMLSpanElement>(null);
  const { t } = useTranslation("simplix/ui");
  // A list this account may not read opens nothing: there is no search to offer.
  const disabled = disabledProp || unread === "denied";
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const idField = (config?.idField ?? "id") as string;
  const childrenField = (config?.childrenField ?? "children") as string;

  const getDisplayName = useMemo(
    () => getDisplayNameProp ?? ((item: T) => String((item as Record<string, unknown>).name ?? (item as Record<string, unknown>)[idField])),
    [getDisplayNameProp, idField],
  );

  const selectedIds = useMemo(() => new Set(value), [value]);

  const rules = useMemo<TreeNodeRules<T>>(
    () => ({ getIcon, isBranch, isSelectable, getDisabledReason }),
    [getIcon, isBranch, isSelectable, getDisabledReason],
  );

  // Every node by its id, for the chips of stored ids.
  const itemById = useMemo(() => {
    const map = new Map<string, T>();
    function walk(items: T[]) {
      for (const item of items) {
        map.set(String((item as Record<string, unknown>)[idField]), item);
        const children = ((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? [];
        if (children.length > 0) walk(children);
      }
    }
    walk(treeData);
    return map;
  }, [treeData, idField, childrenField]);

  const cascade = selectionMode === "leaf-cascade";
  const describe = useCallback(
    (item: T): RowInfo => {
      const id = String((item as Record<string, unknown>)[idField]);
      const selectable = rules.isSelectable?.(item) ?? true;
      // A node that only opens but has nothing under it (a department with no staff) reads as
      // shut, so it never looks like a control that does nothing.
      const empty = (((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? []).length === 0;
      const onlyOpens = (state: BranchState): RowInfo => ({
        checkable: false,
        state,
        disabled: empty,
        ...(empty && isBranchNode(item, childrenField, rules) ? { tip: t("tree.nothingToPick") } : {}),
      });
      if (cascade && isBranchNode(item, childrenField, rules)) {
        if (!selectable) return onlyOpens("none");
        const leaves = pickableItemIds(item, idField, childrenField, rules);
        const state = branchState(leaves, selectedIds);
        if (leaves.length === 0) return { checkable: true, state, disabled: true, tip: t("tree.nothingToPick") };
        const count = value.length + leaves.filter((leaf) => !selectedIds.has(leaf)).length;
        if (state !== "all" && maxCount != null && count > maxCount) {
          return { checkable: true, state, disabled: true, tip: t("tree.overLimit", { count, max: maxCount }) };
        }
        return { checkable: true, state, disabled: false };
      }
      const state: BranchState = selectedIds.has(id) ? "all" : "none";
      if (!selectable) return onlyOpens(state);
      const reason = rules.getDisabledReason?.(item);
      if (reason !== undefined) return { checkable: true, state, disabled: true, ...(reason ? { reason } : {}) };
      if (state === "none" && maxCount != null && value.length >= maxCount) {
        return { checkable: true, state, disabled: true, tip: t("tree.limitReached", { max: maxCount }) };
      }
      return { checkable: true, state, disabled: false };
    },
    [cascade, rules, idField, childrenField, selectedIds, value.length, maxCount, t],
  );

  const named = useCallback(
    (item: T) => search.trim() !== "" && String(getDisplayName(item) ?? "").toLowerCase().includes(search.trim().toLowerCase()),
    [search, getDisplayName],
  );

  const filteredData = useMemo(() => {
    if (!search.trim()) return treeData;
    return filterTreeWithAncestors(
      treeData,
      named,
      { idField: idField as keyof T & string, childrenField: childrenField as keyof T & string },
      // A search that names a folder shows what is in it: the people of an organization.
      { withDescendants: true },
    );
  }, [treeData, search, named, idField, childrenField]);
  // A branch that only stands for the items under it (`leaf-cascade`) is counted by them.
  const foundCount = useMemo(
    () => treePickCount(filteredData, childrenField, cascade ? { ...rules, isSelectable: (item) => !isBranchNode(item, childrenField, rules) && (rules.isSelectable?.(item) ?? true) } : rules),
    [filteredData, childrenField, rules, cascade],
  );

  // The branches above the node the reader came for, from the root down; none when it is not in the tree.
  const revealPath = useMemo(() => {
    if (!revealId) return [] as string[];
    function walk(items: T[], above: string[]): string[] | null {
      for (const item of items) {
        const id = String((item as Record<string, unknown>)[idField]);
        if (id === revealId) return above;
        const children = ((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? [];
        const found = children.length > 0 ? walk(children, [...above, id]) : null;
        if (found) return found;
      }
      return null;
    }
    return walk(treeData, []) ?? [];
  }, [treeData, revealId, idField, childrenField]);
  const revealKey = revealPath.join("/");

  // The ids a search leaves, as one value: a caller that hands a fresh tree array on every render
  // names the same nodes, and the open branches must not start over for that.
  const searching = search.trim() !== "";
  const matchedKey = useMemo(() => {
    if (!searching) return "";
    const ids: string[] = [];
    function collectIds(items: T[]) {
      for (const item of items) {
        ids.push(String((item as Record<string, unknown>)[idField]));
        const children = ((item as Record<string, unknown>)[childrenField] as T[]) ?? [];
        if (children.length > 0) collectIds(children);
      }
    }
    collectIds(filteredData);
    return ids.join("\u0000");
  }, [filteredData, searching, idField, childrenField]);

  // A tree with one root shows nothing to pick until that root is opened, so it starts open. Held
  // as the id, so a caller that hands a fresh tree array on every render names the same root.
  const openRootId = useMemo(() => soleRootId(treeData, idField, childrenField) ?? "", [treeData, idField, childrenField]);

  useEffect(() => {
    // With no search the tree stands closed, but for its root when it has only one and for the
    // branches above the node the reader came for; a search opens every branch it leaves. A branch
    // the reader opens or closes stays as they left it until the search, the only root or the node
    // they came for changes.
    if (!searching) setExpandedIds(new Set([...(openRootId ? [openRootId] : []), ...(revealKey ? revealKey.split("/") : [])]));
    else setExpandedIds(new Set(matchedKey.split("\u0000")));
  }, [searching, matchedKey, revealKey, openRootId]);

  // Once the tree is open the row of that node is brought into view.
  useEffect(() => {
    if (!open || !revealId || typeof document === "undefined") return;
    const frame = requestAnimationFrame(() => {
      document.querySelector(`[data-tree-select-id="${CSS.escape(revealId)}"]`)?.scrollIntoView?.({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, revealId]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelect = useCallback(
    (id: string) => {
      const target = itemById.get(id);
      if (target && describe(target).disabled) return;
      if (selectionMode !== "leaf-cascade") {
        if (selectedIds.has(id)) {
          onChange(value.filter((v) => v !== id));
        } else {
          if (maxCount != null && value.length >= maxCount) return;
          onChange([...value, id]);
        }
        return;
      }
      const node = findNode(treeData, id, idField, childrenField);
      if (!node) return;
      const leaves = pickableItemIds(node, idField, childrenField, rules);
      if (branchState(leaves, selectedIds) === "all") {
        // Clearing a branch touches only its own leaves — the same leaf reached through another
        // branch keeps standing.
        const drop = new Set(leaves);
        onChange(value.filter((v) => !drop.has(v)));
        return;
      }
      const next = [...value, ...leaves.filter((leaf) => !selectedIds.has(leaf))];
      // All or nothing: a branch that would overrun the cap applies none of its leaves, because
      // a half-applied branch reads as a press that did not register.
      if (maxCount != null && next.length > maxCount) return;
      onChange(next);
    },
    [value, selectedIds, onChange, maxCount, selectionMode, treeData, idField, childrenField, rules, itemById, describe],
  );

  const removeSelected = useCallback(
    (ids: string[]) => {
      const drop = new Set(ids);
      onChange(value.filter((v) => !drop.has(v)));
    },
    [value, onChange],
  );

  const chipLabel = useMemo<(item: T, count?: number) => string | ReactNode>(
    () => getChipLabelProp ?? ((item: T) => getDisplayName(item)),
    [getChipLabelProp, getDisplayName],
  );
  const allChips = useMemo<TreeChip<T>[]>(() => {
    const withIcon = (chip: TreeChip<T>): TreeChip<T> => (chip.item && getIcon ? { ...chip, icon: getIcon(chip.item) } : chip);
    const ofId = (id: string): TreeChip<T> => {
      const item = itemById.get(id);
      return item ? { key: id, label: chipLabel(item), ids: [id], item } : { key: id, label: id, ids: [id] };
    };
    if (selectionMode !== "leaf-cascade") return value.map(ofId).map(withIcon);
    const drawn = chipsOf(treeData, selectedIds, idField, childrenField, rules, chipLabel);
    // A stored id the tree no longer offers as an item (a folder under rules, a node since
    // removed) keeps its own chip, so it can still be seen and removed.
    const covered = new Set(drawn.flatMap((chip) => chip.ids));
    return [...drawn, ...value.filter((id) => !covered.has(id)).map(ofId)].map(withIcon);
  }, [selectionMode, treeData, selectedIds, idField, childrenField, rules, chipLabel, value, itemById, getIcon]);
  // Stored ids whose nodes are not here are told as ids only once the tree was read: before that
  // nobody can name them, so one sentence stands for all of them and none can be removed unseen.
  const unnamed = isLoading ? t("common.loading") : unread === "failed" ? t("field.optionsFailed") : unread === "denied" ? "" : undefined;
  const chips = unnamed === undefined ? allChips : allChips.filter((chip) => chip.item !== undefined);
  const nameless = chips.length < allChips.length;

  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      error={error}
      warning={unread === "denied" ? t("field.optionsDenied") : warning}
      description={description}
      required={required}
      disabled={disabled}
      className={className}
      {...variantProps}
    >
      {({ id, labelId, describedBy }) => (
        <Popover open={open} onOpenChange={(v) => { if (disabled) return; setOpen(v); }}>
          {/* The box holds a remove button per selected chip, so it anchors the
              popover and the chevron beside them triggers it. A trigger on the box
              would nest a control inside a control, and the keyboard and assistive
              technology would have to guess which of the two a press belongs to. */}
          <PopoverAnchor asChild>
            <span
              ref={boxRef}
              className="flex min-h-8 w-full items-center"
              {...slotAttributes(treeMultiSelectBoxStyle, { disabled: !!disabled, invalid: !!error })}
              onMouseDown={(e) => {
                // A press on the box's own surface reaches the same popover the
                // chevron opens; a press on a chip's remove button does not.
                if (disabled || (e.target as HTMLElement).closest("button")) return;
                e.preventDefault();
                setOpen((v) => !v);
              }}
            >
              <span
                className="flex flex-1 flex-wrap items-center overflow-hidden"
                {...slotAttributes(multiSelectChipsStyle, {})}
              >
                {allChips.length === 0 && (
                  <span className="truncate" {...slotAttributes(treeMultiSelectPlaceholderStyle, {})}>
                    {placeholder ?? t("field.selectOption")}
                  </span>
                )}
                {nameless && unnamed && (
                  <span className="truncate" {...slotAttributes(treeMultiSelectPlaceholderStyle, {})}>
                    {unnamed}
                  </span>
                )}
                {chips.map((chip, index) => (
                  <Badge
                    key={chip.key}
                    data-testid="tree-chip"
                    variant="secondary"
                    className="shrink-0 h-5"
                  {...partAttributes(multiSelectChipStyle, {})}
                  >
                    {chip.icon != null ? <span {...slotAttributes(treeSelectIconStyle, {})}>{chip.icon}</span> : null}
                    <span id={`${id}-chosen-${index}`}>{chip.label}</span>
                    {!disabled && (
                      <button
                        type="button"
                        onClick={() => removeSelected(chip.ids)}
                        {...slotAttributes(multiSelectRemoveStyle, {})}
                        aria-label={t("field.removeOption", {
                          label: String(chip.label),
                        })}
                      >
                        <RemoveIcon />
                      </button>
                    )}
                  </Badge>
                ))}
              </span>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  id={id}
                  role="combobox"
                  aria-expanded={open}
                  aria-labelledby={labelId}
                  // The chips stand beside the control, so what was chosen is its description.
                  aria-describedby={describedByIds(...chips.map((_, index) => `${id}-chosen-${index}`), describedBy)}
                  aria-label={variantProps.layout === "hidden" ? label : undefined}
                  aria-invalid={error ? true : undefined}
                  disabled={disabled}
                  className="flex shrink-0 items-center"
                  {...slotAttributes(treeMultiSelectOpenStyle, {})}
                >
                  <FieldChevron />
                </button>
              </PopoverTrigger>
            </span>
          </PopoverAnchor>
          <PopoverContent
            flush
            className="w-[var(--radix-popover-trigger-width)]"
            align="start"
            aria-label={label || t("field.optionList")}
            onOpenAutoFocus={focusSearchUnlessTouch}
            // The box is the anchor, not the trigger, so Radix reads a press on a
            // chip as an outside press. Keep those from dismissing.
            onInteractOutside={(e) => {
              if (boxRef.current?.contains(e.target as Node)) e.preventDefault();
            }}
          >
            <Stack gap="none" onKeyDown={treeKeyDown} {...partAttributes(comboboxPanelStyle, {})}>
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("tree.searchPlaceholder")}
                aria-label={label ? t("field.searchIn", { label }) : t("tree.searchPlaceholder")}
                {...partAttributes(comboboxSearchStyle, {})}
              />
              <div className="max-h-60 overflow-y-auto">
                {isLoading ? (
                  <p {...slotAttributes(comboboxStatusStyle, { kind: "empty" })}>
                    {t("common.loading")}
                  </p>
                ) : filteredData.length === 0 ? (
                  unread === undefined ? (
                    <p {...slotAttributes(comboboxStatusStyle, { kind: "empty" })}>
                      {emptyMessage ?? t("list.noResults")}
                    </p>
                  ) : null
                ) : (
                  filteredData.map((item) => (
                    <TreeMultiSelectItem
                      key={String((item as Record<string, unknown>)[idField])}
                      item={item}
                      depth={0}
                      idField={idField}
                      childrenField={childrenField}
                      getDisplayName={getDisplayName}
                      getIcon={getIcon}
                      describe={describe}
                      expandLabel={t("tree.expand")}
                      collapseLabel={t("tree.collapse")}
                      expandedIds={expandedIds}
                      selectionMode={selectionMode}
                      Checkbox={Checkbox}
                      named={named}
                      searching={searching}
                      onToggleSelect={toggleSelect}
                      onToggleExpand={toggleExpand}
                    />
                  ))
                )}
              </div>
              <SearchedListStatus query={search} count={foundCount} none={emptyMessage ?? t("list.noResults")} unanswered={isLoading || unread !== undefined} />
              {!isLoading && unread === "failed" ? <OptionsFailure onRetry={onRetry} /> : null}
              {maxCount != null && (
                <div
                  role="status"
                  aria-label={t("tree.pickedOfMax", { count: value.length, max: maxCount })}
                  className="flex items-center"
                  {...slotAttributes(treeSelectLimitStyle, {})}
                >
                  <span {...slotAttributes(treeSelectLimitCountStyle, {})}>
                    {value.length} / {maxCount}
                  </span>
                </div>
              )}
            </Stack>
          </PopoverContent>
        </Popover>
      )}
    </FieldWrapper>
  );
}
