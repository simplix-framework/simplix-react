import { defineSlotStyle } from "../../design/slot-style";

/**
 * A footer's row of actions: the record's own actions in a leading group, the standard group
 * (delete, commit, close) at the end. `stack` puts the two groups on two full-width lines, the
 * leading one first, when one line cannot hold them.
 */
export const actionBarStyle = defineSlotStyle({
  slot: "action-bar",
  base: "relative flex w-full min-w-0 gap-2",
  variants: {
    stack: { true: "flex-col items-stretch", false: "flex-row items-center justify-between" },
    // Only the standard group: it keeps the end of the row.
    lone: { true: "justify-end", false: "" },
  },
  defaultVariants: { stack: false, lone: false },
});

/**
 * One group of joined buttons. In a stacked bar every group fills its line and its buttons share
 * the line evenly; `min-w-fit` keeps a share from cutting a label. On one line a group keeps its
 * natural width (`shrink-0`): the bar reads its buttons' widths there to decide what to fold, and a
 * group squeezed by a narrow bar (a window widening from a phone's width) would be read too small.
 */
export const actionBarGroupStyle = defineSlotStyle({
  slot: "action-bar-group",
  base: "flex min-w-0",
  variants: {
    fill: { true: "w-full [&>*]:min-w-fit [&>*]:flex-1", false: "shrink-0" },
    // A first action with a cut label takes what the menu leaves of the line, so its group gives way.
    cut: { true: "!shrink", false: "" },
    // The caller's nodes stand on a line of their own over the buttons.
    wrap: { true: "flex-wrap" },
  },
  defaultVariants: { fill: false, cut: false },
});

/**
 * What a caller draws ahead of the leading group's buttons (a count of changes, a button of its own): no button of the
 * group, so it stands on their line and, with buttons after it, apart from the first of them. A lead whose one
 * node is empty now (a live region with no change to count) keeps no distance, so the first button stands at the
 * bar's edge. `alone` gives it a line of its own, where its text wraps, and `over` a distance from the buttons under it.
 */
export const actionBarLeadStyle = defineSlotStyle({
  slot: "action-bar-lead",
  base: "!flex-none flex items-center gap-2",
  variants: {
    apart: { true: "[&:not(:has(>:only-child:empty))]:pr-3" },
    alone: { true: "!w-full !min-w-0 !shrink", false: "" },
    over: { true: "pb-2" },
  },
  defaultVariants: { alone: false },
});

/** The rule between the two lines of a stacked bar. */
export const actionBarRuleStyle = defineSlotStyle({
  slot: "action-bar-rule",
  base: "h-px w-full bg-border",
  variants: {},
  defaultVariants: {},
});

/**
 * A button inside a group. Joined to its neighbours: square inner corners, the line it shares with
 * the one before drawn once (`-ml-px`, with a coloured line raised over a neutral one).
 *
 * <p>The group clears the button's own shadow, so it states the halo of the keyboard focus itself: cleared with the
 * rest, a confirm dialog showed nobody whether Enter would delete or cancel.
 *
 * <p>A held button keeps its line (`!border-input`, over a design that clears a disabled button's
 * border), so it stays as large as its neighbours in the group.
 *
 * <p>`remove` (delete) and `confirm` (edit, save, register) are soft fills of the action hues so
 * the two read as one pattern; `emphasis` is a leading action to press first, filled with the
 * commit hue; `caution` is a leading action that is hard to take back, its label in the delete
 * ink; `plain` is anything else, the close and the cancel among them.
 */
export const actionBarButtonStyle = defineSlotStyle({
  slot: "action-bar-button",
  as: "part",
  base: "relative rounded-none border shadow-none focus-visible:shadow-[var(--focus-halo)] [&:not(:first-child)]:-ml-px first:rounded-l-md last:rounded-r-md [[data-slot=action-bar-lead]+&]:ml-0 [[data-slot=action-bar-lead]+&]:rounded-l-md focus-visible:z-[2] disabled:!opacity-100 disabled:!border-input disabled:bg-muted disabled:text-muted-foreground aria-disabled:!opacity-100 aria-disabled:!border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground",
  variants: {
    tone: {
      remove:
        "z-[1] border-[color-mix(in_oklab,var(--action-remove)_var(--action-soft-line),var(--background))] bg-[color-mix(in_oklab,var(--action-remove)_var(--action-soft-fill),var(--background))] text-[var(--action-remove-ink)] hover:bg-[color-mix(in_oklab,var(--action-remove)_calc(var(--action-soft-fill)_+_6%),var(--background))] hover:text-[var(--action-remove-ink)]",
      confirm:
        "z-[1] border-[color-mix(in_oklab,var(--action-confirm)_var(--action-soft-line),var(--background))] bg-[color-mix(in_oklab,var(--action-confirm)_var(--action-soft-fill),var(--background))] text-[var(--action-confirm-ink)] hover:bg-[color-mix(in_oklab,var(--action-confirm)_calc(var(--action-soft-fill)_+_6%),var(--background))] hover:text-[var(--action-confirm-ink)]",
      emphasis:
        "z-[1] border-[var(--action-confirm)] bg-[var(--action-confirm)] text-[var(--action-confirm-foreground)] hover:bg-[color-mix(in_oklab,var(--action-confirm),var(--foreground)_10%)] hover:text-[var(--action-confirm-foreground)]",
      caution: "border-input bg-background text-[var(--action-remove-ink)] hover:text-[var(--action-remove-ink)]",
      plain: "border-input bg-background",
    },
    // Its label is wider than the line: it takes what the menu button leaves of it.
    cut: { true: "!min-w-0 !shrink !grow-[99]", false: "" },
  },
  defaultVariants: { tone: "plain", cut: false },
});

/** An action folded into the bar's 「⋯」 menu: its glyph, then its name. */
export const actionBarMenuItemStyle = defineSlotStyle({
  slot: "action-bar-menu-item",
  as: "part",
  base: "gap-2",
  variants: {
    caution: { true: "text-[var(--action-remove-ink)]", false: "" },
    /** A closed action that says why keeps its row whole and fades its name alone: the reason is there to be read. */
    explained: { true: "data-[disabled]:opacity-100 [&>svg]:opacity-50", false: "" },
  },
  defaultVariants: { caution: false, explained: false },
});

/** The name of a folded action, faded beside the reason it cannot be taken. */
export const actionBarMenuItemNameStyle = defineSlotStyle({
  slot: "action-bar-menu-item-name",
  base: "",
  variants: { faded: { true: "opacity-50", false: "" } },
  defaultVariants: { faded: false },
});

/** Why a folded action cannot be taken now, under its name. */
export const actionBarMenuItemReasonStyle = defineSlotStyle({
  slot: "action-bar-menu-item-reason",
  base: "max-w-72 text-xs text-muted-foreground",
  variants: {},
  defaultVariants: {},
});

/** The label of an action wider than its line: cut at its end, whole in the button's title. */
export const actionBarLabelStyle = defineSlotStyle({
  slot: "action-bar-label",
  base: "min-w-0 truncate",
  variants: {},
  defaultVariants: {},
});
