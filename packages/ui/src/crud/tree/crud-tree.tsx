import { useTranslation } from "@simplix-react/i18n/react";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  Children,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  type TableProps,
} from "../../base";
import { useUIDefaults } from "../../provider/ui-defaults-context";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { Flex, Stack } from "../../primitives";
import { cn } from "../../utils/cn";
import { slotAttributes, partAttributes } from "../../design/slot-style";
import {
  crudTreeEmptyStyle,
  crudTreeEmptyTextStyle,
  crudTreeExpandToggleStyle,
  crudTreeLabelStyle,
  crudTreeLeafDotStyle,
  crudTreeSearchClearStyle,
  crudTreeSearchIconStyle,
  crudTreeSearchInputStyle,
  crudTreeRowStyle,
  crudTreeSearchPopoverStyle,
  crudTreeSearchPopoverInputStyle,
  crudTreeSortButtonStyle,
  crudTreeSortIconStyle,
  crudTreeToggleStyle,
  crudTreeToolbarControlsStyle,
  crudTreeToolbarStyle,
} from "./crud-tree.style";
import type { ColumnInfo, EmptyReason, SortState } from "../shared";
import { useKeptListPlace, useOpenedListPlace } from "../shared/list-place";
import { ListTotalBadge } from "../shared/list-total-badge";
import { useDefaultDisplayZone } from "../shared/display-zone-context";
import { TableCardFrame, useTableCardFrame } from "../shared/table-card-frame";
import { renderCellContent } from "../shared/cell-content";
import { stabilizeColumnRenderers } from "../shared/stable-column-renderers";
import { useRowFocus } from "../shared/use-row-focus";
import { columnOrder, type ColumnSizing } from "../list/column-widths";
import type { ListColumnProps } from "../list/crud-list";
import { useContainerWidth } from "../list/use-container-width";
import { measureTableNeed } from "../list/table-need";
import { getActionColumnWidth, namedForRow, RowActionCell, type ActionVariant, type RowActionDef } from "../shared/row-actions";
import { ChevronsDownUpIcon, ChevronsUpDownIcon, MagnifyingGlassIcon, XIcon } from "../shared/icons";
import type { TreeConfig, TreeNodeMetadata } from "./tree-types";
import { useRevealedRow } from "./use-revealed-row";
import { useTreeExpansion } from "./use-tree-expansion";
import { filterTreeWithAncestors, getAllNodeIds, getNodeIdsUpToDepth, treeToFlat } from "./tree-utils";

// ── Icons ──

function ChevronRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SortIcon({ direction }: { direction: "asc" | "desc" | null }) {
  if (!direction) {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="inline-block" aria-hidden="true" {...slotAttributes(crudTreeSortIconStyle, { sorted: false })}>
        <path d="M8 4L11 7H5L8 4Z" fill="currentColor" />
        <path d="M8 12L5 9H11L8 12Z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="inline-block" aria-hidden="true" {...slotAttributes(crudTreeSortIconStyle, { sorted: true })}>
      {direction === "asc" ? (
        <path d="M8 4L11 8H5L8 4Z" fill="currentColor" />
      ) : (
        <path d="M8 12L5 8H11L8 12Z" fill="currentColor" />
      )}
    </svg>
  );
}

// ── Context ──

interface CrudTreeContextValue {
  columns: ColumnInfo[];
  setColumns: (cols: ColumnInfo[]) => void;
  expansion: {
    expandedCount: number;
    totalCount: number;
    expandAll: () => void;
    collapseAll: () => void;
  } | null;
  setExpansion: (exp: CrudTreeContextValue["expansion"]) => void;
  search: string;
  setSearch: (value: string) => void;
  /** The expanded nodes where they are not the initial levels alone. */
  leftExpandedIds: readonly string[] | undefined;
  setLeftExpandedIds: (ids: readonly string[] | undefined) => void;
  /** No place was left in this entry of the history. `false` as well where the tree keeps none, which cannot tell. */
  openedAnew: boolean;
}

const CrudTreeContext = createContext<CrudTreeContextValue | null>(null);

function useCrudTreeContext() {
  return useContext(CrudTreeContext);
}

// ── TreeRoot ──

/**
 * Props for the {@link CrudTree} compound component root.
 *
 * ```
 * ┌─────────────────────────────────────────┐
 * │ Toolbar                                 │
 * │ [Search...]  [Expand All] [Collapse]    │
 * ├────┬─────────────────┬─────────┬────────┤
 * │    │ Name            │ Status  │ Action │
 * ├────┼─────────────────┼─────────┼────────┤
 * │ ▼  │ Category A      │ Active  │ [Edit] │
 * │    │  ├─ Item A-1    │ Active  │ [Edit] │
 * │    │  └─ Item A-2    │ Draft   │ [Edit] │
 * │ ▶  │ Category B      │ Active  │ [Edit] │
 * └────┴─────────────────┴─────────┴────────┘
 * ```
 */
export interface TreeProps {
  /**
   * Names the tree of a page, so that a reader who comes back to it finds the nodes they had expanded and what they
   * searched for: from another screen, or from a record drawn in the tree's place. It is kept where the page's lists
   * keep theirs (`ListPlaceProvider`). Leave it out for a tree inside a record or a dialog.
   */
  placeKey?: string;
  className?: string;
  children?: ReactNode;
}

function TreeRoot({ placeKey, className, children }: TreeProps) {
  const opened = useOpenedListPlace(placeKey !== undefined, placeKey);
  const [columns, setColumns] = useState<ColumnInfo[]>([]);
  const [expansion, setExpansion] = useState<CrudTreeContextValue["expansion"]>(null);
  const [search, setSearch] = useState(opened?.left?.search ?? "");
  const [leftExpandedIds, setLeftExpandedIds] = useState(opened?.left?.expandedIds);
  // A tree is read whole and in its own order, so it has neither a page nor an order to keep.
  useKeptListPlace(opened, { search, sort: null, page: 1, expandedIds: leftExpandedIds });

  const openedAnew = opened !== undefined && opened.left === undefined;
  const ctx = useMemo(
    () => ({ columns, setColumns, expansion, setExpansion, search, setSearch, leftExpandedIds, setLeftExpandedIds, openedAnew }),
    [columns, expansion, search, leftExpandedIds, openedAnew],
  );

  return (
    <CrudTreeContext.Provider value={ctx}>
      <Stack gap="sm" className={cn("w-full", className)} data-testid="crud-tree">
        {children}
      </Stack>
    </CrudTreeContext.Provider>
  );
}

// ── TreeToolbar ──

export interface TreeToolbarProps {
  className?: string;
  /**
   * The figure the row is about, drawn in the badge a list's `FilterBar` draws.
   *
   * <p>A number is phrased by the framework as its `Total N`. **Anything else is
   * rendered as the badge's words**, which is how a tree says what one number
   * cannot — 「조직 39개 · 사용자 212명」, where the tree counts nodes and the
   * column beside it counts the people under them. Omitted, the row draws no
   * badge and the first child is the lead as before.
   *
   * <p>It exists so a tree does not have to draw its own: a hand-rolled
   * `<Badge variant="outline">` next to a list's icon-and-label badge is the same
   * row wearing two shapes, and nothing about the screen says why.
   */
  count?: ReactNode;
  /**
   * What narrows the rows, drawn immediately after the count it changes.
   *
   * <p>Separate from `children`, which is the control group at the far end — the search box, the
   * expand toggles. A chip filter belongs beside the figure rather than beside those: it is the
   * other half of what the number is counting, and the row breaks between the two groups, so a
   * chip left among the controls goes below the count the moment the tree is narrowed.
   */
  leading?: ReactNode;
  children?: ReactNode;
}

function TreeToolbar({ className, count, leading, children }: TreeToolbarProps) {
  // The count is the figure the row is about; everything after it is a control on that figure.
  // Given `count` every child is a control, so the split is skipped rather than eating the first.
  const given = count !== undefined;
  const [lead, ...rest] = given ? [null, ...Children.toArray(children)] : Children.toArray(children);
  return (
    <Flex
      gap="sm"
      align="center"
      wrap
      className={cn("w-full", className)}
      {...partAttributes(crudTreeToolbarStyle, {})}
    >
      {given
        ? <ListTotalBadge>{typeof count === "number" ? undefined : count}</ListTotalBadge>
        : lead}
      {leading}
      {/*
        The controls are one element rather than several, so the row can only break in one place:
        between the count and the whole group. Left flat, each control wrapped on its own and the
        row rearranged itself at every width — the search dropped below the count at one size and
        the expand buttons dropped below the search at the next, which is three different toolbars
        for one screen. `min-w-0` is what lets the group narrow instead of pushing the break
        earlier.
      */}
      <Flex gap="sm" align="center" className="min-w-0" {...partAttributes(crudTreeToolbarControlsStyle, {})}>
        {rest}
      </Flex>
    </Flex>
  );
}

// ── TreeSearch ──

export interface TreeSearchProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
}

function TreeSearch({ value, onChange, placeholder, className }: TreeSearchProps) {
  const { t } = useTranslation("simplix/ui");
  const { Input } = useFlatUIComponents();
  const ctx = useCrudTreeContext();
  const controlled = value !== undefined;
  return (
    // Capped rather than grown. The toolbar's auto margin already packs this against the
    // controls on the right, and a box that also grows would push back against that margin and
    // land wherever the two happened to balance. `min-w-0` lets it shrink beside a pinned
    // detail, where the column is half as wide and a search at full width would fold the
    // expand controls onto a second line.
    <div className={cn("relative w-full min-w-0 max-w-56", className)}>
      <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2" {...slotAttributes(crudTreeSearchIconStyle, {})} />
      <Input
        type="search"
        value={controlled ? value : (ctx?.search ?? "")}
        onChange={(e) => {
          const v = e.target.value;
          if (controlled) {
            onChange?.(v);
          } else {
            ctx?.setSearch(v);
          }
        }}
        placeholder={placeholder ?? t("tree.searchPlaceholder")}
        // A placeholder is a hint that disappears as the reader types; the prompt names the box too.
        aria-label={placeholder ?? t("tree.searchPlaceholder")}
        {...partAttributes(crudTreeSearchInputStyle, {})}
      />
    </div>
  );
}

// ── TreeExpandToggle ──

function TreeExpandToggle({ className }: { className?: string }) {
  const { t } = useTranslation("simplix/ui");
  const { Button, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } = useFlatUIComponents();
  const ctx = useCrudTreeContext();
  const expansion = ctx?.expansion;

  if (!expansion) return null;

  return (
    <TooltipProvider>
      <Flex gap="xs" align="center" className={cn("!grow-0", className)} {...partAttributes(crudTreeExpandToggleStyle, {})}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("tree.expandAll")}
              onClick={expansion.expandAll}
            >
              <ChevronsUpDownIcon className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("tree.expandAll")}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("tree.collapseAll")}
              onClick={expansion.collapseAll}
            >
              <ChevronsDownUpIcon className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("tree.collapseAll")}</TooltipContent>
        </Tooltip>
      </Flex>
    </TooltipProvider>
  );
}

// ── TreeColumn (declaration only) ──

/**
 * A tree column, declared with the same props a list column takes and rendered through the same
 * cell function — so `display` and `format` mean here exactly what they mean in `CrudList.Column`,
 * and a temporal column shows a formatted date rather than the instant the API sent.
 */
function TreeColumn<T>(_props: ListColumnProps<T>): ReactNode {
  return null;
}

function extractColumnDefs<T>(children: ReactNode): ListColumnProps<T>[] {
  const columns: ListColumnProps<T>[] = [];
  const childArray = Array.isArray(children) ? children : [children];

  for (const child of childArray) {
    if (child && typeof child === "object" && "props" in child) {
      const props = child.props as ListColumnProps<T>;
      if (props.field !== undefined || props.children !== undefined) {
        columns.push(props);
      }
    }
  }

  return columns;
}

// ── TreeTable ──

/** How many of the declared columns a tree too narrow for its table keeps, the name column first. */
const NARROW_COLUMNS = 2;

export interface TreeTableProps<T> {
  data: T[];
  isLoading?: boolean;
  tree?: TreeConfig<T>;
  sort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  onRowClick?: (row: T) => void;
  activeRowId?: string | null;
  /**
   * What a row is called on the buttons it draws as a glyph, its 「⋯」 menu among them. Left out, the
   * first column's field answers, which is the column that names a node.
   */
  rowName?: (row: T) => string | undefined;
  actions?: RowActionDef<T>[];
  actionVariant?: ActionVariant;
  /**
   * Draws the tree as one too narrow for its table, whatever its rows ask for: the first two columns, and every action of
   * a row in one 「⋯」 button of a card's size. For a phone, where the buttons of a table are too small to press, and where
   * a tree whose names go on over more lines never asks for more room than it has.
   */
  folded?: boolean;
  headerActions?: ReactNode;
  searchFields?: (keyof T & string)[];
  /** Callback-based search predicate. OR-combined with searchFields. */
  searchPredicate?: (row: T, query: string) => boolean;
  variant?: TableProps["variant"];
  size?: TableProps["size"];
  density?: TableProps["density"];
  rounded?: TableProps["rounded"];
  /**
   * Sticks the header row to the top of the nearest scrollable ancestor
   * (e.g. a page, dialog, or detail-pane body) once scrolling would hide it.
   * The table keeps its own horizontal scrollbar; the floating header scrolls
   * with its columns. Enabled by default; pass `false` to disable.
   */
  stickyHeader?: boolean;
  className?: string;
  children?: ReactNode;
}

function TreeTable<T>({
  data,
  isLoading,
  tree: treeConfig,
  sort,
  onSortChange,
  onRowClick,
  activeRowId,
  rowName,
  actions,
  actionVariant: actionVariantProp,
  folded = false,
  headerActions,
  searchFields,
  searchPredicate,
  variant,
  size,
  density,
  rounded,
  stickyHeader = true,
  className,
  children,
}: TreeTableProps<T>) {
  const { t, locale } = useTranslation("simplix/ui");
  const { Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Skeleton } = useFlatUIComponents();
  // Ambient default for datetime cells whose column declares no displayZone — a tree cell reads
  // the same zone a list cell does.
  const defaultDisplayZone = useDefaultDisplayZone();
  // The console's own answer, the same one CrudList reads — a tree row's actions are the same
  // affordance as a list row's and must not read differently for being drawn by another table.
  const uiDefaults = useUIDefaults();
  const actionVariant = actionVariantProp ?? uiDefaults.actionVariant;
  const treeCtx = useCrudTreeContext();

  // Inside a CrudTree.TableCard the table is the scroll region with a sticky header.
  const frame = useTableCardFrame();
  const framed = !!frame?.framed;

  const config: TreeConfig<T> = useMemo(
    () => ({
      idField: (treeConfig?.idField ?? "id") as keyof T & string,
      childrenField: (treeConfig?.childrenField ?? "children") as keyof T & string,
      parentIdField: treeConfig?.parentIdField,
      initialExpandedDepth: treeConfig?.initialExpandedDepth ?? 1,
      initialRevealedId: treeConfig?.initialRevealedId,
      revealedId: treeConfig?.revealedId,
    }),
    [treeConfig],
  );

  const { expandedIds, toggleExpand, expandAll, collapseAll } = useTreeExpansion({
    data,
    config,
    leftExpandedIds: treeCtx?.leftExpandedIds,
  });

  // ── Search filtering ──
  const search = treeCtx?.search ?? "";

  const displayData = useMemo(() => {
    if (!search.trim() || (!searchFields?.length && !searchPredicate)) return data;
    // Several words narrow together: a row is kept when every word is found, in any of its fields.
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return filterTreeWithAncestors(data, (item) => {
      const row = item as Record<string, unknown>;
      return words.every((word) => {
        const fieldHit = searchFields?.length
          ? searchFields.some((f) => String(row[f] ?? "").toLowerCase().includes(word))
          : false;
        return fieldHit || (searchPredicate?.(item, word) ?? false);
      });
    }, config);
  }, [data, search, searchFields, searchPredicate, config]);

  const searchExpandedIds = useMemo(() => {
    if (!search.trim() || (!searchFields?.length && !searchPredicate)) return null;
    return new Set(getAllNodeIds(displayData, config));
  }, [displayData, search, searchFields, searchPredicate, config]);

  const effectiveExpandedIds = searchExpandedIds ?? expandedIds;

  // Sync expansion state to context for TreeExpandToggle
  // NOTE: Use setExpansion directly (stable reference from useState) instead of treeCtx
  // to avoid infinite render loop: treeCtx changes when expansion state updates → effect re-runs → loop
  const totalNodeCount = useMemo(() => getAllNodeIds(data, config).length, [data, config]);
  const setExpansionCtx = treeCtx?.setExpansion;

  useEffect(() => {
    setExpansionCtx?.({
      expandedCount: expandedIds.size,
      totalCount: totalNodeCount,
      expandAll,
      collapseAll,
    });
  }, [expandedIds.size, totalNodeCount, expandAll, collapseAll, setExpansionCtx]);

  // A tree that stands at its first levels alone keeps no nodes, so one with new records opens at all of its levels
  // again. The way that was opened for a record is kept as a node the reader expanded is: it stood open before them.
  const setLeftExpandedIds = treeCtx?.setLeftExpandedIds;
  useEffect(() => {
    // Before the nodes were read there is nothing to tell by, and what the reader left still counts.
    if (data.length === 0) return;
    const levels = getNodeIdsUpToDepth(data, config.initialExpandedDepth ?? 1, config);
    const open = getNodeIdsUpToDepth(data, Infinity, config).filter((id) => expandedIds.has(id));
    const asOpened = levels.length === open.length && levels.every((id) => expandedIds.has(id));
    setLeftExpandedIds?.(asOpened ? undefined : [...expandedIds]);
  }, [expandedIds, data, config, setLeftExpandedIds]);

  const flatRows = useMemo(
    () => treeToFlat(displayData, effectiveExpandedIds, config),
    [displayData, effectiveExpandedIds, config],
  );

  const idField = config.idField ?? ("id" as keyof T & string);

  const declaredColumnDefs = useMemo(() => extractColumnDefs<T>(children), [children]);

  // A tree too narrow for its table is drawn the way a narrow list draws its rows: the first two
  // columns, every row action folded into one 「⋯」 button the size of a card's, and the table laid
  // out at the container's width, so a deep name ends in an ellipsis instead of pushing the actions
  // off the side. Learned from the drawn table as `CrudList` learns its fold: the width the full
  // table was measured at is kept, and the tree draws in full again once the container holds it.
  // The width is kept for good, so it is learned only from a table measured against the width its
  // container has at that moment (`measureTableNeed`), never from one stretched over a pane that
  // grew before `containerWidth` followed.
  const containerRef = useRef<HTMLDivElement>(null);
  useRevealedRow(containerRef, { data, config, expandedIds, openedAnew: treeCtx?.openedAnew ?? false });
  useRowFocus(containerRef);
  const containerWidth = useContainerWidth(containerRef);
  const [fullWidth, setFullWidth] = useState<number | null>(null);
  const narrow = folded || (fullWidth !== null && containerWidth > 0 && containerWidth < fullWidth);
  useLayoutEffect(() => {
    if (narrow) return;
    const need = measureTableNeed(containerRef.current, containerWidth);
    if (need === null || (fullWidth ?? 0) >= need) return;
    setFullWidth(need);
  });

  const columnDefs = useMemo(
    () => (narrow ? declaredColumnDefs.slice(0, NARROW_COLUMNS) : declaredColumnDefs),
    [declaredColumnDefs, narrow],
  );

  // Register every declared column to context, the ones a narrow tree leaves out included.
  const derivedColumns = useMemo(
    () =>
      declaredColumnDefs
        .filter((d): d is ListColumnProps<T> & { field: string } => !!d.field)
        .map((d) => ({ field: d.field, label: d.header ?? d.field })),
    [declaredColumnDefs],
  );

  const setColumnsCtx = treeCtx?.setColumns;
  useEffect(() => {
    setColumnsCtx?.(derivedColumns);
  }, [derivedColumns, setColumnsCtx]);

  const sorting: SortingState = sort?.field
    ? [{ id: sort.field, desc: sort.direction === "desc" }]
    : [];

  const handleSortChange = useCallback(
    (field: string) => {
      if (!onSortChange) return;
      if (sort?.field === field) {
        onSortChange({
          field,
          direction: sort.direction === "asc" ? "desc" : "asc",
        });
      } else {
        onSortChange({ field, direction: "asc" });
      }
    },
    [sort, onSortChange],
  );

  const nameField = declaredColumnDefs[0]?.field;
  const rowNameOf = useCallback(
    (row: T): string | undefined => {
      const own = rowName?.(row);
      if (own) return own;
      const value = nameField ? (row as Record<string, unknown>)[nameField] : undefined;
      return typeof value === "string" && value.trim() !== "" ? value : undefined;
    },
    [rowName, nameField],
  );

  const tanstackColumns = useMemo((): ColumnDef<T & TreeNodeMetadata>[] => {
    const cols: ColumnDef<T & TreeNodeMetadata>[] = [];

    for (let i = 0; i < columnDefs.length; i++) {
      const colDef = columnDefs[i];
      const isFirstCol = i === 0;

      cols.push({
        id: colDef.field ?? `_col_${i}`,
        accessorFn: colDef.field
          ? (row) => (row as Record<string, unknown>)[colDef.field!]
          : () => null,
        header: () => {
          const isSorted = colDef.field ? sort?.field === colDef.field : false;
          const dir = isSorted ? sort!.direction : null;

          if (colDef.sortable && colDef.field) {
            return (
              <button
                type="button"
                onClick={() => handleSortChange(colDef.field!)}
                className="inline-flex items-center"
                {...slotAttributes(crudTreeSortButtonStyle, {})}
              >
                {colDef.header ?? ""}
                <SortIcon direction={dir} />
              </button>
            );
          }
          return colDef.header ?? "";
        },
        cell: ({ getValue, row }) => {
          const value = getValue();
          const meta = row.original;

          const cellContent = renderCellContent(colDef, value, row.original, {
            Badge,
            locale,
            defaultDisplayZone,
          });

          if (isFirstCol) {
            return (
              <Flex align="center" gap="none" className="min-w-0">
                <span
                  className="shrink-0"
                  style={{ width: meta._treeDepth * 24 }}
                />
                <button
                  type="button"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center"
                  {...slotAttributes(crudTreeToggleStyle, { branch: Boolean(meta._hasChildren) })}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (meta._hasChildren) {
                      const nodeId = String((meta as Record<string, unknown>)[idField]);
                      toggleExpand(nodeId);
                    }
                  }}
                  tabIndex={meta._hasChildren ? 0 : -1}
                  aria-label={meta._hasChildren ? namedForRow(t, rowNameOf(row.original), t(meta._isExpanded ? "tree.collapse" : "tree.expand")) : undefined}
                  // A leaf's slot only keeps the names aligned; as a button it would be announced with no name.
                  aria-hidden={meta._hasChildren ? undefined : true}
                >
                  {meta._hasChildren ? (
                    meta._isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />
                  ) : (
                    <span className="inline-block h-1 w-1" {...slotAttributes(crudTreeLeafDotStyle, {})} />
                  )}
                </button>
                <span className="truncate" {...slotAttributes(crudTreeLabelStyle, {})}>{cellContent}</span>
              </Flex>
            );
          }

          return cellContent;
        },
        size: colDef.width,
        ...(colDef.sortable && colDef.field ? { meta: { sorted: columnOrder(colDef.field, sort) } satisfies ColumnSizing } : {}),
      });
    }

    if (actions && actions.length > 0) {
      const fold = narrow ? "all" : "none";
      const colWidth = getActionColumnWidth(actions as RowActionDef<unknown>[], actionVariant, fold, narrow);
      cols.push({
        id: "_actions",
        header: () => headerActions ?? "",
        cell: ({ row }) => (
          <RowActionCell
            row={row.original}
            name={rowNameOf(row.original)}
            actions={actions as RowActionDef<T & TreeNodeMetadata>[]}
            variant={actionVariant}
            size="sm"
            fold={fold}
            large={narrow}
          />
        ),
        size: colWidth,
      });
    } else if (headerActions) {
      cols.push({
        id: "_header_actions",
        header: () => headerActions,
        cell: () => null,
        size: 160,
      });
    }

    return stabilizeColumnRenderers(cols);
  }, [columnDefs, sort, handleSortChange, actions, actionVariant, rowNameOf, headerActions, idField, toggleExpand, narrow]);

  const table = useReactTable({
    data: flatRows,
    columns: tanstackColumns,
    state: { sorting },
    getCoreRowModel: getCoreRowModel(),
    // Keyed by the node and not by its place: a row that moves takes its buttons along, and the focus in them.
    getRowId: (row) => String((row as Record<string, unknown>)[idField]),
    manualSorting: true,
  });

  return (
    <div
      ref={containerRef}
      className={cn(
        "w-full",
        framed && frame?.fill && "flex min-h-0 flex-1 flex-col",
      )}
      data-narrow={narrow || undefined}
    >
      <Table
        variant={variant}
        size={size}
        density={density}
        rounded={rounded}
        maxHeight={framed ? frame?.maxHeight : undefined}
        fill={framed ? frame?.fill : undefined}
        stickyHeader={framed || stickyHeader}
        layout={narrow ? "fixed" : undefined}
        className={cn(!narrow && "table-auto", className)}
      >
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className="truncate"
                  aria-sort={(header.column.columnDef.meta as ColumnSizing | undefined)?.sorted}
                  style={header.column.getSize() !== 150 ? { width: header.column.getSize() } : undefined}
                >
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading && data.length === 0
            ? Array.from({ length: 5 }, (_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  {table.getAllColumns().map((col) => (
                    <TableCell key={col.id}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : table.getRowModel().rows.map((row) => {
                const rid = String((row.original as Record<string, unknown>)[idField]);
                const isActive = activeRowId != null && rid === activeRowId;
                return (
                  <TableRow
                    key={row.id}
                    className={cn(onRowClick && "cursor-pointer")}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    data-testid={`tree-row-${rid}`}
                    aria-current={isActive || undefined}
                    data-revealed={rid === config.revealedId || undefined}
                    {...partAttributes(crudTreeRowStyle, { active: isActive })}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="truncate">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
          {/* A search that matches nothing says so, instead of leaving the header over an empty body. */}
          {!isLoading && data.length > 0 && search.trim() && flatRows.length === 0 ? (
            <TableRow data-testid="tree-no-match">
              <TableCell colSpan={table.getAllColumns().length} className="text-center text-muted-foreground">
                {t("tree.noMatch")}
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </div>
  );
}

// ── TreeTableCard ──

/** Props for the CrudTree.TableCard wrapper. */
export interface TreeTableCardProps {
  /** Bounds the table body height so it scrolls while the header sticks. Works in any layout. */
  maxHeight?: number | string;
  /** Fills a height-bounded flex parent instead of using `maxHeight` (e.g. list-detail pane). */
  fill?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Wraps `CrudTree.Table` in one bordered card: the table becomes a scroll region
 * with a sticky header — matching the `CrudList.TableCard` design. Opt-in;
 * without it `CrudTree.Table` renders unframed as before.
 *
 * ```tsx
 * <CrudTree.TableCard maxHeight={340}>
 *   <CrudTree.Table ...>...</CrudTree.Table>
 * </CrudTree.TableCard>
 * ```
 */
function TreeTableCard({ maxHeight, fill, className, children }: TreeTableCardProps) {
  return (
    <TableCardFrame maxHeight={maxHeight} fill={fill} className={className}>
      {children}
    </TableCardFrame>
  );
}

// ── TreeHeaderActions ──

export interface TreeHeaderActionsProps {
  searchPlaceholder?: string;
  className?: string;
}

function TreeHeaderActions({ searchPlaceholder, className }: TreeHeaderActionsProps) {
  const { t } = useTranslation("simplix/ui");
  const { Button, Input, Popover, PopoverContent, PopoverTrigger, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } = useFlatUIComponents();
  const ctx = useCrudTreeContext();
  const expansion = ctx?.expansion;
  const [searchOpen, setSearchOpen] = useState(false);

  const handleClear = () => {
    ctx?.setSearch("");
    setSearchOpen(false);
  };

  return (
    <TooltipProvider>
      <Flex gap="xs" align="center" justify="end" className={className}>
        <Popover open={searchOpen} onOpenChange={(open) => {
          if (!open) ctx?.setSearch("");
          setSearchOpen(open);
        }}>
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={t("common.search")}>
                  <MagnifyingGlassIcon className="size-4" />
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent>{t("common.search")}</TooltipContent>
          </Tooltip>
          <PopoverContent
            side="left"
            align="center"
            sideOffset={4}
            className="w-auto"
            {...partAttributes(crudTreeSearchPopoverStyle, {})}
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <div className="relative">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2" {...slotAttributes(crudTreeSearchIconStyle, {})} />
              <Input
                type="search"
                value={ctx?.search ?? ""}
                onChange={(e) => ctx?.setSearch(e.target.value)}
                placeholder={searchPlaceholder ?? t("tree.searchPlaceholder")}
                aria-label={searchPlaceholder ?? t("tree.searchPlaceholder")}
                className="h-7 w-44"
                {...partAttributes(crudTreeSearchPopoverInputStyle, {})}
                autoFocus
              />
              <button
                type="button"
                onClick={handleClear}
                aria-label={t("common.clear")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
                {...slotAttributes(crudTreeSearchClearStyle, {})}
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
          </PopoverContent>
        </Popover>
        {expansion && (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={t("tree.expandAll")} onClick={expansion.expandAll}>
                  <ChevronsUpDownIcon className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t("tree.expandAll")}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={t("tree.collapseAll")} onClick={expansion.collapseAll}>
                  <ChevronsDownUpIcon className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t("tree.collapseAll")}</TooltipContent>
            </Tooltip>
          </>
        )}
      </Flex>
    </TooltipProvider>
  );
}

// ── TreeEmpty ──

export interface TreeEmptyProps {
  reason?: EmptyReason;
  messages?: Partial<Record<EmptyReason, string>>;
  className?: string;
  children?: ReactNode | ((props: { reason: EmptyReason }) => ReactNode);
}

function TreeEmpty({ reason = "no-data", messages, className, children }: TreeEmptyProps) {
  const { t } = useTranslation("simplix/ui");
  const defaultMessages: Record<EmptyReason, string> = {
    "no-data": t("list.noData"),
    "no-filter": t("list.noFilter"),
    "no-search": t("list.noSearch"),
    "error": t("list.error"),
    "unavailable": t("list.unavailable"),
  };
  const mergedMessages = messages ? { ...defaultMessages, ...messages } : defaultMessages;
  const content = typeof children === "function"
    ? children({ reason })
    : children ?? mergedMessages[reason];

  return (
    <Stack align="center" justify="center" className={className} {...partAttributes(crudTreeEmptyStyle, {})}>
      <p {...slotAttributes(crudTreeEmptyTextStyle, {})}>{content}</p>
    </Stack>
  );
}

// ── Compound component assembly ──

/**
 * Compound component for building hierarchical tree views with
 * expand/collapse, search filtering, sorting, and row actions.
 *
 * ```
 * ┌─────────────────────────────────────────┐
 * │ <CrudTree.Toolbar>                      │
 * │   <CrudTree.Search />                   │
 * │   <CrudTree.ExpandToggle />             │
 * │ </CrudTree.Toolbar>                     │
 * │ <CrudTree.Table data={nodes} tree={..}> │
 * │   <CrudTree.Column field="name" ... />  │
 * │ </CrudTree.Table>                       │
 * └─────────────────────────────────────────┘
 * ```
 *
 * Sub-components: Toolbar, Search, ExpandToggle, HeaderActions,
 * Table, Column, Empty.
 */
export const CrudTree = Object.assign(TreeRoot, {
  Toolbar: TreeToolbar,
  Search: TreeSearch,
  ExpandToggle: TreeExpandToggle,
  HeaderActions: TreeHeaderActions,
  Table: TreeTable,
  TableCard: TreeTableCard,
  Column: TreeColumn,
  Empty: TreeEmpty,
});
