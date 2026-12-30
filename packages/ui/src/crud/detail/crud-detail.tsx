import { useTranslation } from "@simplix-react/i18n/react";
import { DetailPlacementContext } from "../shared/detail-placement";
import { Children, createContext, useContext, useRef, type ReactNode } from "react";

import { Flex } from "../../primitives/flex";
import { Grid } from "../../primitives/grid";
import { Stack } from "../../primitives/stack";
import { slotAttributes, partAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { ArrowLeftIcon, XIcon } from "../shared/icons";
import { QueryFallbackPaneProvider } from "../shared/query-fallback-pane";
import { ActionBar, type ActionBarAction } from "../shared/action-bar";
import type { SectionShellProps } from "../shared/section-shell";
import { type FieldVariant, FieldVariantContext } from "../shared/types";
import {
  crudDetailActionFooterStyle,
  crudDetailActionsStyle,
  crudDetailAuditStyle,
  crudDetailBodyStyle,
  crudDetailContentStyle,
  crudDetailFooterStyle,
  crudDetailHeaderStyle,
  crudDetailLoadingStyle,
  crudDetailSectionBodyStyle,
  crudDetailSpinnerStyle,
} from "./crud-detail.style";
import { DetailAuditFooter, type AuditData } from "./crud-detail-audit-footer";
import { DetailPagedList } from "./crud-detail-list";
import { DetailPagedTable } from "./crud-detail-table";
import { useScrollEdges } from "../form/use-scroll-edges";
import { useFieldReflow } from "./use-field-reflow";

// Entry and exit motion is tw-animate-css, which a design stylesheet cannot @apply; it stays
// on the element, the same in every design.
const crudDetailLoadingMotion =
  "animate-in fade-in-0";

// ── Detail Root ──
//
// ┌─────────────────────────────────────┐
// │ DetailRoot  (flex col, min-h-0)     │
// │                                     │
// │ ┌─────────────────────────────────┐ │
// │ │ Header toolbar  (shrink-0)      │ │
// │ │ ┌──────────┐        ┌────────┐  │ │
// │ │ │  header  │        │ [X]    │  │ │
// │ │ └──────────┘        └────────┘  │ │
// │ └─────────────────────────────────┘ │
// │ ┌─────────────────────────────────┐ │
// │ │ Scrollable area  (overflow-auto)│ │
// │ │ ┌─────────────────────────────┐ │ │
// │ │ │ Stack (gap-sm, relative)    │ │ │
// │ │ │                             │ │ │
// │ │ │  ┌───────────────────────┐  │ │ │
// │ │ │  │ Loading overlay (z-10)│  │ │ │
// │ │ │  │      [spinner]        │  │ │ │
// │ │ │  └───────────────────────┘  │ │ │
// │ │ │                             │ │ │
// │ │ │  {children}                 │ │ │
// │ │ │   ├─ Section                │ │ │
// │ │ │   ├─ Section                │ │ │
// │ │ │   └─ ...                    │ │ │
// │ │ └─────────────────────────────┘ │ │
// │ └─────────────────────────────────┘ │
// │ ┌─────────────────────────────────┐ │
// │ │ AuditFooter  (shrink-0)        │ │
// │ │  [ID] abc..   Created Modified │ │
// │ └─────────────────────────────────┘ │
// │ ┌─────────────────────────────────┐ │
// │ │ Footer  (shrink-0)              │ │
// │ │  e.g. DefaultActions            │ │
// │ └─────────────────────────────────┘ │
// └─────────────────────────────────────┘

/** Layout variant for {@link CrudDetail}. */
export type CrudDetailVariant = "default" | "dialog";

/**
 * Props for the {@link CrudDetail} compound component root.
 *
 * ```
 * ┌─────────────────────────────────────┐
 * │  header                       [X]   │
 * ├─────────────────────────────────────┤
 * │  Section: "Basic Info"              │
 * │  Name:    Pet A                     │
 * │  Status:  Active                    │
 * │                                     │
 * │  Section: "Location"               │
 * │  Address: 123 Main St              │
 * │           [loading overlay...]      │
 * ├─────────────────────────────────────┤
 * │  [← Back]        [Delete] [Edit]   │
 * └─────────────────────────────────────┘
 * ```
 */
export interface CrudDetailProps {
  /** Shows a semi-transparent overlay with a spinner on top of the detail content. */
  isLoading?: boolean;
  /** Renders a close button (panel-right-close icon) at the right side of the header toolbar. */
  onClose?: () => void;
  /** Content rendered at the left side of the header toolbar (e.g. breadcrumb, back button, label). */
  header?: ReactNode;
  /** Fixed footer rendered below the scrollable content (e.g. action buttons). */
  footer?: ReactNode;
  /**
   * Layout variant.
   * - `"default"` — compact padding for side panels (px-3).
   * - `"dialog"` — generous padding for use inside Dialog (px-5, extra vertical padding on header/footer).
   */
  variant?: CrudDetailVariant;
  /** Audit metadata rendered as a fixed bar between the scrollable body and the footer. */
  auditData?: AuditData;
  /**
   * IANA display timezone for the audit footer's timestamps. Falls back to the
   * ambient `DisplayZoneProvider` zone (then the browser zone) when omitted —
   * pass it on screens whose fields pin a zone other than the ambient one so
   * the audit stamps agree with the rest of the panel.
   */
  displayZone?: string;
  fieldVariant?: FieldVariant;
  className?: string;
  children?: ReactNode;
}

/**
 * Whether the detail's header already draws a close control. A footer 「닫기」 beside it is the same
 * verb twice, and a design may hide the second one; the button still renders so every design keeps
 * the choice. A row that holds nothing else is marked `bare`, so a design that hides the button
 * hides the row with it.
 */
const HeaderCloseContext = createContext(false);

function DetailRoot({ isLoading, onClose, header, footer, variant = "default", auditData, displayZone, fieldVariant, className, children }: CrudDetailProps) {
  const { Button } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  const isDialog = variant === "dialog";
  // The strips above and below the body mark content hidden past them, so a reader sees there is
  // more to scroll before reaching for the wheel.
  const { ref: bodyRef, edges } = useScrollEdges<HTMLDivElement>(true);
  // Header / body / footer share one horizontal padding so their edges stay
  // aligned. Side panels sit flush to the panel width (the enclosing
  // `ListDetail.Detail` already insets from the divider); dialogs keep an
  // inner gutter. The body scrolls with a plain overflow - no reserved
  // scrollbar gutter - so a scrollbar appears at the edge only when needed.

  const content = (
    <div className={cn("flex flex-col flex-1 min-h-0 w-full", className)} data-testid="crud-detail">
      {(onClose || header) && (
        <Flex data-crud-slot="header" justify={header ? "between" : "end"} align="start" className="shrink-0" {...partAttributes(crudDetailHeaderStyle, { dialog: isDialog, scrolled: edges.above })}>
          {header}
          {onClose && (
            // Icon-only: without this the button has no accessible name at all, and a screen
            // reader announces the one way out of the panel as an unlabelled button.
            //
            // The designs draw it as the corner button every panel and overlay shares, at the
            // body's inset and on the head's first line, so the way out sits in the same place on
            // every surface and level with the controls a head holds at its top.
            <Button type="button" variant="outline" size="icon-xs" aria-label={t("common.close")} onClick={onClose} data-crud-slot="close">
              <XIcon className="h-3 w-3" aria-hidden />
            </Button>
          )}
        </Flex>
      )}
      <div ref={bodyRef} data-crud-slot="body" className="flex flex-col flex-1 min-h-0 overflow-auto" {...slotAttributes(crudDetailBodyStyle, { dialog: isDialog })}>
        <DetailPlacementContext.Provider value={true}>
        <QueryFallbackPaneProvider value={undefined}>
        {/* Until the record is read the content is as low as its padding or a row of tabs: the least
            height is what the circle under them needs. */}
        <Stack gap="sm" className={cn("relative", isLoading && "min-h-44")} {...partAttributes(crudDetailContentStyle, {})}>
          {isLoading && (
            <output
              aria-busy="true"
              aria-label={t("common.loading")}
              className={cn(crudDetailLoadingMotion, "absolute inset-0 z-10 flex items-start justify-center")}
              {...slotAttributes(crudDetailLoadingStyle, {})}
            >
              {/* At one distance from the top whatever stands already: clear of tabs on two lines, and
                  in view over a record longer than the panel, whose middle is further down. */}
              <span className="sticky top-32 mt-32 h-6 w-6" {...slotAttributes(crudDetailSpinnerStyle, {})} />
            </output>
          )}
          {children}
        </Stack>
        </QueryFallbackPaneProvider>
        </DetailPlacementContext.Provider>
        {auditData && (
          <div data-crud-slot="audit" {...slotAttributes(crudDetailAuditStyle, {})}>
            <DetailAuditFooter auditData={auditData} displayZone={displayZone} />
          </div>
        )}
      </div>
      {footer && (
        <div data-crud-slot="footer" className="shrink-0" {...slotAttributes(crudDetailFooterStyle, { dialog: isDialog, overflow: edges.below })}>
          <HeaderCloseContext.Provider value={Boolean(onClose)}>{footer}</HeaderCloseContext.Provider>
        </div>
      )}
    </div>
  );

  if (fieldVariant) {
    return (
      <FieldVariantContext.Provider value={fieldVariant}>
        {content}
      </FieldVariantContext.Provider>
    );
  }

  return content;
}

// ── Detail.Section ──
//
// ┌─────────────────────────────────┐
// │ SectionShell (card/flat/inset)  │
// │ ┌───────────────────────────┐   │
// │ │ title          [trailing] │   │
// │ ├───────────────────────────┤   │
// │ │ grid (label track, value) │   │
// │ │  {children}               │   │
// │ │   ├─ Email   │ a@b.test   │   │
// │ │   ├─ Team    │ HQ  ▷      │   │
// │ │   └─ ...                  │   │
// │ └───────────────────────────┘   │
// └─────────────────────────────────┘

/**
 * Section sub-component for CrudDetail.
 *
 * @example Basic
 * ```tsx
 * <CrudDetail.Section title="Basic Info" variant="flat">
 *   ...
 * </CrudDetail.Section>
 * ```
 *
 * @example Icon in title
 * ```tsx
 * <CrudDetail.Section title={<><MapPinIcon className="size-4" /> Location</>} variant="flat">
 *   ...
 * </CrudDetail.Section>
 * ```
 *
 * @example Trailing action
 * ```tsx
 * <CrudDetail.Section title="Details" trailing={<Button size="sm" variant="outline">Edit</Button>}>
 *   ...
 * </CrudDetail.Section>
 * ```
 */
/** Column layouts for a detail section body, mirroring `CrudForm.Section`'s `layout`. */
const detailLayoutColumns = {
  "single-column": 1,
  "two-column": 2,
  "three-column": 3,
} as const;

// Each column of a section body is two tracks — the labels, then the values — because a shared
// label column is the only thing that makes the values of a column start at one x. A field cannot
// decide it alone: its own `auto` track is its own label's width, so a panel of them draws as many
// label columns as it has rows, and the reader gets no column to run an eye down.
//
// Written out per layout rather than assembled: the CSS compiler only emits classes it can read in
// the source, so a name built at runtime resolves to no rule at all. Each string doubles the track
// list `Grid` would have drawn at that breakpoint, so a section still collapses to one column at
// the width it always did.
const detailLayoutTracks: Record<keyof typeof detailLayoutColumns, string> = {
  "single-column": "grid-cols-[auto_minmax(0,1fr)]",
  "two-column":
    "grid-cols-[auto_minmax(0,1fr)] @sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]",
  "three-column":
    "grid-cols-[auto_minmax(0,1fr)] @sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] @2xl:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]",
};

// A pair of tracks is one cell of the section as the caller counts them, so everything the section
// holds takes the pair and lays out inside it exactly as it did inside a single track — a child
// that claims the whole row still claims the whole row. Only a field whose label sits in the first
// track subgrids into the pair, which is what puts its label in the column its neighbours use; a
// field nested under some other element is not this container's child and keeps its own tracks.
//
// An item that spans a flexible track contributes nothing to an intrinsic one, so the label track
// is measured by the labels alone — a wide table or a long block in the same section cannot widen
// it, and a section holding no such field has no label track at all.
const DETAIL_FIELD_PAIR =
  "[&>*:not(.col-span-full)]:col-span-2 [&>[data-field-layout=inline]]:grid-cols-subgrid";

export interface CrudDetailSectionProps extends SectionShellProps {
  /**
   * Field arrangement inside the section body. `"single-column"` (default)
   * stacks rows; `"two-column"` / `"three-column"` lay fields out in a grid
   * with a wide column gutter and the same tight row rhythm as the stack.
   * Use this instead of a hand-rolled `<Grid>` so row spacing and left inset
   * stay framework-governed across every detail screen.
   */
  layout?: keyof typeof detailLayoutColumns;
}



function DetailSection({ layout = "single-column", ...props }: CrudDetailSectionProps) {
  const { SectionShell } = useFlatUIComponents();
  const columns = detailLayoutColumns[layout];
  const body = cn(detailLayoutTracks[layout], DETAIL_FIELD_PAIR);
  // Fields glide to their new places when the section switches between one and two columns.
  const gridRef = useRef<HTMLDivElement>(null);
  useFieldReflow(gridRef);
  return (
    <SectionShell {...props}>
      {columns === 1 ? (
        // Rows keep the tight rhythm a stacked section reads at. The column gap is the one a
        // field draws between its own label and value, so the two agree and the tracks measure to
        // the labels exactly.
        <div ref={gridRef} className={cn("grid", body)} {...partAttributes(crudDetailSectionBodyStyle, { single: true })}>{props.children}</div>
      ) : (
        // The wide gutter stays between the section's columns: a field overrides it with its own
        // narrower one across the pair it holds, so a label sits close to its value while the
        // columns stay far apart.
        <Grid ref={gridRef} columns={columns} gapX="lg" gapY="xs" divider className={body} {...partAttributes(crudDetailSectionBodyStyle, { single: false })}>
          {props.children}
        </Grid>
      )}
    </SectionShell>
  );
}

// ── Detail.Actions ──
//
// ┌─────────────────────────────────┐
// │ Actions  (border-t, flex row)   │
// │  {children}                     │
// └─────────────────────────────────┘

/** Props for the CrudDetail.Actions sub-component. */
export interface CrudDetailActionsProps {
  /**
   * Push the first action away from the rest.
   *
   * <p>The way out of a panel and the thing that ends the record are opposed, and three screens
   * were expressing that with a `<span className="flex-1" />` between them — a spacer element in a
   * row whose layout is this component's business. `CrudForm.Actions` already took this prop; the
   * detail's did not, so the callers wrote the gap by hand.
   *
   * <p><b>The rest stay a group however many they are</b>, which is why this is an auto margin on
   * the first child rather than `justify-between`. Between divides the whole row evenly, so a
   * third action does not join the group on the right — it lands in the middle of the panel,
   * equidistant from both ends and reading as a thing of its own. Five footers in one console had
   * drifted there, each with a destructive verb marooned mid-row between Close and the primary.
   */
  spread?: boolean;
  className?: string;
  children?: ReactNode;
}

function DetailActions({ spread, className, children }: CrudDetailActionsProps) {
  return (
    <ActionsRow spread={spread} className={className}>
      {children}
    </ActionsRow>
  );
}

/** The actions row; `bare` when all it holds is a close the header already draws. */
function ActionsRow({ spread, bare = false, className, children }: CrudDetailActionsProps & { bare?: boolean }) {
  return (
    <Flex
      gap="sm"
      justify="start"
      className={className}
      {...partAttributes(crudDetailActionsStyle, { spread: !!spread, bare })}
    >
      {children}
    </Flex>
  );
}

// ── Detail.DefaultActions ──
//
// ┌─────────────────────────────────────┐
// │ DefaultActions  (border-t)          │
// │                                     │
// │ ┌──────────┐   ┌──────────┐ ┌──────┐│
// │ │ ← Back   │   │ 🗑 Delete │ │ Edit ││
// │ │ or Close │   │          │ │      ││
// │ └──────────┘   └──────────┘ └──────┘│
// │  (onBack/Close)  (onDelete)(onEdit) │
// └─────────────────────────────────────┘

/** Props for the CrudDetail.DefaultActions sub-component, shared with CrudDetail.ActionFooter. */
export interface CrudDetailDefaultActionsProps {
  onClose?: () => void;
  /** Renders a "← Back" button instead of "Close". Mutually exclusive with `onClose`. */
  onBack?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
  /** When true, disables Edit and Delete action buttons. */
  isPending?: boolean;
  /** Overrides the close button label (defaults to the translated `common.close`). */
  closeLabel?: string;
  /** Overrides the back button label (defaults to the translated `common.back`). */
  backLabel?: string;
  /** Overrides the edit button label (defaults to the translated `common.edit`). */
  editLabel?: string;
  /** Overrides the delete button label (defaults to the translated `common.delete`). */
  deleteLabel?: string;
  className?: string;
  /**
   * The record's own actions, drawn in the leading group ahead of the standard group; the bar folds
   * them into a 「⋯」 menu when it is short of room, the `low` ones first.
   */
  actions?: readonly ActionBarAction[];
  /** Nodes drawn at the head of the leading group as they are, never folded. Prefer `actions`. */
  children?: React.ReactNode;
  /** Disables Edit on its own (independent of `isPending`); pair with `editDisabledReason`. */
  editDisabled?: boolean;
  /** Native tooltip explaining why Edit is disabled. */
  editDisabledReason?: string;
  /** Disables Delete on its own (independent of `isPending`); pair with `deleteDisabledReason`. */
  deleteDisabled?: boolean;
  /** Native tooltip explaining why Delete is disabled. */
  deleteDisabledReason?: string;
}

/** The bar's standard group and leading actions for the props a detail footer takes. */
function useStandardDetailBar({ onClose, onBack, onDelete, onEdit, isPending, closeLabel, backLabel, editLabel, deleteLabel, children, actions = [], editDisabled, editDisabledReason, deleteDisabled, deleteDisabledReason }: CrudDetailDefaultActionsProps) {
  const { t } = useTranslation("simplix/ui");
  const headerHasClose = useContext(HeaderCloseContext);
  // Nothing but a close the header already draws: no way back, no command, no extra action.
  const bare = !onBack && !onDelete && !onEdit && actions.length === 0 && Children.toArray(children).length === 0 && (!onClose || headerHasClose);
  // Back is no CRUD verb: it leads the record's own actions, first because it goes back a step.
  const leadingActions: ActionBarAction[] = [
    ...(onBack ? [{ key: "back", label: backLabel ?? t("common.back"), icon: <ArrowLeftIcon className="h-4 w-4" />, onClick: onBack }] : []),
    ...actions,
  ];
  const standard = {
    remove: onDelete
      ? {
          label: deleteLabel ?? t("common.delete"),
          onClick: onDelete,
          disabled: isPending || deleteDisabled,
          disabledReason: deleteDisabled ? deleteDisabledReason : undefined,
          attributes: { "data-action": "delete" },
        }
      : undefined,
    confirm: onEdit
      ? {
          label: editLabel ?? t("common.edit"),
          onClick: onEdit,
          disabled: isPending || editDisabled,
          disabledReason: editDisabled ? editDisabledReason : undefined,
          attributes: { "data-action": "edit" },
        }
      : undefined,
    // The footer's close stands at the end of the standard group even where the header draws one,
    // so every footer ends the same way.
    exit: onClose && !onBack ? { label: closeLabel ?? t("common.close"), onClick: onClose, attributes: { "data-action": "close" } } : undefined,
  };
  return { leadingActions, standard, bare };
}

/**
 * Standard detail footer: the record's own actions in a leading group, the standard group of
 * Delete, Edit and Close at the end (see {@link ActionBar}). A not-applicable Edit or Delete stays
 * visible but disabled, carrying its reason, rather than being hidden: the bar is stable.
 */
function DetailDefaultActions(props: CrudDetailDefaultActionsProps) {
  const { leadingActions, standard, bare } = useStandardDetailBar(props);
  const leading = Children.toArray(props.children).length > 0 ? props.children : undefined;
  return (
    <ActionsRow bare={bare} className={props.className}>
      <ActionBar actions={leadingActions} leading={leading} {...standard} />
    </ActionsRow>
  );
}

// ── Detail.ActionFooter ──
//
// The same bar as DefaultActions, with the domain actions handed as nodes.

/** Props for the CrudDetail.ActionFooter sub-component. */
export interface CrudDetailActionFooterProps extends Omit<CrudDetailDefaultActionsProps, "actions"> {
  /**
   * Domain lifecycle action buttons (submit, review, cancel, resend, renew, …) the caller draws,
   * at the head of the leading group. They are never folded; `leadingActions` are.
   */
  actions: ReactNode;
  /** Leading actions the bar draws and can fold into its 「⋯」 menu, after `actions`. */
  leadingActions?: readonly ActionBarAction[];
}

/**
 * Detail footer whose leading group starts with domain action nodes the caller draws itself; the
 * same bar as {@link DetailDefaultActions} otherwise.
 */
function DetailActionFooter({ actions, leadingActions, ...rest }: CrudDetailActionFooterProps) {
  const bar = useStandardDetailBar({ ...rest, actions: leadingActions });
  return (
    <Stack gap="sm" className={rest.className} {...partAttributes(crudDetailActionFooterStyle, {})}>
      <ActionBar actions={bar.leadingActions} leading={actions} {...bar.standard} />
    </Stack>
  );
}

// ── Compound component assembly ──

/**
 * Compound component for building read-only CRUD detail views.
 *
 * ```
 * ┌─────────────────────────────────────┐
 * │  header                       [X]   │
 * ├─────────────────────────────────────┤
 * │  <CrudDetail.Section>               │
 * │    field rows (label: value)        │
 * │  </CrudDetail.Section>             │
 * ├─────────────────────────────────────┤
 * │  AuditFooter (via auditData prop)  │
 * ├─────────────────────────────────────┤
 * │  <CrudDetail.DefaultActions>        │
 * │  [← Back]        [Delete] [Edit]   │
 * └─────────────────────────────────────┘
 * ```
 *
 * Sub-components: Section, Actions, DefaultActions, ActionFooter, AuditFooter, List, Table.
 * A sub-list inside the panel is `List` when its rows are a name and a value, and `Table` when
 * the reader compares values down a column — anything with a header row is a `Table`.
 * Use `DefaultActions` for a single-row footer, `ActionFooter` for a two-tier footer
 * (a domain lifecycle-action row above the standard row).
 */
export const CrudDetail = Object.assign(DetailRoot, {
  Section: DetailSection,
  Actions: DetailActions,
  DefaultActions: DetailDefaultActions,
  ActionFooter: DetailActionFooter,
  AuditFooter: DetailAuditFooter,
  List: DetailPagedList,
  Table: DetailPagedTable,
});
