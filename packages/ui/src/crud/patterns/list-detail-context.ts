import { createContext } from "react";

import type { DetailResizeControl } from "./detail-resize";

/**
 * How the detail appears.
 *
 * <p>`"panel"` beside the list, `"drawer"` slid in from the right edge over the full height,
 * `"dialog"` as a centred modal. An installation picks one through `UIProvider`'s
 * `detailPresentation`, and a screen can set its own on `variant`.
 */
export type ListDetailVariant = "panel" | "dialog" | "drawer";

export interface ListDetailContextValue {
  variant: ListDetailVariant;
  activePanel: "list" | "detail";
  setActivePanel: (panel: "list" | "detail") => void;
  dialogHeight?: string;
  /** The detail's width in px, which the drawer and the dialog cap themselves at as the panel does. */
  detailWidth?: number;
  /** What the detail's resize handle reads and moves, in every variant. */
  resize?: DetailResizeControl;
  /**
   * Names the form that stands open in the detail, or `undefined` once none does. The list-detail
   * keeps the form where it was opened until then ({@link useRecordOnPhone}).
   * {@link ListDetailViewSwitch} calls it for the forms it draws.
   */
  setOpenForm?: (openForm: string | undefined) => void;
}

export const ListDetailContext = createContext<ListDetailContextValue>({
  variant: "panel",
  activePanel: "list",
  setActivePanel: () => {},
});
