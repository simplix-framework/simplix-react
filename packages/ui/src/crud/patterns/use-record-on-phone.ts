import { useEffect, useSyncExternalStore } from "react";

import { useHeldMediaQuery } from "../../hooks/use-held-media-query";
import type { CrudView } from "./crud-search";

/** Below the `md` breakpoint, where the panel layout stacks the detail over the list. */
export const PHONE_WIDTH = "(max-width: 767px)";

/**
 * The form a view stands open with, by a name that changes with the form, or `undefined` where the
 * view only reads: `useRecordOnPhone` holds its answer as long as this name stays.
 *
 * @param view what the page draws; a view whose form the page does not have is not open
 * @param selectedId the record an edit form edits
 */
export function openFormOf(view: CrudView | "empty", selectedId?: string | null): string | undefined {
  if (view === "new") return "new";
  if (view === "edit") return `edit-${selectedId ?? ""}`;
  return undefined;
}

/** The parts of a record that hold its place now, and the readers of whether there are any. */
const holders = new Set<symbol>();
const readers = new Set<() => void>();
const tell = () => readers.forEach((reader) => reader());
const subscribe = (reader: () => void) => {
  readers.add(reader);
  return () => void readers.delete(reader);
};

/**
 * Holds the place of the record on screen while something the reader works in stands open over it.
 *
 * <p>The dialog of a record's command is a part of the record: a record mounted anew in another place
 * closes it, with what was typed there. A dialog says so with this hook for as long as it is open, and
 * {@link useRecordOnPhone} then answers as it does for an open form.
 *
 * @param open whether it is open
 */
export function useHoldRecordPlace(open: boolean): void {
  useEffect(() => {
    if (!open) return undefined;
    const holder = Symbol("record place");
    holders.add(holder);
    tell();
    return () => {
      holders.delete(holder);
      tell();
    };
  }, [open]);
}

/**
 * How many dialogs stand open that say so with {@link useHoldRecordPlace}: `ConfirmDialog` and the dialogs of the kits.
 *
 * <p>A form whose save asks the reader something first waits on that answer and not on the server. It knows by the
 * count, which rose after the save was pressed; a form drawn in a dialog of its own counts that one from the start.
 */
export function useOpenDialogCount(): number {
  return useSyncExternalStore(subscribe, () => holders.size, () => 0);
}

/** What {@link useRecordOnPhone} answers. */
export interface RecordOnPhone {
  /** The window is as narrow as a phone now. */
  readonly narrow: boolean;
  /**
   * The record is drawn as a phone draws it, as the page, whatever presentation was chosen. It
   * follows the window, except while a form or a dialog of the record is open: then it is what the
   * window gave as that opened.
   */
  readonly asPage: boolean;
}

/**
 * Whether a record is drawn as the page because the window is a phone's.
 *
 * <p><b>An open form keeps the place it was opened in until it closes.</b> The presentations are
 * different branches of the tree, and React mounts a form anew in another branch: turning a phone
 * or narrowing a window dropped everything typed, without the question a change of presentation
 * asks. So only the window's share of the choice is held. A presentation the reader picks takes
 * effect at once, and the next view is placed by the width the window has then. A dialog open over
 * the record holds it the same way ({@link useHoldRecordPlace}).
 *
 * <p>`CrudPage` of the console kit and {@link ListDetail} both read this one rule, so a page and a
 * list-detail on its own agree.
 *
 * @param openForm the open form's name ({@link openFormOf}), or `undefined` where none is open
 */
export function useRecordOnPhone(openForm: string | undefined): RecordOnPhone {
  const dialogOpen = useSyncExternalStore(subscribe, () => holders.size > 0, () => false);
  const { now, held } = useHeldMediaQuery(PHONE_WIDTH, openForm ?? (dialogOpen ? "dialog" : undefined));
  return { narrow: now, asPage: held };
}
