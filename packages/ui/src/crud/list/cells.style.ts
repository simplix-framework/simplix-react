import { defineSlotStyle } from "../../design/slot-style";
import { FLAG_EDGE } from "../../fields/shared/field-parts.style";

/** A cell that shows a flag beside its text. */
export const cellFlagRowStyle = defineSlotStyle({
  slot: "cell-flag-row",
  base: "gap-1.5",
  variants: {},
  defaultVariants: {},
});

/** The box a country flag is clipped to. */
export const cellFlagStyle = defineSlotStyle({
  slot: "cell-flag",
  base: `rounded-[var(--radius-2xs)] ${FLAG_EDGE}`,
  variants: {},
  defaultVariants: {},
});
