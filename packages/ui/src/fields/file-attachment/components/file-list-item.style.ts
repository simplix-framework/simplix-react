import { defineSlotStyle } from "../../../design/slot-style";

/** One file or image row. It is as tall while the file is uploaded as once it is stored: the bar of an upload lies along its lower edge and takes no line of its own. */
export const fileListItemStyle = defineSlotStyle({
  slot: "file-list-item",
  base: "relative overflow-hidden rounded-lg border bg-card transition-shadow",
  variants: {
    // The error border replaces the resting border, so each sits in its own value.
    tone: { default: "border-input", error: "border-destructive/50 bg-destructive/5" },
    dragging: { true: "shadow-lg", false: "" },
  },
  defaultVariants: { tone: "default", dragging: false },
});

/** The main row; gaps and padding step up with container width. */
export const fileListItemRowStyle = defineSlotStyle({
  slot: "file-list-item-row",
  base: "min-h-14.5 gap-3 px-3 py-2",
  variants: {},
  defaultVariants: {},
});

/** The name of the file over the line of its facts. */
export const fileListItemBodyStyle = defineSlotStyle({
  slot: "file-list-item-body",
  base: "gap-0.5",
  variants: {},
  defaultVariants: {},
});

/** The file name. */
export const fileListItemNameStyle = defineSlotStyle({
  slot: "file-list-item-name",
  base: "text-sm font-medium",
  variants: {},
  defaultVariants: {},
});

/** The action buttons. */
export const fileListItemActionsStyle = defineSlotStyle({
  slot: "file-list-item-actions",
  base: "gap-1.5",
  variants: {},
  defaultVariants: {},
});

/** The error expansion of a failed row. */
export const fileListItemErrorStyle = defineSlotStyle({
  slot: "file-list-item-error",
  base: "gap-1.5 border-t border-dashed border-destructive/30 px-3 py-1.5",
  variants: {},
  defaultVariants: {},
});

/** The warning glyph in the error expansion. */
export const fileListItemErrorIconStyle = defineSlotStyle({
  slot: "file-list-item-error-icon",
  base: "text-destructive",
  variants: {},
  defaultVariants: {},
});

/** The error message text. */
export const fileListItemErrorMessageStyle = defineSlotStyle({
  slot: "file-list-item-error-message",
  base: "text-(length:--fs-label) leading-(--lh-label) text-destructive",
  variants: {},
  defaultVariants: {},
});

/** The facts under the file name: its size, or the state of its upload, in one small line of even figures. */
export const fileListItemCaptionStyle = defineSlotStyle({
  slot: "file-list-item-caption",
  base: "text-xs tabular-nums",
  variants: { tone: { muted: "text-muted-foreground", upload: "text-upload", failed: "font-medium text-destructive" } },
  defaultVariants: { tone: "muted" },
});

/** The line under the file name: its facts, then its description after a middle dot. */
export const fileListItemFactsStyle = defineSlotStyle({
  slot: "file-list-item-facts",
  base: "gap-1.5 text-xs text-muted-foreground",
  variants: {},
  defaultVariants: {},
});

/** The file's description after its facts on the same line, in the caption's size and a stronger ink than the facts. */
export const fileListItemDescriptionStyle = defineSlotStyle({
  slot: "file-list-item-description",
  base: "text-xs text-foreground/80",
  variants: {},
  defaultVariants: {},
});

/** The turning mark of an upload in progress. */
export const fileListItemSpinStyle = defineSlotStyle({
  slot: "file-list-item-spin",
  base: "size-4 shrink-0 animate-spin text-upload",
  variants: {},
  defaultVariants: {},
});

/** An action of a file row; the retry of a failed upload takes the tone of the failure. */
export const fileActionButtonStyle = defineSlotStyle({
  slot: "file-action-button",
  as: "part",
  base: "shrink-0",
  variants: { retry: { true: "border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive", false: "" } },
  defaultVariants: { retry: false },
});
