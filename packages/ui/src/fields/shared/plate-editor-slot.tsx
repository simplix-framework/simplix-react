import { useTranslation } from "@simplix-react/i18n/react";
import type { CSSProperties, ReactNode } from "react";

import { Button } from "../../base/controls/button";
import { LatePartSlot } from "../../base/display/late-part";
import { slotAttributes } from "../../design/slot-style";
import { plateEditorSlotSpinnerStyle, plateEditorSlotStyle } from "./plate-editor-slot.style";
import { PLATE_EDITOR_PRESETS, type PlateEditorVariant } from "./plate-editor-presets";

/** The height each preset opens its text at, the row of tools over it and the line of its keys under it. */
const PRESET_HEIGHT: Record<PlateEditorVariant, number> = { basic: 200, standard: 250, advanced: 300 };
const TOOLS_HEIGHT = 42;
const KEYS_HEIGHT = 22;

interface PlateEditorSlotProps {
  readonly variant: PlateEditorVariant;
  /** The height the field opens the editor's text at; the preset's own where the field states none. */
  readonly defaultHeight?: number | string;
  /** What the field lays on the editor's frame, such as the room of a language column. */
  readonly style?: CSSProperties;
  /** Draws the editor with its preset. */
  readonly children: (preset: ReturnType<(typeof PLATE_EDITOR_PRESETS)[PlateEditorVariant]["current"]>) => ReactNode;
}

/**
 * The place of a rich-text editor, whose code comes after the form. The box stands at the editor's
 * height from the start, so a form does not read as one without the field and does not jump as the
 * editor comes. An editor that could not be fetched says so in the box and is fetched again on a press
 * or as the connection returns; the form around it, and the value of the field, stay as they are. One
 * lost a second time may be a file a deploy replaced, which only the page loaded anew brings: the box
 * then offers that too, with what it costs, and leaves it to the reader, who has a form in hand.
 */
export function PlateEditorSlot({ variant, defaultHeight, style, children }: PlateEditorSlotProps) {
  const { t } = useTranslation("simplix/ui");
  const text = defaultHeight || PRESET_HEIGHT[variant];
  const box = (content: ReactNode, role: "status" | "alert") => (
    <div
      role={role}
      className="flex w-full flex-col items-center justify-center gap-3"
      style={{ ...style, minHeight: `calc(${typeof text === "number" ? `${text}px` : text} + ${TOOLS_HEIGHT + KEYS_HEIGHT}px)` }}
      {...slotAttributes(plateEditorSlotStyle, {})}
    >
      {content}
    </div>
  );
  return (
    <LatePartSlot
      part={PLATE_EDITOR_PRESETS[variant]}
      pending={box(
        <>
          <span aria-hidden className="size-5" {...slotAttributes(plateEditorSlotSpinnerStyle, {})} />
          {t("common.loading")}
        </>,
        "status",
      )}
      failed={(retry, retried) =>
        box(
          <>
            {t(retried ? "plateEditor.loadFailedAgain" : "plateEditor.loadFailed")}
            <span className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" size="sm" onClick={retry}>
                {t("common.retry")}
              </Button>
              {retried ? (
                <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                  {t("plateEditor.reloadPage")}
                </Button>
              ) : null}
            </span>
          </>,
          "alert",
        )
      }
    >
      {children}
    </LatePartSlot>
  );
}
