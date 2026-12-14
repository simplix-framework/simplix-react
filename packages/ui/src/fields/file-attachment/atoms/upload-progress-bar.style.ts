import { defineSlotStyle } from "../../../design/slot-style";

/** The progress bar, under the facts of the file being uploaded. */
export const uploadProgressBarStyle = defineSlotStyle({
  slot: "upload-progress-bar",
  base: "mt-1 w-full",
  variants: {},
  defaultVariants: {},
});

/** The track of the progress bar. */
export const uploadProgressBarTrackStyle = defineSlotStyle({
  slot: "upload-progress-bar-track",
  base: "h-1 w-full overflow-hidden rounded-full bg-muted",
  variants: {},
  defaultVariants: {},
});

/** The fill of the progress bar: as wide as the progress, or a third of the track crossing it while the progress is not known. */
export const uploadProgressBarFillStyle = defineSlotStyle({
  slot: "upload-progress-bar-fill",
  base: "h-full rounded-full bg-upload",
  variants: { known: { true: "transition-[width]", false: "w-1/3 animate-upload-sweep" } },
  defaultVariants: { known: true },
});
