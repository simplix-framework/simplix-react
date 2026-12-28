import { latePart } from "../../base/display/late-part";

/** How much of the editor a field draws: its toolbar and what can be put into the text. */
export type PlateEditorVariant = "basic" | "standard" | "advanced";

/**
 * Lazily-loaded Plate editor presets shared by {@link PlateEditorField} and
 * {@link PlateEditorI18nField}. The Plate editor stack (plugins, lowlight
 * grammars, slate runtime) is by far the heaviest dependency of the field
 * namespace, so the presets are code-split: forms without a rich-text field
 * never fetch it.
 */
export const PLATE_EDITOR_PRESETS = {
  basic: latePart(() => import("../plate-editor/plate-editor-basic").then((m) => m.PlateEditorBasic)),
  standard: latePart(() => import("../plate-editor/plate-editor-standard").then((m) => m.PlateEditorStandard)),
  advanced: latePart(() => import("../plate-editor/plate-editor-advanced").then((m) => m.PlateEditorAdvanced)),
} as const;
