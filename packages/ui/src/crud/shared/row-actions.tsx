import { useTranslation } from "@simplix-react/i18n/react";
import { MenuLink } from "../../menu/menu-link";
import { useRouter } from "../../adapters/router-provider";
import { type MouseEvent, type ReactNode } from "react";

import { useFlatUIComponents } from "../../provider/ui-provider";
import { Flex } from "../../primitives";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import {
  rowActionsMenuItemReasonStyle,
  rowActionsMenuItemStyle,
  rowActionsStripButtonStyle,
  rowActionsStripStyle,
} from "./row-actions.style";
import {
  ArrowUpDownIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisIcon,
  EyeIcon,
  FolderTreeIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  UnlinkIcon,
  XCircleIcon,
} from "./icons";

/**
 * Row-level action kinds a list or tree row can offer.
 *
 * <p><b>`download` and `cancel` are here rather than typed as a `view` carrying its own icon.</b>
 * The type decides the glyph, and the glyph is the whole control in the icon strip — so a row
 * offering a verb this list does not name gets whatever the author reached for, and a ledger
 * fetching a file and a ledger destroying one both ended up under a trash can. Both verbs are
 * generic enough that any console row can want them, and the set says which glyph the reader will
 * meet.
 */
export type ActionType = "view" | "edit" | "delete" | "download" | "cancel" | "duplicate" | "locate" | "add-child" | "reorder" | "move" | "unlink" | "select";

/** How the action cluster renders: labelled buttons (outline/ghost) or a compact icon strip. */
export type ActionVariant = "outline" | "ghost" | "icon";

/**
 * How many of a row's actions stand as buttons, the rest being entries of one 「⋯」 menu.
 *
 * - `none`: every action is a button.
 * - `all`: one 「⋯」 button holds every action. A table whose actions do not fit beside its
 *   columns draws this, so the row keeps its columns instead of scrolling the buttons out of sight.
 * - `keep-view`: the `view` action stays a button beside the 「⋯」 that holds the rest. A card
 *   draws this, so a narrow card carries two large targets rather than a row of small ones.
 *
 * A menu is drawn only for two or more actions: a single one stays a button of its own.
 */
export type ActionFold = "none" | "all" | "keep-view";

/** One row action. `label`/`icon` fall back to the type's defaults when omitted. */
export interface RowActionDef<T> {
  type: ActionType;
  onClick: (row: T) => void;
  /**
   * The action's name. A function reads it from the row, so one toggle verb says what it will do
   * to this row (Enable or Disable, Suspend or Reinstate) instead of the list carrying two
   * actions of which one is always disabled. Pair it with an `icon` function so the glyph follows.
   * Omitted, the type's own label is used.
   */
  label?: string | ((row: T) => string);
  icon?: ReactNode | ((row: T) => ReactNode);
  when?: (row: T) => boolean;
  disabled?: (row: T) => boolean;
  /**
   * Why this row cannot take the action, when it cannot.
   *
   * <p><b>A disabled control that does not say why is a dead end.</b> The reader presses, nothing
   * happens, and they have no way to tell whether the record is in the wrong state, whether they
   * lack the permission, or whether the product is broken — and the three call for three different
   * next moves. Returning a sentence puts it in the tooltip, on the same control they pressed.
   *
   * <p>Read only when `disabled` says so, so a row that can act carries no tooltip it does not
   * need. Where the reason is the same for every row, a constant string is what the function
   * returns.
   */
  disabledReason?: (row: T) => string | undefined;
  /**
   * Where the action takes the reader, when it is a destination rather than a change.
   *
   * <p><b>A row that says 「가서 보기」 is still a row action.</b> Given `onClick` alone it is a
   * button that navigates, which reads to the browser as a press — no middle-click, no open in a
   * new tab, no address on hover. Given this it is a link wearing the action's shape, so the
   * column stays one thing and the reader keeps what a link gives them.
   *
   * <p>`onClick` is still called where both are given, for a screen that has to record the
   * departure. A disabled action never navigates.
   */
  href?: (row: T) => string | undefined;
}

const ACTION_LABEL_KEYS: Record<ActionType, string> = {
  view: "common.view",
  edit: "common.edit",
  delete: "common.delete",
  download: "common.download",
  cancel: "common.cancel",
  duplicate: "common.duplicate",
  locate: "common.locate",
  "add-child": "tree.addChild",
  reorder: "tree.reorder",
  move: "tree.move",
  unlink: "common.unlink",
  select: "common.select",
};

const ACTION_ICONS: Record<ActionType, ReactNode> = {
  view: <EyeIcon className="size-4" />,
  edit: <PencilIcon className="size-4" />,
  delete: <TrashIcon className="size-4" />,
  download: <DownloadIcon className="size-4" />,
  cancel: <XCircleIcon className="size-4" />,
  duplicate: <CopyIcon className="size-4" />,
  locate: <MapPinIcon className="size-4" />,
  "add-child": <PlusIcon className="size-4" />,
  reorder: <ArrowUpDownIcon className="size-4" />,
  move: <FolderTreeIcon className="size-4" />,
  unlink: <UnlinkIcon className="size-4" />,
  select: <CheckIcon className="size-4" />,
};

/**
 * Column width the action cluster needs for the given variant.
 *
 * <p><b>The labelled variants scale with the action count, same as the icon one.</b> A flat width
 * held for every count is right only at one count: two labelled buttons measure 157px of content
 * before the cell's own padding, so a column fixed at the one-button width puts the second button
 * past the cell and the reader finds it by scrolling a table that gives no sign of scrolling. The
 * numbers are measured off a `size="xs"` button carrying an icon and a two-to-four syllable label,
 * which is what a console row draws.
 *
 * <p><b>The one-button case keeps the old width as a floor</b>, because a single long label is
 * wider than the average this is built from and there is nothing beside it to reveal the clip.
 *
 * <p><b>Both variants pay for the cell's own horizontal padding</b>, which is the `+ 24` on each
 * line — a table cell is `px-3`, so a width covering only the buttons hands the cluster a content
 * box 24px narrower than what it asked for. The icon strip is the case where that goes silent: it
 * is one `overflow-hidden` box, so the last glyph is simply cut in half with no scrollbar, no
 * ellipsis and nothing in the DOM saying the row is wider than its column. A two-icon cluster
 * measures 59px of content (two `size-7` buttons, the divider between them, and the strip's own
 * border) against the 40px a padding-blind 64 leaves it, and the trash can beside every 보기 was
 * drawn with its right edge missing on every row of the list.
 *
 * @param actions every action declared for the row, including the ones a given row hides
 * @param variant how the cluster renders — bare glyphs, or buttons carrying their labels
 * @param fold how many of the actions stand as buttons; `all` is one 「⋯」 button
 * @returns the column width in px
 */
export function getActionColumnWidth(
  actions: RowActionDef<unknown>[],
  variant: ActionVariant,
  fold: ActionFold = "none",
): number {
  // A folded cluster is one 「⋯」 button whatever the count, as wide as a one-glyph strip.
  if (fold === "all" && actions.length > 1) return 29 + 25;
  // 28 per `size-7` button, 1 for each divider between two of them, 2 for the strip's own border.
  if (variant === "icon") return actions.length * 29 + 25;
  return Math.max(120, actions.length * 78 + (actions.length - 1) * 8 + 24);
}

/** The name an action carries on this row: its own label, read from the row when it is a function, else the type's. */
function actionLabel<T>(action: RowActionDef<T>, row: T, fallback: string): string {
  if (typeof action.label === "function") return action.label(row);
  return action.label ?? fallback;
}

/** Per-row action cluster shared by the list and tree tables. */
export function RowActionCell<T>({
  row,
  actions,
  variant,
  size = "xs",
  fold = "none",
}: {
  row: T;
  actions: RowActionDef<T>[];
  variant: ActionVariant;
  /** Button size for the outline/ghost variant. Lists render `xs`, trees `sm`. */
  size?: "xs" | "sm";
  /** How many of the actions stand as buttons; the rest go into one 「⋯」 menu. */
  fold?: ActionFold;
}) {
  const { t } = useTranslation("simplix/ui");
  const router = useRouter();
  const {
    Button,
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
  } = useFlatUIComponents();
  const visible = actions.filter((a) => !a.when || a.when(row));
  if (visible.length === 0) return null;

  const handleClick = (e: MouseEvent, action: RowActionDef<T>) => {
    e.stopPropagation();
    action.onClick(row);
  };

  // Which actions stand as buttons and which go into the 「⋯」 menu.
  const view = fold === "keep-view" ? visible.find((a) => a.type === "view") : undefined;
  const rest = view ? visible.filter((a) => a !== view) : visible;
  const folded = fold !== "none" && rest.length > 1;
  const standing = folded ? (view ? [view] : []) : visible;
  // A card's buttons are touch targets; a table row keeps the strip's own size.
  const large = fold === "keep-view";

  // A menu entry does what its button would: the action's own handler, then its destination.
  const selectFromMenu = (action: RowActionDef<T>) => {
    action.onClick(row);
    const href = action.href?.(row);
    if (!href) return;
    if (router && href.startsWith("/") && !href.startsWith("//")) router.navigate(href);
    else window.location.assign(href);
  };

  const menu = folded && (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={t("common.moreActions")}
              {...partAttributes(rowActionsStripButtonStyle, { ruled: standing.length > 0, large })}
              onClick={(e: MouseEvent) => e.stopPropagation()}
            >
              <EllipsisIcon className="size-4" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{t("common.moreActions")}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" onClick={(e: MouseEvent) => e.stopPropagation()}>
        {rest.map((action, i) => {
          const label = actionLabel(action, row, t(ACTION_LABEL_KEYS[action.type]));
          const resolvedIcon = typeof action.icon === "function" ? action.icon(row) : action.icon;
          const icon = resolvedIcon ?? ACTION_ICONS[action.type];
          const isDisabled = action.disabled?.(row) ?? false;
          const reason = isDisabled ? action.disabledReason?.(row) : undefined;
          return (
            <DropdownMenuItem
              key={`${action.type}-${i}`}
              disabled={isDisabled}
              onSelect={() => selectFromMenu(action)}
              {...partAttributes(rowActionsMenuItemStyle, {})}
            >
              {icon}
              <span className="flex min-w-0 flex-col">
                <span>{label}</span>
                {/* A disabled entry says why, the way the button's tooltip did. */}
                {reason && <span {...slotAttributes(rowActionsMenuItemReasonStyle, {})}>{reason}</span>}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (variant === "icon" || folded) {
    return (
      <TooltipProvider>
        <Flex justify="end" align="center">
          <div className="inline-flex items-center overflow-hidden" {...slotAttributes(rowActionsStripStyle, {})}>
            {standing.map((action, i) => {
              const label = actionLabel(action, row, t(ACTION_LABEL_KEYS[action.type]));
              const resolvedIcon = typeof action.icon === "function" ? action.icon(row) : action.icon;
              const icon = resolvedIcon ?? ACTION_ICONS[action.type];
              const isDisabled = action.disabled?.(row) ?? false;
              const reason = isDisabled ? action.disabledReason?.(row) : undefined;
              const button = (
                <Button
                  size="icon-xs"
                  variant="ghost"
                  // The button's only content is a mark, so without this it has no accessible
                  // name at all: a Radix tooltip describes a control while it is open, it does
                  // not name one, and a control nobody has hovered is never open. Assistive
                  // technology would announce every row's actions as unlabelled buttons.
                  aria-label={label}
                  {...partAttributes(rowActionsStripButtonStyle, { ruled: i > 0, large })}
                  onClick={(e) => handleClick(e, action)}
                  disabled={isDisabled}
                >
                  {icon}
                </Button>
              );
              return (
                <Tooltip key={`${action.type}-${i}`}>
                  {/* A disabled button swallows pointer events, so a disabled action hung
                      straight off the trigger has no tooltip at all — and this is the strip where
                      the tooltip IS the label, so the reader is left with a greyed glyph and no
                      way to learn either what it does or why it will not. The labelled variant
                      wrapped for this reason and this one did not. */}
                  <TooltipTrigger asChild>
                    {isDisabled ? (
                      <span className="inline-flex cursor-default">{button}</span>
                    ) : (
                      button
                    )}
                  </TooltipTrigger>
                  {/* `disabledReason` was documented as reaching the tooltip and reached only the
                      labelled variant's, so every reason written for an icon strip — which is the
                      default variant — was on the screen nowhere. The label still leads it: a bare
                      sentence explains a control the reader cannot name. */}
                  <TooltipContent>{reason ? `${label}: ${reason}` : label}</TooltipContent>
                </Tooltip>
              );
            })}
            {menu}
          </div>
        </Flex>
      </TooltipProvider>
    );
  }

  // outline / ghost variant
  return (
    <TooltipProvider>
      <Flex gap="xs" justify="end" wrap>
        {visible.map((action, i) => {
          const label = actionLabel(action, row, t(ACTION_LABEL_KEYS[action.type]));
          const resolvedIcon = typeof action.icon === "function" ? action.icon(row) : action.icon;
          const icon = resolvedIcon ?? ACTION_ICONS[action.type];
          const isDisabled = action.disabled?.(row) ?? false;
          const reason = isDisabled ? action.disabledReason?.(row) : undefined;
          const button = (
            <Button
              key={`${action.type}-${i}`}
              size={size}
              variant={variant}
              onClick={(e) => handleClick(e, action)}
              disabled={isDisabled}
            >
              {icon}
              {label}
            </Button>
          );
          // A destination is a link wearing the action's shape, so the reader keeps middle-click
          // and the address on hover — which a button that navigates takes from them.
          const href = isDisabled ? undefined : action.href?.(row);
          const control = href ? <MenuLink href={href}>{button}</MenuLink> : button;
          if (!reason) return control;
          // The disabled button swallows pointer events, so the tooltip hangs off a span around it
          // rather than off the button — without that wrapper the reason is unreachable, which is
          // the whole failure it exists to avoid.
          return (
            <Tooltip key={`${action.type}-${i}`}>
              <TooltipTrigger asChild>
                <span className="inline-flex cursor-default">{control}</span>
              </TooltipTrigger>
              <TooltipContent>{reason}</TooltipContent>
            </Tooltip>
          );
        })}
      </Flex>
    </TooltipProvider>
  );
}
