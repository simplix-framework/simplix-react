import { CircleAlertIcon, InboxIcon, SearchXIcon } from "lucide-react";
import {useGroupedFigure, useTranslation} from "@simplix-react/i18n/react";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table";
import {createElement, Fragment, type ChangeEvent, type Dispatch, type FocusEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type Ref, type SetStateAction, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,} from "react";

import {
  type BadgeVariants,
  type TableProps,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../base";
import {ColumnResizeHandle} from "./column-resize-handle";
import {
  type ColumnWidths,
  readColumnWidths,
  sizedCellProps,
  cellFitClass,
  writeColumnWidths,
  columnOrder,
  type ColumnSizing,
  columnAlignClass,
  columnPinProps,
  headerWidthStyle,
} from "./column-widths";
import {useFlatUIComponents} from "../../provider/ui-provider";
import {useUIDefaults} from "../../provider/ui-defaults-context";
import {Flex, Grid, Stack} from "../../primitives";
import {cn} from "../../utils/cn";
import { slotAttributes, partAttributes } from "../../design/slot-style";
import {
  crudCardActionsStyle,
  crudCardBodyStyle,
  crudCardSkeletonStyle,
  crudCardStyle,
  crudSelectCheckboxStyle,
} from "../shared/crud-card.style";
import {
  crudListBulkActionStyle,
  crudListBulkActionsStyle,
  crudListBulkClearStyle,
  crudListBulkCountStyle,
  crudListCardEmptyStyle,
  crudListCardHeaderStyle,
  crudListEmptyMessageStyle,
  crudListEmptyStyle,
  crudListEmptyActionStyle,
  crudListEmptyIconStyle,
  crudListEmptyTextStyle,
  crudListPageButtonStyle,
  crudListPageEllipsisStyle,
  crudListPageStatusStyle,
  crudListPaginationLabelStyle,
  crudListPaginationStyle,
  crudListReasonDescriptionStyle,
  crudListReasonIconStyle,
  crudListReasonStyle,
  crudListReasonTitleStyle,
  crudListFoldedStyle,
  crudListFoldedTextStyle,
  crudListRequiredMarkStyle,
  crudListSelectAllRowStyle,
  crudListSelectAllStyle,
  crudListSortButtonStyle,
  crudListSortIconStyle,
  crudListToolbarStyle,
  crudListViewStyle,
  crudListHandleHeadStyle,
  crudListEmptyCellStyle,
  crudListRowStyle,
  crudListGroupRowStyle,
  crudListCardGroupStyle,
  crudListGroupCellStyle,
  crudListPageSizeStyle,
  crudListGroupCountStyle,
  crudListPaginationLeadStyle,
  crudListPaginationRangeStyle,
  crudListSearchIconStyle,
  crudListSearchInputStyle,
  crudListSearchKeyStyle,
  crudListSortPairStyle,
  crudListSortSingleStyle,
  crudListStyle,
} from "./crud-list.style";
import { useInDetail } from "../shared/detail-placement";
import type {ColumnInfo, EmptyReason, SortState} from "../shared";
import {
  CrudListColumnContext,
  rowClickHandler,
  rowClickIgnoreForColumn,
  rowClickIgnoreProps,
  drawnWhereAsked,
  useColumnChoice,
  useCrudListColumns,
  useDefaultDisplayZone,
} from "../shared";
import type {CardSelectAll, CrudListViewMode} from "../shared";
import {EmptyState} from "../shared/empty-state";
import { leadingFirst } from "./leading-columns";
import {TableCardFrame, useTableCardFrame} from "../shared/table-card-frame";
import { renderCellContent } from "../shared/cell-content";
import { useRowFocus } from "../shared/use-row-focus";
import {AlertTriangleIcon, CloudOffIcon, FunnelIcon, MagnifyingGlassIcon} from "../shared/icons";
import {getActionColumnWidth, RowActionCell, type ActionFold, type ActionVariant, type RowActionDef} from "../shared/row-actions";
import {
  AdvancedSelectFilter,
  AdvancedTextFilter,
  ChipFilter,
  DateFilter,
  DateRangeFilter,
  FacetedFilter,
  FilterActions,
  FilterBar,
  MultiTextFilter,
  NumberFilter,
  TextFilter,
  ToggleFilter,
  UnifiedTextFilter,
  ViewModeToggle,
} from "../filters";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { ReorderConfig } from "../shared";
import { useReorder, DragHandleHeader, DraggableRow, DraggableCard, ReorderContext } from "../reorder";
import { stabilizeColumnRenderers } from "../shared/stable-column-renderers";
import {useContainerWidth} from "./use-container-width";
import { ASKED_COLUMN_ATTR, measureTableNeed, tableOverflows } from "./table-need";
import { useColumnMotion } from "./use-column-motion";

// Entry and exit motion is tw-animate-css, which a design stylesheet cannot @apply; it stays
// on the element, the same in every design.
const crudListViewMotion =
  "animate-in fade-in-0";

// ── Table Card frame context ──
//
// Set by CrudList.TableCard (via the shared TableCardFrame) so List.Table and
// List.Pagination know they render inside one bordered card: the table becomes
// the scroll region with a sticky header, and the pager becomes the card footer.
// The frame primitive is shared with CrudTree.TableCard — see ../shared/table-card-frame.

// ── Empty Reason Card ──

const emptyReasonConfig = {
  error: { icon: <AlertTriangleIcon />, tone: "destructive", titleKey: "list.errorTitle", descKey: "list.errorDescription" },
  unavailable: { icon: <CloudOffIcon />, tone: "destructive", titleKey: "list.unavailableTitle", descKey: "list.unavailableDescription" },
  "no-filter": { icon: <FunnelIcon />, tone: "muted", titleKey: "list.noFilterTitle", descKey: "list.noFilter" },
  "no-search": { icon: <MagnifyingGlassIcon />, tone: "muted", titleKey: "list.noSearchTitle", descKey: "list.noSearch" },
} as const;

function EmptyReasonCard({ reason, bordered = true, onRetry }: { reason: Exclude<EmptyReason, "no-data">; bordered?: boolean; onRetry?: () => void }) {
  const { t } = useTranslation("simplix/ui");
  const { Button } = useFlatUIComponents();
  const frame = useTableCardFrame();
  const config = emptyReasonConfig[reason];
  return (
    <div className="flex min-h-70 flex-1 flex-col items-center justify-center" {...slotAttributes(crudListReasonStyle, { bordered: bordered && !frame?.framed })}>
      <div className="[&_svg]:size-8" {...slotAttributes(crudListReasonIconStyle, { tone: config.tone })}>
        {config.icon}
      </div>
      <p {...slotAttributes(crudListReasonTitleStyle, {})}>{t(config.titleKey)}</p>
      <p className="max-w-sm" {...slotAttributes(crudListReasonDescriptionStyle, {})}>{t(config.descKey)}</p>
      {onRetry && (reason === "error" || reason === "unavailable") ? (
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      ) : null}
    </div>
  );
}

/** The content of a rich empty state: an illustration, a title, an explanation and an optional action. */
interface ListEmptyStateConfig {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

/**
 * The rich empty state the page declared for a reason, or `undefined` where the framework's own
 * text answers: `emptyState` for a list with no rows yet, `filteredEmptyState` for filters that
 * matched nothing.
 */
function declaredEmptyState(
  reason: EmptyReason,
  emptyState: ListEmptyStateConfig | undefined,
  filteredEmptyState: ListEmptyStateConfig | undefined,
): ListEmptyStateConfig | undefined {
  if (reason === "no-data") return emptyState;
  if (reason === "no-filter") return filteredEmptyState;
  return undefined;
}

// ── List Root ──

/**
 * The columns of the card grid: every column that holds a card no narrower than the theme's
 * `--card-min-width`, each taking an equal share of the row. The count follows the list's own width,
 * so a detail panel opening beside the list reflows the cards, and a width under one card's
 * minimum draws one column. The columns are kept (`auto-fill`) whether or not a card reaches them,
 * so every card has the width the list's width decides, a lone card or a pair is as wide as the
 * cards of a full row, and cards stand side by side from the left with only the grid's gap between.
 */
export const CARD_GRID_TEMPLATE = "repeat(auto-fill, minmax(min(100%, var(--card-min-width, 20rem)), 1fr))";

/** What a declared column is known by in the columns menu and in the widths a reader keeps: its `id`, else its `field`. */
function columnKey(def: { readonly id?: string; readonly field?: string }): string | undefined {
  return def.id ?? def.field;
}

/**
 * Props for the {@link CrudList} compound component root.
 *
 * @example
 * ```tsx
 * <CrudList>
 *   <CrudList.Toolbar>...</CrudList.Toolbar>
 *   <CrudList.Table data={items}>...</CrudList.Table>
 *   <CrudList.Pagination ... />
 * </CrudList>
 * ```
 */
export interface ListProps {
  className?: string;
  children?: ReactNode;
  /**
   * The list's own outermost element.
   *
   * <p>What a screen measures when its column set depends on how much room the list actually has —
   * which is not how much the window has, because a detail panel takes most of it. Pair with
   * `useContainerWidth`.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * The view the list opens in: `"grid"` draws the rows as cards in a fit grid on the first render,
   * `"list"` (the default) as the table. It only takes effect on a table that declares card slots
   * (`cardTitle` / `cardContent`); it is read once, so a later change of the prop moves nothing.
   *
   * <p>A table that also sets `gridView` offers the list/grid toggle and the reader's pick replaces
   * this default; one that does not offers no toggle, so the default is the only view.
   */
  defaultViewMode?: CrudListViewMode;
  /**
   * Called with the view the reader switched to through the toggle, so the caller can remember it
   * and hand it back as {@link defaultViewMode} on the next visit.
   */
  onViewModeChange?: (mode: CrudListViewMode) => void;
  /**
   * What names this list among the lists of the application. The columns a reader switched on or off
   * are kept under it, in the store {@link ColumnChoiceProvider} gives, and the list opens with them
   * on the next visit. Without a name, or where the application gives no store, they last as long as
   * the list is on screen.
   *
   * <p>A constant of the code that does not follow the column set: what is kept is the reader's
   * changes, so it outlives a column added or taken out.
   */
  listKey?: string;
}

function ListRoot({ className, children, ref, defaultViewMode, onViewModeChange, listKey }: ListProps) {
  const [columns, setColumns] = useState<ColumnInfo[]>([]);
  const { hiddenColumns, setHiddenColumns, shownColumns, setShownColumns, shownFrom, showColumn, reportListWidth } = useColumnChoice(listKey);
  const [isCardMode, setIsCardMode] = useState(false);
  const [viewMode, setViewModeState] = useState<CrudListViewMode>(defaultViewMode ?? "list");
  const viewModeRef = useRef(viewMode);
  // The callback is read at call time, so a caller passing a fresh function each render does not
  // change the setter the toolbar holds.
  const onViewModeChangeRef = useRef(onViewModeChange);
  onViewModeChangeRef.current = onViewModeChange;
  const setViewMode: Dispatch<SetStateAction<CrudListViewMode>> = useCallback((next) => {
    const resolved = typeof next === "function" ? next(viewModeRef.current) : next;
    if (resolved === viewModeRef.current) return;
    viewModeRef.current = resolved;
    setViewModeState(resolved);
    onViewModeChangeRef.current?.(resolved);
  }, []);
  const [canGridView, setCanGridView] = useState(false);
  const [responsiveCardMode, setResponsiveCardMode] = useState(false);
  const [cardSelectAll, setCardSelectAll] = useState<CardSelectAll | null>(null);
  const [selectAllHosts, setSelectAllHosts] = useState(0);
  const inDetail = useInDetail();

  const columnCtx = useMemo(
    () => ({
      columns, setColumns, hiddenColumns, setHiddenColumns, shownColumns, setShownColumns, shownFrom, showColumn, reportListWidth, isCardMode, setIsCardMode,
      viewMode, setViewMode, canGridView, setCanGridView, responsiveCardMode, setResponsiveCardMode,
      cardSelectAll, setCardSelectAll, selectAllHosts, setSelectAllHosts,
    }),
    [columns, hiddenColumns, setHiddenColumns, shownColumns, setShownColumns, shownFrom, showColumn, reportListWidth, isCardMode, viewMode, setViewMode, canGridView, responsiveCardMode, cardSelectAll, selectAllHosts],
  );

  return (
    <CrudListColumnContext.Provider value={columnCtx}>
      <Stack
        ref={ref}
        gap="sm"
        className={cn("w-full", className)}
        data-testid="crud-list"
        {...partAttributes(crudListStyle, { placement: inDetail ? "detail" : "page" })}
      >
        {children}
      </Stack>
    </CrudListColumnContext.Provider>
  );
}

// ── List.Toolbar ──

/** Props for the List.Toolbar sub-component. */
export interface ListToolbarProps {
  className?: string;
  children?: ReactNode;
}

function ListToolbar({ className, children }: ListToolbarProps) {
  return (
    <Flex
      gap="sm"
      align="center"
      wrap
      className={cn("w-full [&>*]:grow", className)}
      {...partAttributes(crudListToolbarStyle, {})}
    >
      {children}
    </Flex>
  );
}

// ── List.TableCard ──

/** Props for the List.TableCard wrapper. */
export interface ListTableCardProps {
  /** Bounds the table body height so it scrolls while the header sticks. Works in any layout. */
  maxHeight?: number | string;
  /** Fills a height-bounded flex parent instead of using `maxHeight` (e.g. list-detail pane). */
  fill?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Wraps `List.Table` + `List.Pagination` in one bordered card: the table is a
 * scroll region with a sticky header and the pager docks as the footer.
 * Opt-in — without it, Table and Pagination render as before.
 *
 * ```tsx
 * <CrudList.TableCard maxHeight={520}>
 *   <CrudList.Table ... />
 *   <CrudList.Pagination ... />
 * </CrudList.TableCard>
 * ```
 */
function ListTableCard({ maxHeight, fill, className, children }: ListTableCardProps) {
  return (
    <TableCardFrame maxHeight={maxHeight} fill={fill} className={className}>
      {children}
    </TableCardFrame>
  );
}

// ── List.Search ──

/** Props for the List.Search sub-component. */
export interface ListSearchProps {
  value: string;
  /** Takes the text once the typing pauses ({@link pause}), and at once on Enter, when the field is left and when it is emptied. */
  onChange: (value: string) => void;
  /**
   * How long the typing has to pause before `onChange` is called, in milliseconds. Defaults to `300`,
   * so a word is asked for once and not letter by letter; `0` hands every letter over.
   */
  pause?: number;
  placeholder?: string;
  className?: string;
  /**
   * A key that moves the focus into the field from anywhere on the page, such as `"/"`. It is
   * ignored while the reader is typing in another field or a modifier is held. A design may draw
   * the key at the end of the field.
   */
  shortcut?: string;
}

/**
 * Whether a key press belongs to the element it landed on rather than to the page: a field being
 * typed in, or a control that answers Enter and Space itself.
 */
function isOwnedKeyTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return !!target.closest("input, textarea, select, button, a[href], [role=button], [role=menuitem], [role=option], [role=tab], [role=combobox]");
}

/** How long the typing in a list's search box pauses before the list is asked. */
const SEARCH_PAUSE_MS = 300;

/**
 * The text of a search box as it is typed, handed over once the typing pauses.
 *
 * <p>A syllable still being composed counts as typed: the last one of a Korean word stays in
 * composition until another key comes, and waiting for its end would leave the word unasked.
 */
function useTypedSearch(value: string, onChange: (value: string) => void, pause: number) {
  const [typed, setTyped] = useState(value);
  const handed = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seen = useRef(value);
  let shown = typed;
  if (seen.current !== value) {
    seen.current = value;
    // Changed by somebody else (the filters cleared, a link that opens the list searched): it takes the
    // place of what was typed. The text handed over a moment ago coming back does not.
    if (value !== handed.current) {
      handed.current = value;
      clearTimeout(timer.current);
      shown = value;
      setTyped(value);
    }
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  const hand = (text: string) => {
    clearTimeout(timer.current);
    if (text === handed.current) return;
    handed.current = text;
    onChange(text);
  };
  const type = (text: string) => {
    setTyped(text);
    clearTimeout(timer.current);
    if (pause <= 0 || text === "") hand(text);
    else timer.current = setTimeout(() => latest.current(text), pause);
  };
  // The pause ends in a later render, whose `onChange` is the one to call.
  const latest = useRef(hand);
  latest.current = hand;
  return {
    value: shown,
    onChange: (e: ChangeEvent<HTMLInputElement>) => type(e.target.value),
    onBlur: (e: FocusEvent<HTMLInputElement>) => hand(e.target.value),
    onKeyDown: (e: ReactKeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") hand(e.currentTarget.value);
    },
  };
}

function ListSearch({ value, onChange, pause = SEARCH_PAUSE_MS, placeholder, className, shortcut }: ListSearchProps) {
  const { t } = useTranslation("simplix/ui");
  const { Input } = useFlatUIComponents();
  const inputRef = useRef<HTMLInputElement>(null);
  const typing = useTypedSearch(value, onChange, pause);

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== shortcut || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isOwnedKeyTarget(e.target)) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shortcut]);

  if (!shortcut) {
    return (
      <Input
        type="search"
        {...typing}
        placeholder={placeholder ?? t("list.searchPlaceholder")}
        className={cn("max-w-xs", className)}
      />
    );
  }
  return (
    <div className={cn("relative max-w-xs", className)}>
      <MagnifyingGlassIcon
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2"
        {...slotAttributes(crudListSearchIconStyle, {})}
      />
      <Input
        ref={inputRef}
        type="search"
        {...typing}
        placeholder={placeholder ?? t("list.searchPlaceholder")}
        aria-keyshortcuts={shortcut}
        className="w-full"
        {...partAttributes(crudListSearchInputStyle, {})}
      />
      <kbd
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
        {...slotAttributes(crudListSearchKeyStyle, {})}
      >
        {shortcut}
      </kbd>
    </div>
  );
}

// ── List.Filter ──

// ── Sort Icon SVG ──

function SortIcon({ direction }: { direction: "asc" | "desc" | null }) {
  // Single chevron: faint (sortable hint) when inactive, solid up/down when sorted.
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block shrink-0"
      aria-hidden="true"
      {...slotAttributes(crudListSortIconStyle, { sorted: Boolean(direction) })}
    >
      {direction === "asc" ? (
        <path d="m18 15-6-6-6 6" />
      ) : direction === "desc" ? (
        <path d="m6 9 6 6 6-6" />
      ) : (
        <>
          <path d="m6 9 6 6 6-6" {...slotAttributes(crudListSortSingleStyle, {})} />
          <path d="m7 15 5 5 5-5M7 9l5-5 5 5" {...slotAttributes(crudListSortPairStyle, {})} />
        </>
      )}
    </svg>
  );
}

// ── List.Column (definition, not rendered directly) ──

/** Declarative column definition for List.Table. Not rendered directly. */
export interface ListColumnProps<T> {
  field?: keyof T & string;
  /**
   * What tells a column with no `field` apart: the columns menu lists it, and a width the reader
   * sets is kept under it. A column with a `field` is known by that and needs none.
   *
   * Without one, a computed column (a cell built from several fields) has no stable identity: its
   * position changes whenever a narrower pane drops a column before it, so the menu cannot name it.
   */
  id?: string;
  header?: string;
  /**
   * Marks the header with the required asterisk, for an editable column whose cells the user
   * has to fill before the row can be saved.
   *
   * The cells of such a column are edited in place — usually by a `compact` field, which has no
   * label row of its own — so the column header is the only place the requirement can be stated.
   * Setting this does not validate anything: the form still decides what a missing value means,
   * and the cell's own `error` reports it.
   */
  required?: boolean;
  sortable?: boolean;
  /**
   * Column content width in pixels. Also sizes the header box, so a header
   * longer than the width ellipsizes (full text in a tooltip) instead of
   * stretching the column. The cell's horizontal padding sits outside this
   * width, and on a sortable column the sort icon shares it with the label.
   */
  width?: number;
  /**
   * The column's floor in pixels, rather than its whole allowance: it never
   * renders narrower than this, and it takes a share of whatever width the
   * table has left over. The cell stops contributing its own content to the
   * table's intrinsic width, so long values ellipsize instead of widening the
   * column, and a table with room to spare spends that room here.
   *
   * Use this where the value is free text of unpredictable length — a summary,
   * a target, a description. Use {@link width} instead where the column holds
   * something of known size and extra room would only be padding.
   *
   * The cell's own content must fill the cell for the extra width to be
   * visible: render it as a block that truncates (`className="block truncate"`)
   * and give it no width of its own. Ignored when {@link width} is also set.
   */
  minWidth?: number;
  /**
   * The narrowest table this column is worth drawing in, in pixels. Below it the column is not
   * rendered at all — no header, no cells, and no entry in the columns dropdown.
   *
   * <p><b>The width measured is the table's own, not the window's.</b> A list screen loses most of
   * its width the moment a detail opens beside it, and that is exactly when a column has to go: a
   * table that fits at 1400px scrolls sideways at 520px, and a horizontal scrollbar under a list is
   * a column the reader has to go looking for. Omit the prop and the column is always drawn, which
   * is what every column did before this existed.
   *
   * <p><b>Only put it on a column whose value the detail panel also shows.</b> A column that
   * disappears takes its value with it, and the reader has no way to ask for it back — there is no
   * 「show anyway」. The arrangement only works because the thing that took the width is the panel
   * that carries the value: open the record and it is there. A value that lives nowhere else stays
   * in the table however narrow it gets.
   *
   * <p><b>Not a card-mode control.</b> Below `cardBreakpoint` the table becomes cards drawn by
   * `cardTitle` / `cardContent`, where there are no columns to drop; this decides what the table
   * holds while it is still a table. The two thresholds are read against the same measurement, so
   * a `minTableWidth` below `cardBreakpoint` can never fire.
   *
   * <p><b>The number is a floor and an order, not the whole answer.</b> Columns sharing one value
   * are dropped together, and a larger value is dropped first. The width a set really needs depends
   * on cell padding, the row-action column and the header labels, none of which the declaring
   * screen can see, so the list measures the drawn table: when it is wider than its container, the
   * tier with the largest value is raised to the measured width and drops. A threshold below what
   * its columns need therefore never draws a table that scrolls sideways.
   */
  minTableWidth?: number;
  /**
   * The table width below which this column is drawn ahead of the others, for the column that names
   * the row of a list that leads with something else (a state, a time). Beside an open record the
   * table keeps a third of its width: the leading columns take it whole, and the name stands under
   * the pinned row actions, where nothing tells one row from the next. Several columns that lead
   * keep their declared order, and the columns menu lists the declared order at every width.
   */
  leadsBelow?: number;
  /**
   * The key of the column that takes this one in while {@link minTableWidth} leaves it no room: its
   * cell states the value on a line of its own under the column's label, so a value the reader needs
   * at every width stays in the row instead of leaving the list. A column the reader switched off is
   * stated nowhere. A function answers it row by row, `undefined` for a row with nothing to state.
   */
  foldsInto?: string | ((row: T) => string | undefined);
  /**
   * `false` keeps the reader from switching the column off: the columns menu lists it checked and
   * takes no press on it, and a choice kept from before is passed over. For the column that names
   * the row, without which nothing tells one row from the next.
   */
  hideable?: boolean;
  /**
   * The cells draw their content whole: a badge, a chip, a control. The declared `width` becomes a
   * floor, the cell never truncates, and a value wider than the floor widens the column instead of
   * being cut. A table that then outgrows its container drops its widest tier, and with no tier
   * left it scrolls sideways. On by default for a column drawn with `display="badge"` or
   * `display="boolean"`.
   */
  fitContent?: boolean;
  /**
   * Where the header and the cells set their content. `"end"` is for a figure whose digits a reader
   * compares down the column (an amount, a balance, a count): it sits against the end edge in
   * tabular numerals, so the place values line up. Absent, the content starts at the start edge.
   */
  align?: "start" | "end";
  display?: "badge" | "boolean" | "country" | "phone";
  format?: "date" | "datetime" | "time" | "relative";
  /**
   * IANA display zone for `format="datetime"` cells. A string applies one zone to
   * every row (a screen pinned to one site); a function resolves the zone per row
   * (mixed-site lists, e.g. `(row) => zoneOf(row.siteId)`). Returning `undefined`
   * falls back to the browser zone. Ignored by `date` / `time` / `relative`
   * formats — those are zone-neutral by kind.
   */
  displayZone?: string | ((row: T) => string | undefined);
  variants?: Record<string, BadgeVariants["variant"]>;
  /**
   * Enum this column's values belong to, e.g. `"OrderStatus"`. Paired with
   * `enumLabel`, a `display="badge"` cell shows the translated label instead of
   * the constant the API sends.
   */
  enumName?: string;
  /**
   * Translates an enum constant — pass the entity translation's `enumLabel`.
   * Without it (or without `enumName`) the badge falls back to the raw value,
   * which is a constant like `IN_TRANSIT` rather than anything an operator reads.
   */
  enumLabel?: (enumName: string, value: string) => string;
  children?: (props: { value: unknown; row: T }) => ReactNode;
}

// ListColumn is not rendered directly; it's used for declaration.
function ListColumn<T>(_props: ListColumnProps<T>): ReactNode {
  return null;
}

// ── Format helpers ──

// ── Action types ──

export type { ActionType, ActionVariant, RowActionDef } from "../shared/row-actions";

// ── List.Table ──

/**
 * Per-instance render overrides for List.Table seams. Each slot replaces the
 * default rendering for that seam; omitted slots keep the built-in behavior.
 */
export interface ListTableSlots<T> {
  /** Replace the per-row action cluster. Receives the row. */
  rowActions?: (ctx: { row: T }) => ReactNode;
  /** Replace the empty / filtered / error state body. Receives the reason. */
  empty?: (ctx: { reason: EmptyReason }) => ReactNode;
}

/** Props for the List.Table sub-component built on TanStack Table. */
export interface ListTableProps<T> {
  data: T[];
  isLoading?: boolean;
  /**
   * The rows are the answer to the question before, and the one asked now has not answered:
   * `isReadingAnew` of {@link useCrudList}, handed on once the wait can be noticed (300 ms, say), so an
   * answer that comes at once changes nothing on the way.
   *
   * <p>The rows stay and stay pressable, one step back, and are marked `aria-busy`. With no rows to
   * keep, the list draws its first read again: "nothing matches" would be said of a question nobody
   * has answered.
   */
  busy?: boolean;
  sort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  selectable?: boolean;
  onRowClick?: (row: T) => void;
  /** Highlights the row whose `rowId` matches this value. */
  activeRowId?: string | null;
  selectedIndices?: Set<number>;
  onSelectionChange?: (index: number) => void;
  onSelectAll?: () => void;
  /**
   * Moves a focus mark along the record rows with `j` and `k`, in the order they are drawn;
   * `x` toggles the marked row's selection and `Enter` opens it through `onRowClick`. The keys
   * are ignored while the reader types in a field or presses a control. Off unless asked for, so
   * a page with several lists gives the keys to one of them.
   */
  keyboardNav?: boolean;
  rowId?: (row: T) => string;
  /**
   * What a row is called where it is spoken of: on the buttons it draws as a glyph (its 「⋯」 menu among
   * them), on the handle that moves it and in the sentences of its move. Left out, the columns that name
   * the row (`hideable: false`) answer, and a list that declares none speaks of a row by its place.
   */
  rowName?: (row: T) => string | undefined;
  /** Container width threshold (px) below which card mode activates. Disabled when omitted. */
  cardBreakpoint?: number;
  /**
   * Declares grid as a user-selectable view (requires `cardTitle`/`cardContent`).
   * When set, the FilterBar auto-shows a list/grid toggle. Independent of the
   * responsive `cardBreakpoint` fallback.
   *
   * <p>Which view the list opens in is the root's `defaultViewMode`. In grid view the cards sit in a
   * fit grid: as many columns as hold a card no narrower than `--card-min-width`.
   */
  gridView?: boolean;
  /** Render prop for the card title area. Displayed with a bottom border, inline with action buttons. */
  cardTitle?: (props: { row: T; index: number }) => ReactNode;
  /** Render prop for the card content area below the title. */
  cardContent?: (props: { row: T; index: number }) => ReactNode;
  /** Table visual variant. */
  variant?: TableProps["variant"];
  /** Cell padding size. */
  size?: TableProps["size"];
  /** Vertical density (padding). Overrides size-based vertical spacing when set. */
  density?: TableProps["density"];
  /** Container border radius. */
  rounded?: TableProps["rounded"];
  /**
   * Sticks the header row to the top of the nearest scrollable ancestor
   * (e.g. a page, dialog, or detail-pane body) once scrolling would hide it.
   * The table keeps its own horizontal scrollbar; the floating header scrolls
   * with its columns. Enabled by default; pass `false` to disable.
   */
  stickyHeader?: boolean;
  /** Declarative row action buttons. Automatically appends an action column to the table. */
  actions?: RowActionDef<T>[];
  /** Visual variant for action buttons. Defaults to `"outline"`. */
  actionVariant?: ActionVariant;
  /** Override the auto-calculated action column width (px). */
  actionColumnWidth?: number;
  /**
   * Lets the reader drag a column's trailing edge, keeping the width under this key.
   *
   * <p>Omit and the columns stay exactly as the screen declared them. Supply a key — one per list
   * screen — and every column carrying a `field` grows a grab zone whose width outlives the visit.
   * Two renderings of the same list share a key on purpose: they are the same columns, and a
   * reader who widened one meant the column rather than the placement.
   *
   * <p>Widths are stored by the column's `field`, so inserting a column does not move a stored
   * width onto its neighbour and translating the header does not lose it.
   */
  resizableColumns?: string;
  /** Per-instance render overrides for the action cluster and empty state. */
  slots?: ListTableSlots<T>;
  /** Drag-and-drop row reorder configuration. */
  reorder?: ReorderConfig<T>;
  /** When set, displays an empty-state message inside the table body. */
  emptyReason?: EmptyReason | null;
  /**
   * Reads the list again: `retry` of {@link useCrudList}. A list whose read failed (`error`, `unavailable`)
   * draws it as a button under its sentence; without it the reader is left to reload the page.
   */
  onRetry?: () => void;
  /** Rich empty state config for "no-data" reason. Replaces the entire table with a centered illustration. */
  emptyState?: ListEmptyStateConfig;
  /**
   * Rich empty state config for the "no-filter" reason: filters are lit and nothing matches them.
   * Replaces the framework's "No matching items" card, so a page can say what its own filter
   * means (for example what an empty chip is). Without it the framework's text stays.
   * `slots.empty` still replaces either one.
   */
  filteredEmptyState?: ListEmptyStateConfig;
  /** Callback to compute extra class names for each table/card row. */
  rowClassName?: (row: T) => string | undefined;
  /**
   * Puts the rows under headings, one heading per distinct key.
   *
   * A catalogue people navigate by band rather than by row — ranks under 임원 / 관리 / 현장,
   * organizations under principal / contractor — reads as a flat list without this, and the
   * reader scans every row to find where one band ends.
   *
   * Rows are bucketed, so a group is contiguous whatever the sort: `sort` then orders the rows
   * *within* a group and `order` (or first appearance) orders the groups themselves. Without
   * bucketing a catalogue sorted by rank would print the same heading twice the moment one
   * member of a band sorted away from the rest, which is the usual case rather than the odd one.
   *
   * Grouping is a property of the page in front of the reader: it applies to the rows this page
   * holds, and says nothing about the ones on the next. Cards draw the same headings above each
   * group, so a list narrowed to cards keeps its bands. A reorderable list draws none, since its
   * order is one sequence across every group.
   */
  groupBy?: ListGroupConfig<T>;
  className?: string;
  children?: ReactNode;
}

/** How {@link ListTableProps.groupBy} decides the headings and their order. */
export interface ListGroupConfig<T> {
  /** The group a row belongs to. Return null for a row that belongs to none. */
  of: (row: T) => string | null | undefined;
  /** What a heading prints. Defaults to the key itself. */
  label?: (key: string) => ReactNode;
  /**
   * The groups in the order they are drawn, by key. A key the rows never produce draws no
   * heading, and a key not named here follows the named ones in first-appearance order — so a
   * value added to the enum later appears rather than disappearing.
   */
  order?: readonly string[];
  /**
   * The heading the rows with no group sit under. Omit and they follow the groups with no
   * heading of their own, which is right when 「no group」 is an absence rather than a category.
   */
  ungrouped?: ReactNode;
}

/** The page's rows as headings and rows, in the order they are drawn. */
function groupRows<T, R extends { original: T }>(
  rows: R[],
  config: ListGroupConfig<T> | undefined,
): { key: string | null; label: ReactNode; rows: R[] }[] | null {
  if (!config) return null;
  const buckets = new Map<string | null, R[]>();
  for (const row of rows) {
    const key = config.of(row.original) ?? null;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(row);
    else buckets.set(key, [row]);
  }

  // Named groups first, in the order the caller gave; then whatever the rows produced that the
  // caller did not name, so a key added upstream shows up instead of taking its rows with it.
  const named = (config.order ?? []).filter((key) => buckets.has(key));
  const rest = [...buckets.keys()].filter(
    (key) => key !== null && !named.includes(key),
  ) as string[];

  const out: { key: string | null; label: ReactNode; rows: R[] }[] = [];
  for (const key of [...named, ...rest]) {
    out.push({ key, label: config.label ? config.label(key) : key, rows: buckets.get(key) ?? [] });
  }
  // The ungrouped rows come last whether or not they are given a heading: they are what is left
  // over, and putting them first would read as the first category.
  if (buckets.has(null)) {
    out.push({ key: null, label: config.ungrouped ?? null, rows: buckets.get(null) ?? [] });
  }
  return out;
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

// ── Reorderable Table (DndContext wraps Table to avoid <div> inside <table>) ──

interface ReorderableTableProps<T> {
  reorderConfig: ReorderConfig<T>;
  /** What a row is called where its move is spoken. */
  rowNameOf: (row: T) => string | undefined;
  data: T[];
  sort: SortState | null;
  onSortChange?: (sort: SortState) => void;
  table: ReturnType<typeof useReactTable<T>>;
  /**
   * The list's key, when the reader may size its columns.
   *
   * <p>A reorderable list is still a list, and its columns are as likely to be too narrow as any
   * other's. The two branches divide over how a ROW moves, which has nothing to say about how
   * wide a COLUMN is — so a table that accepted this prop on one branch and dropped it on the
   * other would take the declaration, store nothing, and draw no handle, with the screen's
   * author left reading their own correct code.
   */
  resizableColumns?: string;
  columnWidths: ColumnWidths;
  onPreviewColumnWidth: (field: string, width: number) => void;
  onCommitColumnWidth: (field: string, width: number) => void;
  onResetColumnWidth: (field: string) => void;
  rowId?: (row: T) => string;
  activeRowId?: string | null;
  selectedIndices?: Set<number>;
  onRowClick?: (row: T) => void;
  isLoading?: boolean;
  emptyReason?: EmptyReason | null;
  onRetry?: () => void;
  emptyState?: ListTableProps<T>["emptyState"];
  filteredEmptyState?: ListTableProps<T>["filteredEmptyState"];
  variant?: TableProps["variant"];
  size?: TableProps["size"];
  density?: TableProps["density"];
  rounded?: TableProps["rounded"];
  maxHeight?: TableProps["maxHeight"];
  fill?: TableProps["fill"];
  stickyHeader?: boolean;
  className?: string;
}

function ReorderableTable<T>({
  reorderConfig,
  rowNameOf,
  data,
  sort,
  onSortChange,
  table,
  resizableColumns,
  columnWidths,
  onPreviewColumnWidth,
  onCommitColumnWidth,
  onResetColumnWidth,
  rowId: rowIdFn,
  activeRowId,
  selectedIndices,
  onRowClick,
  isLoading,
  emptyReason,
  onRetry,
  emptyState,
  filteredEmptyState,
  variant,
  size,
  density,
  rounded,
  maxHeight,
  fill,
  stickyHeader,
  className,
}: ReorderableTableProps<T>) {
  const { t } = useTranslation("simplix/ui");
  const { Table, TableHeader, TableRow, TableHead, TableBody, TableCell, Skeleton } = useFlatUIComponents();
  const emptyMessages: Record<EmptyReason, string> = {
    "no-data": t("list.noData"),
    "no-filter": t("list.noFilter"),
    "no-search": t("list.noSearch"),
    "error": t("list.error"),
    "unavailable": t("list.unavailable"),
  };
  const {
    sensors,
    handleDragStart,
    handleDragEnd,
    isDragEnabled,
    getRowId: dndGetRowId,
    optimisticData,
  } = useReorder({ config: reorderConfig, data, sort, onSortChange });

  const sortableIds = useMemo(
    () => optimisticData.map((row) => dndGetRowId(row)),
    [optimisticData, dndGetRowId],
  );

  // Reorder tanstack rows to match optimistic order
  const orderedRows = useMemo(() => {
    const rows = table.getRowModel().rows;
    if (optimisticData === data) return rows;
    const idOrder = new Map(sortableIds.map((id, i) => [id, i]));
    return [...rows].sort((a, b) => {
      const ai = idOrder.get(dndGetRowId(a.original)) ?? 0;
      const bi = idOrder.get(dndGetRowId(b.original)) ?? 0;
      return ai - bi;
    });
  }, [table, optimisticData, data, sortableIds, dndGetRowId]);

  const tableHeader = (
    <TableHeader>
      {table.getHeaderGroups().map((headerGroup) => (
        <TableRow key={headerGroup.id}>
          <TableHead className="w-10" style={{ width: 40 }} {...partAttributes(crudListHandleHeadStyle, {})}>
            <DragHandleHeader
              isDragEnabled={isDragEnabled}
              onActivate={() => onSortChange?.({ field: reorderConfig.orderField, direction: "asc" })}
            />
          </TableHead>
          {headerGroup.headers.map((header) => {
            // A column the reader has sized wins over the declared width, exactly as on the
            // plain branch. Kept as one expression in both places so a change to how a width is
            // applied cannot land on one branch and not the other.
            const readerWidth = columnWidths[header.column.id];
            const sizable = !!resizableColumns && isSizableColumn(header.column.id);
            return (
              <TableHead
                key={header.id}
                className={cn("truncate", sizable && "relative", columnAlignClass(header.column.columnDef.meta as ColumnSizing | undefined))}
                {...columnPinProps(header.column.columnDef.meta as ColumnSizing | undefined)}
                {...askedColumnProps(header.column.columnDef.meta as ColumnSizing | undefined)}
                aria-sort={(header.column.columnDef.meta as ColumnSizing | undefined)?.sorted}
                style={headerWidthStyle(
                  readerWidth,
                  header.column.getSize(),
                  header.column.columnDef.meta as ColumnSizing | undefined,
                )}
              >
                {header.isPlaceholder
                  ? null
                  : flexRender(header.column.columnDef.header, header.getContext())}
                {sizable && (
                  <ColumnResizeHandle
                    field={header.column.id}
                    onPreview={onPreviewColumnWidth}
                    onCommit={onCommitColumnWidth}
                    onReset={onResetColumnWidth}
                    label={t("list.resizeColumn")}
                  />
                )}
              </TableHead>
            );
          })}
        </TableRow>
      ))}
    </TableHeader>
  );

  if (isLoading && data.length === 0) {
    return (
      <Table variant={variant} size={size} density={density} rounded={rounded} maxHeight={maxHeight} fill={fill} stickyHeader={stickyHeader} className={cn("table-auto", className)}>
        {tableHeader}
        <TableBody>
          {Array.from({ length: 5 }, (_, i) => (
            <TableRow key={`skeleton-${i}`}>
              <TableCell><Skeleton className="h-4 w-4" /></TableCell>
              {table.getAllColumns().map((col) => (
                <TableCell key={col.id}>
                  <Skeleton className="h-4 w-full" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  if (emptyReason && data.length === 0) {
    const declared = declaredEmptyState(emptyReason, emptyState, filteredEmptyState);
    if (declared) {
      return <EmptyState className="min-h-70" {...declared} />;
    }
    if (emptyReason !== "no-data") {
      return <EmptyReasonCard reason={emptyReason} onRetry={onRetry} />;
    }
    return (
      <div className="flex min-h-70 items-center justify-center" {...slotAttributes(crudListEmptyMessageStyle, {})}>
        {emptyMessages[emptyReason]}
      </div>
    );
  }

  return (
    <ReorderContext
      ids={sortableIds}
      nameOf={(id) => {
        const row = optimisticData.find((one) => dndGetRowId(one) === id);
        return row === undefined ? undefined : rowNameOf(row);
      }}
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <Table variant={variant} size={size} density={density} rounded={rounded} maxHeight={maxHeight} fill={fill} stickyHeader={stickyHeader} className={cn("table-auto", className)}>
        {tableHeader}
        <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
          <TableBody>
            {orderedRows.map((row) => {
              const rid = rowIdFn?.(row.original) ?? row.id;
              const dndId = dndGetRowId(row.original);
              const isActive = activeRowId != null && rid === activeRowId;
              return (
                <DraggableRow
                  key={row.id}
                  row={row}
                  rowId={dndId}
                  name={rowNameOf(row.original)}
                  isActive={isActive}
                  isSelected={selectedIndices?.has(row.index)}
                  isDragEnabled={isDragEnabled}
                  reorderConfig={reorderConfig}
                  onRowClick={onRowClick}
                  columnWidths={columnWidths}
                />
              );
            })}
          </TableBody>
        </SortableContext>
      </Table>
    </ReorderContext>
  );
}

// ── Reorderable Card List ──

type CardDensity = "compact" | "default" | "comfortable";

interface ReorderableCardListProps<T> {
  reorderConfig: ReorderConfig<T>;
  /** What a row is called where its move is spoken. */
  rowNameOf: (row: T) => string | undefined;
  data: T[];
  sort: SortState | null;
  onSortChange?: (sort: SortState) => void;
  rowId?: (row: T) => string;
  activeRowId?: string | null;
  selectable?: boolean;
  selectedIndices?: Set<number>;
  onSelectionChange?: (index: number) => void;
  onRowClick?: (row: T) => void;
  isLoading?: boolean;
  emptyReason?: EmptyReason | null;
  onRetry?: () => void;
  emptyState?: ListTableProps<T>["emptyState"];
  filteredEmptyState?: ListTableProps<T>["filteredEmptyState"];
  density?: CardDensity;
  actions?: RowActionDef<T>[];
  actionVariant?: ActionVariant;
  cardTitle: (props: { row: T; index: number }) => ReactNode;
  cardContent: (props: { row: T; index: number }) => ReactNode;
}

function ReorderableCardList<T>({
  reorderConfig,
  rowNameOf,
  data,
  sort,
  onSortChange,
  rowId: rowIdFn,
  activeRowId,
  selectable,
  selectedIndices,
  onSelectionChange,
  onRowClick,
  isLoading,
  emptyReason,
  onRetry,
  emptyState,
  filteredEmptyState,
  density = "default",
  actions,
  actionVariant,
  cardTitle,
  cardContent,
}: ReorderableCardListProps<T>) {
  const { t } = useTranslation("simplix/ui");
  // The product's answer, not this component's — see UIDefaults. A screen still overrides it
  // where its own columns genuinely need the compact strip.
  const uiDefaults = useUIDefaults();
  const resolvedVariant = actionVariant ?? uiDefaults.actionVariant;
  const { Skeleton } = useFlatUIComponents();
  const emptyMessages: Record<EmptyReason, string> = {
    "no-data": t("list.noData"),
    "no-filter": t("list.noFilter"),
    "no-search": t("list.noSearch"),
    "error": t("list.error"),
    "unavailable": t("list.unavailable"),
  };
  const {
    sensors,
    handleDragStart,
    handleDragEnd,
    isDragEnabled,
    getRowId: dndGetRowId,
    optimisticData,
  } = useReorder({ config: reorderConfig, data, sort, onSortChange });

  const sortableIds = useMemo(
    () => optimisticData.map((row) => dndGetRowId(row)),
    [optimisticData, dndGetRowId],
  );

  if (isLoading && data.length === 0) {
    return (
      <Stack gap="sm">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={`card-skeleton-${i}`} {...slotAttributes(crudCardSkeletonStyle, { density })}>
            <Stack gap="xs">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </Stack>
          </div>
        ))}
      </Stack>
    );
  }

  if (emptyReason && data.length === 0) {
    const declared = declaredEmptyState(emptyReason, emptyState, filteredEmptyState);
    if (declared) {
      return <EmptyState className="min-h-70" {...declared} />;
    }
    if (emptyReason !== "no-data") {
      return <EmptyReasonCard reason={emptyReason} onRetry={onRetry} />;
    }
    return (
      <div className="flex min-h-70 items-center justify-center" {...slotAttributes(crudListEmptyMessageStyle, {})}>
        {emptyMessages[emptyReason]}
      </div>
    );
  }

  return (
    <ReorderContext
      ids={sortableIds}
      nameOf={(id) => {
        const row = optimisticData.find((one) => dndGetRowId(one) === id);
        return row === undefined ? undefined : rowNameOf(row);
      }}
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
        <Stack gap="sm">
          {optimisticData.map((row, index) => {
            const rid = rowIdFn?.(row) ?? String(index);
            const dndId = dndGetRowId(row);
            const isActive = activeRowId != null && rid === activeRowId;
            return (
              <DraggableCard
                key={dndId}
                row={row}
                rowId={dndId}
                name={rowNameOf(row)}
                index={index}
                isActive={isActive}
                isSelected={selectedIndices?.has(index)}
                isDragEnabled={isDragEnabled}
                reorderConfig={reorderConfig}
                selectable={selectable}
                density={density}
                onRowClick={onRowClick}
                onSelectionChange={onSelectionChange}
                cardActions={actions && actions.length > 0 ? <RowActionCell row={row} name={rowNameOf(row)} actions={actions} variant={resolvedVariant} fold="all" large /> : undefined}
                cardTitle={createElement(cardTitle, { row, index })}
                cardContent={createElement(cardContent, { row, index })}
              />
            );
          })}
        </Stack>
      </SortableContext>
    </ReorderContext>
  );
}

/**
 * Whether a column is one a reader may size.
 *
 * <p>The selection box and the action cluster are not columns anyone sizes: one holds a checkbox
 * and the other holds buttons, and both are as wide as their contents and no wider. They are also
 * the two whose id the table invents rather than takes from a field, which is what identifies
 * them here.
 *
 * @param columnId the column's id
 * @returns whether it carries a grab zone
 */
function isSizableColumn(columnId: string): boolean {
  return !columnId.startsWith("_");
}

/** The mark a header cell takes when its column is drawn only because the reader asked for it. */
function askedColumnProps(meta: ColumnSizing | undefined): Record<string, string> {
  return meta?.asked ? { [ASKED_COLUMN_ATTR]: "" } : {};
}

function ListTable<T>({
  data,
  isLoading: loading,
  busy = false,
  sort,
  onSortChange,
  selectable,
  onRowClick,
  activeRowId,
  selectedIndices,
  onSelectionChange,
  onSelectAll,
  keyboardNav = false,
  rowId,
  rowName,
  cardBreakpoint,
  gridView,
  cardTitle,
  cardContent,
  variant,
  size,
  density,
  rounded,
  stickyHeader = true,
  actions,
  actionVariant: actionVariantProp,
  actionColumnWidth: actionColumnWidthOverride,
  resizableColumns,
  slots,
  reorder,
  emptyReason,
  onRetry,
  emptyState,
  filteredEmptyState,
  rowClassName,
  groupBy,
  className,
  children,
}: ListTableProps<T>) {
  // Rows are kept while the changed question is asked; with none to keep there is nothing true to draw
  // in their place, so the list waits as it does for its first answer.
  const isLoading = loading || (busy && data.length === 0);
  const keptRows = busy && data.length > 0;
  const { t, locale } = useTranslation("simplix/ui");
  // How dense a row action reads is the product's decision, not this table's — a screen that
  // names nothing gets the console's own answer rather than a constant written here.
  const uiDefaults = useUIDefaults();
  const actionVariant = actionVariantProp ?? uiDefaults.actionVariant;
  // Ambient default for datetime cells whose column declares no displayZone —
  // replaces the implicit browser zone when the app mounts a DisplayZoneProvider.
  const defaultDisplayZone = useDefaultDisplayZone();
  const { Badge, Skeleton, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } = useFlatUIComponents();
  const emptyMessages: Record<EmptyReason, string> = {
    "no-data": t("list.noData"),
    "no-filter": t("list.noFilter"),
    "no-search": t("list.noSearch"),
    "error": t("list.error"),
    "unavailable": t("list.unavailable"),
  };
  const containerRef = useRef<HTMLDivElement>(null);
  useRowFocus(containerRef);
  const containerWidth = useContainerWidth(containerRef);
  const hasCard = !!(cardTitle || cardContent);

  // Read synchronously on the first render rather than in an effect: an effect would paint the
  // table at the screen's widths and then snap it to the reader's on every load.
  const [columnWidths, setColumnWidths] = useState<ColumnWidths>(() =>
    resizableColumns ? readColumnWidths(resizableColumns) : {},
  );
  // A pointer move fires far faster than a table can usefully repaint, so the preview is folded
  // into one update per frame. Without this the drag stutters on a full page of rows.
  const previewFrame = useRef<number | null>(null);

  const previewColumnWidth = useCallback((field: string, width: number) => {
    if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
    previewFrame.current = requestAnimationFrame(() => {
      previewFrame.current = null;
      setColumnWidths((current) => ({ ...current, [field]: width }));
    });
  }, []);

  const commitColumnWidth = useCallback(
    (field: string, width: number) => {
      if (!resizableColumns) return;
      setColumnWidths((current) => {
        const next = { ...current, [field]: width };
        writeColumnWidths(resizableColumns, next);
        return next;
      });
    },
    [resizableColumns],
  );

  const resetColumnWidth = useCallback(
    (field: string) => {
      if (!resizableColumns) return;
      setColumnWidths((current) => {
        const next = { ...current };
        delete next[field];
        writeColumnWidths(resizableColumns, next);
        return next;
      });
    },
    [resizableColumns],
  );

  useEffect(
    () => () => {
      if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
    },
    [],
  );

  const columnCtx = useCrudListColumns();

  // What each column tier and the card breakpoint were measured to need, keyed by the declared
  // `minTableWidth` (`"card"` for the breakpoint). It only grows, so a column dropped for want of
  // room comes back only once the container holds the width it was measured at, never earlier.
  // Nothing unlearns a need, so only a table measured against the width its container has at that
  // moment teaches one (`measureTableNeed`).
  const [measuredNeed, setMeasuredNeed] = useState<Readonly<Record<string, number>>>({});
  // What was learned holds for the columns that were drawn: once the reader hides or shows one it is
  // learned again, so the list draws at once what it would draw when it is opened with that choice.
  const [measuredHidden, setMeasuredHidden] = useState(columnCtx?.hiddenColumns);
  if (columnCtx?.hiddenColumns !== measuredHidden) {
    setMeasuredHidden(columnCtx?.hiddenColumns);
    setMeasuredNeed({});
  }
  const effectiveCardBreakpoint = cardBreakpoint ? Math.max(cardBreakpoint, measuredNeed.card ?? 0) : cardBreakpoint;

  // The first thing a table too wide for its list gives up is its row of action buttons: they fold
  // into one 「⋯」 button, which costs no information, before any column is dropped. Learned from the
  // drawn table like the tiers below, so it holds for any column count rather than a fixed width.
  const foldActions: ActionFold =
    measuredNeed.actions != null && containerWidth > 0 && containerWidth < measuredNeed.actions ? "all" : "none";

  const responsiveCardMode = !!(
    effectiveCardBreakpoint &&
    hasCard &&
    containerWidth > 0 &&
    containerWidth < effectiveCardBreakpoint
  );
  // Grid view comes from the toggle (offered by `gridView`) or from the root's `defaultViewMode`;
  // either way the cards need slots to draw.
  const manualGrid = !!(hasCard && columnCtx?.viewMode === "grid");
  const isCardMode = manualGrid || responsiveCardMode;
  // Grid view lays the cards, their skeletons and group headings out in the fit grid; the
  // responsive fallback keeps one column, since it is chosen for want of width.
  const inCardGrid = (cards: ReactNode): ReactNode =>
    manualGrid ? (
      <Grid template={CARD_GRID_TEMPLATE} gap="sm" data-testid="list-card-grid">
        {cards}
      </Grid>
    ) : (
      cards
    );

  // Inside a CrudList.TableCard the table is the scroll region with a sticky
  // header; base Table owns the overflow so this wrapper must not also scroll.
  const frame = useTableCardFrame();
  const framed = !!frame?.framed && !isCardMode;

  // Declare grid as a selectable view so the FilterBar can auto-show the toggle. A layout effect, so
  // the toolbar draws the toggle in the first paint instead of adding it a frame later.
  useLayoutEffect(() => {
    columnCtx?.setCanGridView(!!gridView && hasCard);
  }, [gridView, hasCard, columnCtx?.setCanGridView]);

  // Sync card-mode flags to context: effective mode hides the column toggle,
  // responsive-forced mode hides the view toggle.
  useEffect(() => {
    columnCtx?.setIsCardMode(isCardMode);
  }, [isCardMode, columnCtx?.setIsCardMode]);
  useEffect(() => {
    columnCtx?.setResponsiveCardMode(responsiveCardMode);
  }, [responsiveCardMode, columnCtx?.setResponsiveCardMode]);
  // A card list has no header row to hold the select-all, so the list's header draws it before
  // the total. What it reads and does is handed to the root while the rows are selectable cards.
  const setCardSelectAll = columnCtx?.setCardSelectAll;
  const allSelected = !!selectable && data.length > 0 && selectedIndices?.size === data.length;
  const onSelectAllRef = useRef(onSelectAll);
  onSelectAllRef.current = onSelectAll;
  useEffect(() => {
    if (!setCardSelectAll) return;
    if (!isCardMode || !selectable) {
      setCardSelectAll(null);
      return;
    }
    setCardSelectAll({ checked: allSelected, toggle: () => onSelectAllRef.current?.() });
    return () => setCardSelectAll(null);
  }, [setCardSelectAll, isCardMode, selectable, allSelected]);
  // Where no part of the header draws it (a table used without a total), the list keeps its own row.
  const selectAllInHeader = (columnCtx?.selectAllHosts ?? 0) > 0;
  const declaredColumnDefs = useMemo(() => extractColumnDefs<T>(children), [children]);

  // A row is spoken of by its name: the screen's own, else the columns that name the row.
  const rowNameOf = useCallback(
    (row: T): string | undefined => {
      const own = rowName?.(row);
      if (own) return own;
      for (const def of declaredColumnDefs) {
        const value = def.hideable === false && def.field ? (row as Record<string, unknown>)[def.field] : undefined;
        if (typeof value === "string" && value.trim() !== "") return value;
      }
      return undefined;
    },
    [rowName, declaredColumnDefs],
  );

  // Dropped here rather than at the point each column renders, so the header, the cells and the
  // columns dropdown are all deciding from one list. `containerWidth` is 0 until the observer has
  // measured, and an unmeasured table draws everything — the same rule `responsiveCardMode` uses,
  // and the one that matches a column with no `minTableWidth` at all.
  // A column the reader switched on in the columns menu is drawn without the room for it: the list
  // then scrolls sideways, which is what asking for such a column means. It is so in a list as wide as
  // the one it was asked for in: beside a record the same list has a third of the width, and the asked
  // columns would be all that is left of it.
  const shownFrom = columnCtx?.shownFrom;
  const lacksRoom = useCallback(
    (d: ListColumnProps<T>) =>
      d.minTableWidth != null && containerWidth !== 0 && containerWidth < Math.max(d.minTableWidth, measuredNeed[String(d.minTableWidth)] ?? 0),
    [containerWidth, measuredNeed],
  );
  const columnDefs = useMemo(
    () => leadingFirst(declaredColumnDefs.filter((d) => !lacksRoom(d) || drawnWhereAsked(shownFrom?.get(columnKey(d) ?? ""), containerWidth)), containerWidth),
    [declaredColumnDefs, lacksRoom, shownFrom, containerWidth],
  );
  // The columns a narrow list states inside another one, in their declared order.
  const switchedOff = columnCtx?.hiddenColumns;
  const foldedColumns = useMemo(
    () => declaredColumnDefs.filter((d) => d.foldsInto !== undefined && !columnDefs.includes(d) && (d.hideable === false || !switchedOff?.has(columnKey(d) ?? ""))),
    [declaredColumnDefs, columnDefs, switchedOff],
  );
  useEffect(() => {
    columnCtx?.reportListWidth(containerWidth);
  }, [containerWidth, columnCtx?.reportListWidth]);

  // Whether the drawn table is wider than the list, which scrolls it sideways: the pinned column
  // casts its shadow over what scrolls under it only then. Both widths are read from the layout,
  // since `containerWidth` is a render behind a list whose pane has just changed width.
  const [overflowing, setOverflowing] = useState(false);
  useLayoutEffect(() => {
    const next = tableOverflows(containerRef.current);
    if (next !== overflowing) setOverflowing(next);
  });
  // A drawn table wider than its container means the declared thresholds were too low for the set
  // on screen: the widest tier still drawn learns the measured width and drops on the next render.
  // With no tier left to drop, the card breakpoint learns it instead. Skipped while the reader has
  // resized a column, because a table they widened on purpose is meant to scroll, and in a pass
  // whose `containerWidth` is not the container's width any more, which measures a table stretched
  // over a pane that has just grown.
  // A column the reader switched on where it had no room learns nothing and is left out of the
  // reading, so the rest of the table is the same with it and without it.
  const hasReaderWidths = Object.keys(columnWidths).length > 0;
  useLayoutEffect(() => {
    if (isCardMode || hasReaderWidths) return;
    const need = measureTableNeed(containerRef.current, containerWidth);
    if (need === null) return;
    const tiers = columnDefs.filter((d) => !lacksRoom(d)).map((d) => d.minTableWidth).filter((w): w is number => w != null);
    const canFold = foldActions === "none" && !slots?.rowActions && (actions?.length ?? 0) > 1;
    const key = canFold
      ? "actions"
      : tiers.length > 0 ? String(Math.max(...tiers)) : hasCard && cardBreakpoint ? "card" : null;
    if (key === null || (measuredNeed[key] ?? 0) >= need) return;
    setMeasuredNeed((current) => ({ ...current, [key]: need }));
  });

  // Register every declared column to context for FilterBar's Columns dropdown, the ones dropped for
  // want of width included, so a reader can bring a dropped column back.
  const derivedColumns = useMemo(
    () => declaredColumnDefs
      .filter((d) => columnKey(d) !== undefined)
      .map((d) => ({ field: columnKey(d)!, label: d.header ?? columnKey(d)!, dropped: !columnDefs.includes(d), noRoom: lacksRoom(d), hideable: d.hideable !== false })),
    [declaredColumnDefs, columnDefs, lacksRoom],
  );

  useEffect(() => {
    columnCtx?.setColumns(derivedColumns);
  }, [derivedColumns, columnCtx?.setColumns]);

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

  const tanstackColumns = useMemo((): ColumnDef<T>[] => {
    const cols: ColumnDef<T>[] = [];

    if (selectable) {
      cols.push({
        id: "_selection",
        header: () => (
          <input
            type="checkbox"
            checked={selectedIndices?.size === data.length && data.length > 0}
            ref={(box) => {
              // Some rows chosen but not all reads as a third state, which only a property sets.
              if (box) box.indeterminate = !!selectedIndices && selectedIndices.size > 0 && selectedIndices.size < data.length;
            }}
            onChange={() => onSelectAll?.()}
            className="h-4 w-4" {...slotAttributes(crudSelectCheckboxStyle, {})}
            aria-label={t("list.selectAllRows")}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={selectedIndices?.has(row.index) ?? false}
            onChange={() => onSelectionChange?.(row.index)}
            className="h-4 w-4" {...slotAttributes(crudSelectCheckboxStyle, {})}
            aria-label={t("list.selectRow", { index: row.index + 1 })}
          />
        ),
        size: 40,
        meta: { fixed: true } satisfies ColumnSizing,
      });
    }

    for (let i = 0; i < columnDefs.length; i++) {
      const colDef = columnDefs[i];
      // Both props size the header box the same way; they differ only in whether
      // the body cell is allowed to widen the column past it (see `flexible`).
      const declaredWidth = colDef.width ?? colDef.minWidth;
      // A floor rather than a fixed width: the header holds the column open at
      // `minWidth`, and zeroing the body cell's max-width keeps the data from
      // setting the column's intrinsic width, so spare table width lands here.
      const flexible = colDef.width === undefined && colDef.minWidth !== undefined;
      cols.push({
        id: columnKey(colDef) ?? `_col_${i}`,
        accessorFn: colDef.field
          ? (row) => (row as Record<string, unknown>)[colDef.field!]
          : () => null,
        header: () => {
          const isSorted = colDef.field ? sort?.field === colDef.field : false;
          const dir = isSorted ? sort!.direction : null;
          const label = colDef.header ?? "";
          // The marker rides the rendered label, never the `label` string: that string is also
          // the tooltip's full text and the Columns dropdown's entry, and an asterisk belongs in
          // neither. Same glyph and same colour as FieldWrapper's, so a required column and a
          // required field read as one thing.
          const labelNode = colDef.required ? (
            <>
              {label}
              <span aria-hidden="true" {...slotAttributes(crudListRequiredMarkStyle, {})}>
                {/* U+2060 keeps the mark on its label's last line. */}
                {"⁠*"}
              </span>
            </>
          ) : (
            label
          );
          // A declared width gives the header box a definite size, which caps the
          // column's intrinsic width in the auto table layout — otherwise the
          // nowrap label keeps the column as wide as its longest header. The label
          // then ellipsizes and carries its full text in a tooltip.
          // The label carries the width so it ellipsizes at the column's edge. Left at the
          // declared number it would go on ellipsizing at the old edge inside a column the
          // reader has just widened — they would drag, watch the column grow, and watch the
          // text not grow with it.
          const readerWidth = columnWidths[columnKey(colDef) ?? `_col_${i}`];
          const headerStyle =
            readerWidth !== undefined
              ? { width: "100%", maxWidth: "100%" }
              : declaredWidth
                ? // The cap keeps the label inside the cell's padding, so its ellipsis is the edge the
                  // reader sees rather than a cut a few pixels past it.
                  { width: declaredWidth, maxWidth: "100%" }
                : undefined;

          const content =
            colDef.sortable && colDef.field ? (
              <button
                type="button"
                onClick={() => handleSortChange(colDef.field!)}
                className="inline-flex max-w-full items-center"
                {...slotAttributes(crudListSortButtonStyle, { sorted: isSorted, align: colDef.align ?? "start" })}
                style={headerStyle}
              >
                <span className="truncate">{labelNode}</span>
                <SortIcon direction={dir} />
              </button>
            ) : declaredWidth ? (
              <span className="block truncate" style={headerStyle}>
                {labelNode}
              </span>
            ) : (
              labelNode
            );

          // A width-constrained header can ellipsize, so its full text stays
          // reachable on hover / keyboard focus.
          if (declaredWidth && label) {
            return (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    {typeof content === "string" ? <span>{content}</span> : content}
                  </TooltipTrigger>
                  <TooltipContent side="top">{label}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            );
          }
          return content;
        },
        cell: ({ getValue, row }) => {
          const drawing = { Badge, locale, defaultDisplayZone };
          const content = renderCellContent(colDef, getValue(), row.original, drawing);
          const key = columnKey(colDef);
          const folded = foldedColumns.filter((d) => key !== undefined && (typeof d.foldsInto === "function" ? d.foldsInto(row.original) : d.foldsInto) === key);
          if (folded.length === 0) return content;
          return (
            <>
              {content}
              {folded.map((one) => (
                <div key={columnKey(one)} {...partAttributes(crudListFoldedStyle, {})}>
                  <span {...partAttributes(crudListFoldedTextStyle, {})}>{one.header}</span>{" "}
                  <div {...partAttributes(crudListFoldedTextStyle, {})}>{renderCellContent(one, one.field ? (row.original as Record<string, unknown>)[one.field] : null, row.original, drawing)}</div>
                </div>
              ))}
            </>
          );
        },
        size: declaredWidth,
        meta: {
          flexible,
          fixed: colDef.width !== undefined,
          ...(colDef.align ? { align: colDef.align } : {}),
          ...(colDef.fitContent ?? (colDef.display === "badge" || colDef.display === "boolean") ? { fitContent: true } : {}),
          ...(lacksRoom(colDef) ? { asked: true } : {}),
          ...(colDef.sortable && colDef.field ? { sorted: columnOrder(colDef.field, sort) } : {}),
        } satisfies ColumnSizing,
      });
    }

    const hasActions = !!(actions && actions.length > 0);
    if (hasActions || slots?.rowActions) {
      const colWidth =
        actionColumnWidthOverride ??
        (hasActions ? getActionColumnWidth(actions as RowActionDef<unknown>[], actionVariant, foldActions) : 120);
      cols.push({
        id: "_actions",
        header: () => "",
        cell: ({ row }) =>
          slots?.rowActions ? (
            slots.rowActions({ row: row.original })
          ) : (
            <RowActionCell row={row.original} name={rowNameOf(row.original)} actions={actions!} variant={actionVariant} fold={foldActions} />
          ),
        size: colWidth,
        // Pinned: a table wider than its list scrolls sideways and the row's actions stay in view.
        meta: { fixed: true, pinned: "end" } satisfies ColumnSizing,
      });
    }

    return stabilizeColumnRenderers(cols);
  }, [
    columnDefs,
    foldedColumns,
    lacksRoom,
    selectable,
    selectedIndices,
    data.length,
    sort,
    handleSortChange,
    onSelectAll,
    onSelectionChange,
    actions,
    actionVariant,
    foldActions,
    actionColumnWidthOverride,
    rowNameOf,
    slots,
    defaultDisplayZone,
    columnWidths,
    t,
  ]);

  const columnVisibility: VisibilityState = useMemo(() => {
    const hidden = columnCtx?.hiddenColumns;
    if (!hidden?.size) return {};
    const vis: VisibilityState = {};
    for (const def of declaredColumnDefs) {
      const field = columnKey(def);
      if (field !== undefined && def.hideable !== false && hidden.has(field)) vis[field] = false;
    }
    return vis;
  }, [columnCtx?.hiddenColumns, declaredColumnDefs]);

  const table = useReactTable({
    data,
    columns: tanstackColumns,
    state: { sorting, columnVisibility },
    getCoreRowModel: getCoreRowModel(),
    // Keyed by the row's own id when the screen names one, so a row arriving on top does not shift
    // every other row's key (and with it the cell ids) by one. Selection stays by `row.index`.
    getRowId: rowId ? (row) => rowId(row) : undefined,
    manualSorting: true,
  });

  // A column the width drops or the reader hides leaves without the others jumping. The
  // reorderable table draws its own handle column first, so its cells are not traced.
  useColumnMotion(
    containerRef,
    isCardMode || reorder ? [] : table.getVisibleLeafColumns().map((column) => column.id),
  );

  // ── Keyboard row navigation ──
  // The rows in the order the reader sees them: grouped rows run group by group.
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const drawnRows = (() => {
    const modelRows = table.getRowModel().rows;
    const grouped = groupRows(modelRows, groupBy);
    return (grouped ? grouped.flatMap((group) => group.rows) : modelRows).map((row) => ({
      id: rowId?.(row.original) ?? row.id,
      index: row.index,
      original: row.original,
    }));
  })();
  // The listener is registered once; what it reads is refreshed on every render.
  const keyboardRead = useRef({ drawnRows, focusedRowId, selectable, onSelectionChange, onRowClick });
  keyboardRead.current = { drawnRows, focusedRowId, selectable, onSelectionChange, onRowClick };

  useEffect(() => {
    if (!keyboardNav) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isOwnedKeyTarget(e.target)) return;
      // A modal over the list owns the keyboard.
      if (document.querySelector("[role=dialog][aria-modal=true], [role=alertdialog]")) return;
      const read = keyboardRead.current;
      if (e.key === "j" || e.key === "k") {
        if (read.drawnRows.length === 0) return;
        const at = read.drawnRows.findIndex((row) => row.id === read.focusedRowId);
        const step = e.key === "j" ? 1 : -1;
        const next = at < 0 ? (step > 0 ? 0 : read.drawnRows.length - 1) : Math.max(0, Math.min(read.drawnRows.length - 1, at + step));
        e.preventDefault();
        setFocusedRowId(read.drawnRows[next]!.id);
        return;
      }
      const focused = read.drawnRows.find((row) => row.id === read.focusedRowId);
      if (!focused) return;
      if (e.key === "x" && read.selectable && read.onSelectionChange) {
        e.preventDefault();
        read.onSelectionChange(focused.index);
      } else if (e.key === "Enter" && read.onRowClick) {
        e.preventDefault();
        read.onRowClick(focused.original);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [keyboardNav]);

  useEffect(() => {
    if (!focusedRowId) return;
    containerRef.current?.querySelector("[data-focused=true]")?.scrollIntoView({ block: "nearest" });
  }, [focusedRowId]);

  // Empty states — replace the entire table/card area. The box is a flex column that grows, so the
  // state inside it fills whatever height the list is given and stands in the middle of it.
  if (emptyReason && data.length === 0 && !isLoading) {
    const emptyBox = "flex w-full flex-1 flex-col";
    if (slots?.empty) {
      return (
        <div ref={containerRef} className={emptyBox}>
          {slots.empty({ reason: emptyReason })}
        </div>
      );
    }
    const declared = declaredEmptyState(emptyReason, emptyState, filteredEmptyState);
    if (declared) {
      return (
        <div ref={containerRef} className={emptyBox}>
          <EmptyState className="min-h-70" {...declared} />
        </div>
      );
    }
    if (emptyReason !== "no-data") {
      return (
        <div ref={containerRef} className={emptyBox}>
          <EmptyReasonCard reason={emptyReason} bordered={!framed} onRetry={onRetry} />
        </div>
      );
    }
  }

  return (
    <div
      ref={containerRef}
      data-overflowing={overflowing}
      className={cn(
        "w-full",
        framed && frame?.fill && "flex min-h-0 flex-1 flex-col",
      )}
    >
      {isCardMode ? (
        <div key="card" className={crudListViewMotion} aria-busy={keptRows || undefined}
{...slotAttributes(crudListViewStyle, { grid: manualGrid, busy: keptRows })}>
          <Stack gap="sm">
            {selectable && !selectAllInHeader && (
              <Flex align="center" {...partAttributes(crudListSelectAllRowStyle, {})}>
                <label className="flex items-center" {...slotAttributes(crudListSelectAllStyle, {})}>
                  <input
                    type="checkbox"
                    checked={selectedIndices?.size === data.length && data.length > 0}
                    onChange={() => onSelectAll?.()}
                    className="h-4 w-4" {...slotAttributes(crudSelectCheckboxStyle, {})}
                    aria-label={t("list.selectAll")}
                  />
                  {t("list.selectAll")}
                </label>
              </Flex>
            )}
            {reorder && hasCard ? (
              <ReorderableCardList
                reorderConfig={reorder}
                rowNameOf={rowNameOf}
                data={data}
                sort={sort ?? null}
                onSortChange={onSortChange}
                rowId={rowId}
                activeRowId={activeRowId}
                selectable={selectable}
                selectedIndices={selectedIndices}
                onSelectionChange={onSelectionChange}
                onRowClick={onRowClick}
                isLoading={isLoading}
                emptyReason={emptyReason}
                onRetry={onRetry}
                emptyState={emptyState}
                filteredEmptyState={filteredEmptyState}
                density={density}
                actions={actions}
                actionVariant={actionVariant}
                cardTitle={cardTitle ?? (() => null)}
                cardContent={cardContent ?? (() => null)}
              />
            ) : isLoading && data.length === 0
              ? inCardGrid(
                  Array.from({ length: 3 }, (_, i) => (
                    <div key={`card-skeleton-${i}`} {...slotAttributes(crudCardSkeletonStyle, { density: density ?? "default" })}>
                      <Stack gap="xs">
                        <Skeleton className="h-5 w-2/3" />
                        <Skeleton className="h-4 w-1/2" />
                        <Skeleton className="h-4 w-1/3" />
                      </Stack>
                    </div>
                  )),
                )
              : emptyReason && data.length === 0
                ? <div className="flex h-24 items-center justify-center" {...slotAttributes(crudListCardEmptyStyle, {})}>{emptyMessages[emptyReason]}</div>
              : (() => {
                  const drawCard = (row: T, index: number) => {
                  const rid = rowId?.(row) ?? String(index);
                  const isSelected = selectedIndices?.has(index);
                  const isActive = activeRowId != null && rid === activeRowId;
                  return (
                    <div
                      key={rid}
                      className={cn(
                        "relative",
                        onRowClick && "cursor-pointer",
                        rowClassName?.(row),
                      )}
                      {...slotAttributes(crudCardStyle, { selected: isSelected, active: isActive })}
                      onClick={rowClickHandler(row, onRowClick)}
                      data-testid={`list-row-${rid}`}
                      aria-current={isActive || undefined}
                    >
                      {cardTitle && (
                        <Flex align="center" justify="between" wrap gap="xs" {...partAttributes(crudListCardHeaderStyle, {})}>
                          {/* The selection box leads the title, where the table draws it at the row's start. */}
                          {selectable && (
                            <input
                              type="checkbox"
                              checked={isSelected ?? false}
                              onChange={() => onSelectionChange?.(index)}
                              className="h-4 w-4 shrink-0" {...rowClickIgnoreProps} {...slotAttributes(crudSelectCheckboxStyle, {})}
                              aria-label={t("list.selectRow", { index: index + 1 })}
                            />
                          )}
                          <div className="min-w-0 flex-1">{createElement(cardTitle, { row, index })}</div>
                          {/* Wraps under the title rather than past the card's edge when labelled actions outgrow the row. */}
                          <Flex gap="xs" align="center" wrap justify="end" className="ml-auto min-w-0 max-w-full" {...rowClickIgnoreProps} {...partAttributes(crudCardActionsStyle, {})}>
                            {slots?.rowActions
                              ? slots.rowActions({ row })
                              : actions && actions.length > 0 && (
                                  <RowActionCell row={row} name={rowNameOf(row)} actions={actions} variant={actionVariant} fold="all" large />
                                )}
                          </Flex>
                        </Flex>
                      )}
                      {cardContent && (
                        <div {...slotAttributes(crudCardBodyStyle, { density: density ?? "default", titled: Boolean(cardTitle) })}>
                          {createElement(cardContent, { row, index })}
                        </div>
                      )}
                    </div>
                  );
                  };
                  // Cards group under the same headings the table draws, so a narrow list keeps
                  // the bands a wide one shows.
                  const modelRows = table.getRowModel().rows;
                  const grouped = groupRows(modelRows, groupBy);
                  if (!grouped) return inCardGrid(data.map(drawCard));
                  return inCardGrid(grouped.map((group) => (
                    <Fragment key={group.key ?? "\u0000ungrouped"}>
                      {group.label !== null && group.label !== undefined && (
                        <div
                          role="heading"
                          aria-level={3}
                          // A heading takes the whole grid row, so the cards under it start a new one.
                          className={manualGrid ? "col-span-full" : undefined}
                          data-testid={`list-group-${group.key ?? "ungrouped"}`}
                          {...partAttributes(crudListCardGroupStyle, {})}
                        >
                          {group.label}
                          <span data-count={group.rows.length.toLocaleString(locale)} {...slotAttributes(crudListGroupCountStyle, {})} />
                        </div>
                      )}
                      {group.rows.map((row) => drawCard(row.original, row.index))}
                    </Fragment>
                  )));
                })()}
          </Stack>
        </div>
      ) : (
        <div key="table" className={crudListViewMotion} aria-busy={keptRows || undefined}
{...slotAttributes(crudListViewStyle, { busy: keptRows })}>
          {reorder ? (
            <ReorderableTable
              reorderConfig={reorder}
              rowNameOf={rowNameOf}
              data={data}
              sort={sort ?? null}
              onSortChange={onSortChange}
              table={table}
              resizableColumns={resizableColumns}
              columnWidths={columnWidths}
              onPreviewColumnWidth={previewColumnWidth}
              onCommitColumnWidth={commitColumnWidth}
              onResetColumnWidth={resetColumnWidth}
              rowId={rowId}
              activeRowId={activeRowId}
              selectedIndices={selectedIndices}
              onRowClick={onRowClick}
              isLoading={isLoading}
              emptyReason={emptyReason}
              onRetry={onRetry}
              emptyState={emptyState}
              filteredEmptyState={filteredEmptyState}
              variant={variant}
              size={size}
              density={density}
              rounded={rounded}
              maxHeight={framed ? frame?.maxHeight : undefined}
              fill={framed ? frame?.fill : undefined}
              stickyHeader={framed || stickyHeader}
              className={className}
            />
          ) : (
            <Table
              variant={variant}
              size={size}
              density={density}
              rounded={rounded}
              maxHeight={framed ? frame?.maxHeight : undefined}
              fill={framed ? frame?.fill : undefined}
              stickyHeader={framed || stickyHeader}
              className={cn("table-auto", className)}
            >
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      // A column the reader has sized wins over the declared width. All three of
                      // width/min/max, because an auto table treats width alone as a suggestion.
                      const readerWidth = columnWidths[header.column.id];
                      const sizable = !!resizableColumns && isSizableColumn(header.column.id);
                      return (
                        <TableHead
                          key={header.id}
                          className={cn("truncate", sizable && "relative", columnAlignClass(header.column.columnDef.meta as ColumnSizing | undefined))}
                          {...columnPinProps(header.column.columnDef.meta as ColumnSizing | undefined)}
                          {...askedColumnProps(header.column.columnDef.meta as ColumnSizing | undefined)}
                          aria-sort={(header.column.columnDef.meta as ColumnSizing | undefined)?.sorted}
                          style={headerWidthStyle(
                            readerWidth,
                            header.column.getSize(),
                            header.column.columnDef.meta as ColumnSizing | undefined,
                          )}
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                          {sizable && (
                            <ColumnResizeHandle
                              field={header.column.id}
                              onPreview={previewColumnWidth}
                              onCommit={commitColumnWidth}
                              onReset={resetColumnWidth}
                              label={t("list.resizeColumn")}
                            />
                          )}
                        </TableHead>
                      );
                    })}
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
                  : emptyReason && data.length === 0
                    ? <TableRow><TableCell colSpan={table.getAllColumns().length} className="h-24" {...partAttributes(crudListEmptyCellStyle, {})}>{emptyMessages[emptyReason]}</TableCell></TableRow>
                    : (() => {
                      const modelRows = table.getRowModel().rows;
                      const drawRow = (row: (typeof modelRows)[number]) => {
                        const rid = rowId?.(row.original) ?? row.id;
                        const isActive = activeRowId != null && rid === activeRowId;
                        return (
                          <TableRow
                            key={row.id}
                            className={cn(
                              onRowClick && "cursor-pointer",
                              rowClassName?.(row.original),
                            )}
                            onClick={rowClickHandler(row.original, onRowClick)}
                            data-testid={`list-row-${rid}`}
                            // The record that is open, said beside the mark that is only seen.
                            aria-current={isActive || undefined}
                            {...partAttributes(crudListRowStyle, {
                              selected: !!selectedIndices?.has(row.index),
                              active: isActive,
                              focused: keyboardNav && rid === focusedRowId,
                            })}
                          >
                            {row.getVisibleCells().map((cell) => (
                              <TableCell
                                key={cell.id}
                                className={cn(cellFitClass(cell.column.columnDef.meta as ColumnSizing | undefined), columnAlignClass(cell.column.columnDef.meta as ColumnSizing | undefined))}
                                {...columnPinProps(cell.column.columnDef.meta as ColumnSizing | undefined)}
                                {...rowClickIgnoreForColumn(cell.column.id)}
                                {...sizedCellProps(
                                  cell.column.id,
                                  columnWidths,
                                  cell.column.columnDef.meta as ColumnSizing | undefined,
                                )}
                              >
                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                              </TableCell>
                            ))}
                          </TableRow>
                        );
                      };

                      const grouped = groupRows(modelRows, groupBy);
                      if (!grouped) return modelRows.map(drawRow);
                      return grouped.map((group) => (
                        <Fragment key={group.key ?? "\u0000ungrouped"}>
                          {/* A heading is not a record: it is skipped by row navigation, it
                              carries no row actions, and it spans the table so a reader does not
                              look for a value under each column header. */}
                          {group.label !== null && group.label !== undefined && (
                            <TableRow
                              {...partAttributes(crudListGroupRowStyle, {})}
                              data-testid={`list-group-${group.key ?? "ungrouped"}`}
                            >
                              <TableCell
                                colSpan={table.getAllColumns().length}
                                {...partAttributes(crudListGroupCellStyle, {})}
                              >
                                {group.label}
                                {/* Drawn from the attribute, so the heading's text stays its label alone. */}
                                <span data-count={group.rows.length.toLocaleString(locale)} {...slotAttributes(crudListGroupCountStyle, {})} />
                              </TableCell>
                            </TableRow>
                          )}
                          {group.rows.map(drawRow)}
                        </Fragment>
                      ));
                    })()}
              </TableBody>
            </Table>
          )}
        </div>
      )}
    </div>
  );
}

// ── List.Pagination ──

/** Props for the List.Pagination sub-component. */
export interface ListPaginationProps {
  page: number;
  pageSize: number;
  /**
   * The rows the list holds across every page, or `null` / `undefined` while that is not known: the
   * first page in flight, or a read that failed. An unknown total draws the range as unknown and
   * offers no next page, since `0-0 / 0` reads as an empty list.
   */
  total: number | null | undefined;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  /** Label for page-size selector. Defaults to `"Rows:"`. */
  rowsLabel?: string;
  /** Breakpoint (px) below which the compact variant is used. Defaults to `640`. */
  compactBreakpoint?: number;
  className?: string;
}

/**
 * Build the page numbers to display, with ellipsis for gaps.
 * Always shows first, last, and a window around the current page.
 */
function getPageNumbers(page: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: (number | "ellipsis")[] = [1];

  if (page > 3) pages.push("ellipsis");

  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  for (let i = start; i <= end; i++) pages.push(i);

  if (page < totalPages - 2) pages.push("ellipsis");

  pages.push(totalPages);
  return pages;
}

function ListPagination({
  page,
  pageSize,
  total: _total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  rowsLabel,
  compactBreakpoint = 640,
  className,
}: ListPaginationProps) {
  const { t } = useTranslation("simplix/ui");
  // Every figure the pager draws is grouped by the reader's locale, so the range total reads the
  // same as the total badge above the list ("1-20 / 3,820", never "1-20 / 3820").
  const figure = useGroupedFigure();
  // Inside a TableCard the pager docks as the card footer (card bg).
  const framed = !!useTableCardFrame()?.framed;
  const { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } = useFlatUIComponents();
  const containerRef = useRef<HTMLDivElement>(null);
  const containerWidth = useContainerWidth(containerRef);
  const isCompact = containerWidth > 0 && containerWidth < compactBreakpoint;
  const pageSizeSelector = onPageSizeChange && (
    <Flex gap="xs" align="center">
      <span {...slotAttributes(crudListPaginationLabelStyle, {})}>{rowsLabel ?? t("list.rows")}</span>
      <Select
        value={String(pageSize)}
        onValueChange={(v) => onPageSizeChange(Number(v))}
      >
        <SelectTrigger size="xs" className="w-16" aria-label={t("list.pageSize")} {...partAttributes(crudListPageSizeStyle, {})}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {pageSizeOptions.map((size) => (
            <SelectItem key={size} value={String(size)}>
              {size}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Flex>
  );

  const known = _total != null;
  const navCell = "inline-flex h-6 items-center justify-center disabled:pointer-events-none";

  const prevButton = (
    <button
      type="button"
      disabled={page <= 1}
      onClick={() => onPageChange(page - 1)}
      className={cn(navCell, "w-8")}
      aria-label={t("list.previousPage")}
      {...slotAttributes(crudListPageButtonStyle, {})}
    >
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M10 4L6 8L10 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );

  const nextButton = (
    <button
      type="button"
      disabled={!known || page >= totalPages}
      onClick={() => onPageChange(page + 1)}
      className={cn(navCell, "w-8")}
      aria-label={t("list.nextPage")}
      {...slotAttributes(crudListPageButtonStyle, {})}
    >
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );

  const pageNumbers = isCompact ? null : getPageNumbers(page, totalPages);
  const first = known && _total > 0 ? (page - 1) * pageSize + 1 : 0;
  const last = known ? Math.min(_total, page * pageSize) : 0;
  // A list that fits on one page has no range to tell: "0-0 / 0" and "1-1 / 1" read as a puzzle,
  // so the pager counts the rows instead. The page buttons stay, so the bar keeps its shape.
  const rangeText = !known
    ? t("list.rangeUnknown")
    : _total <= pageSize
      ? t("list.rangeCount", { count: _total })
      : `${figure(first)}-${figure(last)} / ${figure(_total)}`;

  return (
    <div ref={containerRef} className={cn("flex w-full items-center justify-end", className)} {...slotAttributes(crudListPaginationStyle, { framed, single: totalPages <= 1 })}>
      <div className="flex items-center" {...slotAttributes(crudListPaginationLeadStyle, {})}>
        {pageSizeSelector}
        <span aria-busy={known ? undefined : true} {...slotAttributes(crudListPaginationRangeStyle, {})}>
          {rangeText}
        </span>
      </div>
      <Flex gap="sm" align="center">
        <Flex gap="xs" align="center">
        {prevButton}
        {isCompact ? (
          <span {...slotAttributes(crudListPageStatusStyle, {})}>{figure(page)} / {figure(totalPages)}</span>
        ) : (
          pageNumbers!.map((p, i) =>
            p === "ellipsis" ? (
              <span key={`ellipsis-${i}`} className="inline-flex h-6 min-w-[26px] items-center justify-center" {...slotAttributes(crudListPageEllipsisStyle, {})}>
                &hellip;
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={cn(navCell, "min-w-[26px]")}
                {...slotAttributes(crudListPageButtonStyle, { numbered: true, current: p === page })}
                aria-label={t("list.pageNumber", { page: p })}
                aria-current={p === page ? "page" : undefined}
              >
                {figure(p)}
              </button>
            ),
          )
        )}
        {nextButton}
        </Flex>
      </Flex>
    </div>
  );
}

// ── List.BulkActions ──

/** Props for the List.BulkActions bar shown when rows are selected. */
export interface ListBulkActionsProps {
  selectedCount: number;
  onClear?: () => void;
  /** Format the selected count label. Defaults to `` `${count} selected` ``. */
  selectedLabel?: (count: number) => string;
  /** Label for the clear button. Defaults to `"Clear"`. */
  clearLabel?: string;
  className?: string;
  children?: ReactNode;
}

function ListBulkActions({ selectedCount, onClear, selectedLabel, clearLabel, className, children }: ListBulkActionsProps) {
  const { t } = useTranslation("simplix/ui");
  if (selectedCount === 0) return null;

  return (
    <Flex
      gap="sm"
      align="center"
      className={className}
      {...partAttributes(crudListBulkActionsStyle, {})}
    >
      <span {...slotAttributes(crudListBulkCountStyle, {})}>
        {selectedLabel ? selectedLabel(selectedCount) : t("list.selected", { count: selectedCount })}
      </span>
      {children}
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          {...slotAttributes(crudListBulkClearStyle, {})}
        >
          {clearLabel ?? t("common.clear")}
        </button>
      )}
    </Flex>
  );
}

// ── List.BulkAction ──

/** Props for individual bulk action buttons. */
export interface ListBulkActionProps {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  variant?: "default" | "destructive";
  className?: string;
}

function ListBulkAction({
  label,
  onClick,
  variant = "default",
  className,
}: ListBulkActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("inline-flex items-center", className)}
      {...slotAttributes(crudListBulkActionStyle, { variant })}
    >
      {label}
    </button>
  );
}

// ── List.Empty ──

/** Props for the List.Empty state display. */
export interface ListEmptyProps {
  reason?: EmptyReason;
  /** Override default empty messages per reason. */
  messages?: Partial<Record<EmptyReason, string>>;
  /** The action that fills the list (an add button), under the sentence. */
  action?: ReactNode;
  className?: string;
  children?: ReactNode | ((props: { reason: EmptyReason }) => ReactNode);
}

/** The glyph for each kind of empty: nothing yet, nothing matching, or nothing readable. */
const EMPTY_ICON: Record<EmptyReason, typeof InboxIcon> = {
  "no-data": InboxIcon,
  "no-filter": SearchXIcon,
  "no-search": SearchXIcon,
  "error": CircleAlertIcon,
  "unavailable": CircleAlertIcon,
};

function ListEmpty({ reason = "no-data", messages, action, className, children }: ListEmptyProps) {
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
  const Icon = EMPTY_ICON[reason];

  return (
    // The shared empty pattern: a glyph, one sentence and the action that fills the list, centred.
    <Stack align="center" justify="center" className={cn("flex-1", className)} {...partAttributes(crudListEmptyStyle, {})}>
      <Icon aria-hidden="true" {...slotAttributes(crudListEmptyIconStyle, {})} />
      <p {...slotAttributes(crudListEmptyTextStyle, {})}>{content}</p>
      {action ? <div {...slotAttributes(crudListEmptyActionStyle, {})}>{action}</div> : null}
    </Stack>
  );
}

// ── Compound component assembly ──

/**
 * Compound component for building CRUD list views with toolbar, table,
 * pagination, selection, and bulk actions.
 *
 * ```
 * ┌─────────────────────────────────────────┐
 * │ Toolbar                                 │
 * │ [Search...]   [Filter ▼]   [+ Create]   │
 * ├─────┬────────┬────────┬────────┬────────┤
 * │ [x] │ Name   │ Status │ Date   │ Action │
 * ├─────┼────────┼────────┼────────┼────────┤
 * │ [ ] │ Item A │ Active │ 01-01  │ [Edit] │
 * │ [x] │ Item B │ Draft  │ 01-02  │ [Edit] │
 * ├─────┴────────┴────────┴────────┴────────┤
 * │ BulkActions: 1 selected  [Delete]       │
 * ├─────────────────────────────────────────┤
 * │          Pagination < 1  2  3 >         │
 * └─────────────────────────────────────────┘
 * ```
 *
 * Sub-components: Toolbar, Search, Table, Column, Pagination,
 * BulkActions, BulkAction, Empty, and 10+ filter types.
 */
export const CrudList = Object.assign(ListRoot, {
  Toolbar: ListToolbar,
  Search: ListSearch,
  // Filter components (10 types + actions)
  TextFilter,
  MultiTextFilter,
  AdvancedTextFilter,
  UnifiedTextFilter,
  NumberFilter,
  DateFilter,
  DateRangeFilter,
  FacetedFilter,
  AdvancedSelectFilter,
  ToggleFilter,
  ChipFilter,
  FilterActions,
  FilterBar,
  ViewToggle: ViewModeToggle,
  // Core components
  Table: ListTable,
  TableCard: ListTableCard,
  Column: ListColumn,
  Pagination: ListPagination,
  BulkActions: ListBulkActions,
  BulkAction: ListBulkAction,
  Empty: ListEmpty,
});
