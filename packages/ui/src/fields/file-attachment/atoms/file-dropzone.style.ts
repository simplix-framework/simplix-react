import { defineSlotStyle } from "../../../design/slot-style";

/** The compact dropzone row. */
export const fileDropzoneStyle = defineSlotStyle({
  slot: "file-dropzone",
  base: "min-h-15 gap-3 rounded-lg border border-dashed px-3 py-2 transition-colors",
  variants: {
    // The dragged-over colours replace the resting ones, so each sits in its own value.
    over: {
      true: "border-upload bg-upload-soft",
      false: "border-input bg-muted/30",
    },
    disabled: { true: "opacity-50", false: "" },
  },
  defaultVariants: { over: false, disabled: false },
});

/** The upload icon tile. */
export const fileDropzoneIconStyle = defineSlotStyle({
  slot: "file-dropzone-icon",
  as: "part",
  base: "shrink-0 border-upload text-upload hover:bg-upload-soft hover:text-upload",
  variants: {},
  defaultVariants: {},
});

/** The constraint pills row. */
export const fileDropzoneMetaStyle = defineSlotStyle({
  slot: "file-dropzone-meta",
  base: "gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground",
  variants: {},
  defaultVariants: {},
});

/** One constraint pill. */
export const fileDropzonePillStyle = defineSlotStyle({
  slot: "file-dropzone-pill",
  base: "gap-1",
  variants: {},
  defaultVariants: {},
});

/** The current and maximum file count. */
export const fileDropzoneCountStyle = defineSlotStyle({
  slot: "file-dropzone-count",
  base: "ml-0.5 font-bold tabular-nums text-foreground",
  variants: {},
  defaultVariants: {},
});

/** The allowed extensions pill that opens a tooltip. */
export const fileDropzoneExtensionsStyle = defineSlotStyle({
  slot: "file-dropzone-extensions",
  base: "gap-1 text-muted-foreground transition-colors hover:text-foreground",
  variants: {},
  defaultVariants: {},
});

/** The title line of the extensions tooltip. */
export const fileDropzoneExtensionsTitleStyle = defineSlotStyle({
  slot: "file-dropzone-extensions-title",
  base: "mb-0.5 text-(length:--fs-2xs) leading-(--lh-2xs) font-semibold uppercase tracking-wide opacity-75",
  variants: {},
  defaultVariants: {},
});

/** The title of the zone over the line of what the field takes. */
export const fileDropzoneBodyStyle = defineSlotStyle({
  slot: "file-dropzone-body",
  base: "gap-0.5",
  variants: {},
  defaultVariants: {},
});

/** The title of the zone. */
export const fileDropzoneTitleStyle = defineSlotStyle({
  slot: "file-dropzone-title",
  base: "text-sm font-medium",
  variants: {},
  defaultVariants: {},
});
