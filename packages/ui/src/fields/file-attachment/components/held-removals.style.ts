import { defineSlotStyle } from "../../../design/slot-style";

/** The line of a stored file that the form's save will delete, with the way back beside it. */
export const heldRemovalStyle = defineSlotStyle({
  slot: "held-removal",
  base: "gap-x-2 gap-y-1 text-xs text-muted-foreground",
  variants: {},
  defaultVariants: {},
});
