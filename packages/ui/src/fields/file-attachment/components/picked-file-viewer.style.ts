import { defineSlotStyle } from "../../../design/slot-style";

/** The sentence in the place of a picked file the browser cannot show. */
export const pickedFileViewerNoteStyle = defineSlotStyle({
  slot: "picked-file-viewer-note",
  base: "rounded bg-muted px-4 py-10 text-center text-muted-foreground",
  variants: {},
  defaultVariants: {},
});
