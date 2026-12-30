import { defineSlotStyle } from "../../../design/slot-style";

/**
 * The line that says how the keyboard leaves the editor. It shows while the focus is in the editor and keeps its room while it
 * does not: a line that came and went would move the fields under the editor between the press and the release of a pointer. A
 * reader who works by touch has no such key, and no room is kept for the line.
 */
export const plateEditorKeysStyle = defineSlotStyle({
  slot: "plate-editor-keys",
  base: "px-4 pb-1.5 text-xs text-muted-foreground [[data-slot=plate-editor-wrapper]:not(:focus-within)_&]:invisible pointer-coarse:hidden",
  variants: {},
  defaultVariants: {},
});
