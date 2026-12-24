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

/** What {@link useRecordOnPhone} answers. */
export interface RecordOnPhone {
  /** The window is as narrow as a phone now. */
  readonly narrow: boolean;
  /**
   * The record is drawn as a phone draws it, as the page, whatever presentation was chosen. It
   * follows the window, except while a form is open: then it is what the window gave as the form
   * opened.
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
 * effect at once, and the next view is placed by the width the window has then.
 *
 * <p>`CrudPage` of the console kit and {@link ListDetail} both read this one rule, so a page and a
 * list-detail on its own agree.
 *
 * @param openForm the open form's name ({@link openFormOf}), or `undefined` where none is open
 */
export function useRecordOnPhone(openForm: string | undefined): RecordOnPhone {
  const { now, held } = useHeldMediaQuery(PHONE_WIDTH, openForm);
  return { narrow: now, asPage: held };
}
