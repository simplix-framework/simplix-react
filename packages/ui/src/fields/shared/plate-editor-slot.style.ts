import { defineSlotStyle } from "../../design/slot-style";

/** The box that keeps the editor's place while its code is fetched, and where it could not be. */
export const plateEditorSlotStyle = defineSlotStyle({
  slot: "plate-editor-slot",
  base: "rounded-md border border-input bg-background p-4 text-center text-sm text-muted-foreground",
  variants: {},
  defaultVariants: {},
});

/** The turning mark of an editor on its way. */
export const plateEditorSlotSpinnerStyle = defineSlotStyle({
  slot: "plate-editor-slot-spinner",
  base: "animate-spin rounded-full border-2 border-current border-t-transparent",
  variants: {},
  defaultVariants: {},
});
