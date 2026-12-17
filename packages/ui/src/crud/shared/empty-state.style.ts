import { defineSlotStyle } from "../../design/slot-style";

/**
 * The empty-state placeholder; `sm` is the panel-section weight.
 *
 * <p>Its vertical padding is the least room kept above and below the statement when its container is
 * short. The rest of the weight is the two spacers', which give it up first.
 */
export const emptyStateStyle = defineSlotStyle({
  slot: "empty-state",
  base: "px-6 text-center",
  variants: {
    size: { sm: "py-3", default: "py-4" },
    bordered: { true: "rounded-lg border", false: "rounded-none border-0" },
  },
  defaultVariants: { size: "default", bordered: true },
});

/**
 * The room above and below the statement where its container has room to spare: with the padding it
 * makes the full weight (20px at `sm`, 64px at the default size), and it shrinks to nothing before
 * the statement is cut by a container shorter than that.
 */
export const emptyStateSpacerStyle = defineSlotStyle({
  slot: "empty-state-spacer",
  base: "grow-0 shrink",
  variants: { size: { sm: "basis-2", default: "basis-12" } },
  defaultVariants: { size: "default" },
});

/** The round badge around the icon. */
export const emptyStateIconStyle = defineSlotStyle({
  slot: "empty-state-icon",
  base: "rounded-full bg-muted text-muted-foreground",
  variants: { size: { sm: "mb-2", default: "mb-3" } },
  defaultVariants: { size: "default" },
});

/** The title line. */
export const emptyStateTitleStyle = defineSlotStyle({
  slot: "empty-state-title",
  base: "font-semibold",
  variants: { size: { sm: "text-sm", default: "text-base" } },
  defaultVariants: { size: "default" },
});

/** The description line. */
export const emptyStateDescriptionStyle = defineSlotStyle({
  slot: "empty-state-description",
  base: "mt-1 text-muted-foreground",
  variants: { size: { sm: "text-xs", default: "text-sm" } },
  defaultVariants: { size: "default" },
});

/** The block holding the action. */
export const emptyStateActionStyle = defineSlotStyle({
  slot: "empty-state-action",
  base: "",
  variants: { size: { sm: "mt-2", default: "mt-4" } },
  defaultVariants: { size: "default" },
});

/** The quiet line under the action. */
export const emptyStateFooterStyle = defineSlotStyle({
  slot: "empty-state-footer",
  base: "text-muted-foreground text-xs",
  variants: { size: { sm: "mt-2", default: "mt-4" } },
  defaultVariants: { size: "default" },
});
