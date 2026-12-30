import { type KeyboardEvent as ReactKeyboardEvent, type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";

import { focusNow, focusOn, onceDrawn, openerFor, OUT_OF_REACH, takesFocus } from "../../hooks/focus-moves";
import { landOnHeading } from "../../hooks/use-screen-focus";
import { paneHeading, paneIsReading } from "../shared/record-pane";
import { controlsOf, type NamedPlace, namedPlaceOf, namedRowAt, recordRowOf, recordRows } from "../shared/record-rows";
import type { CrudView } from "./crud-search";

/** A field that is typed in, which nothing that opens by itself takes the focus from. */
const TYPED_IN = "textarea, select, [contenteditable]:not([contenteditable='false']), input:not([type='button'], [type='checkbox'], [type='radio'], [type='submit'], [type='reset'], [type='image'], [type='range'], [type='color'], [type='file'])";

/** A control whose own list stands open, which `Escape` closes ahead of the record. */
const HOLDS_LIST = '[role="combobox"][aria-expanded="true"], [aria-haspopup][aria-expanded="true"]';

/** For how many milliseconds a closed record looks for the row to give the focus back to, in a list that is drawn anew. */
const GIVEN_BACK_WITHIN = 1000;

/** What a record or a form was opened from. */
interface Opener {
  /** The control that was pressed; none for a row, which takes no focus from a pointer. */
  readonly control?: HTMLElement;
  /** What the control is called, by which it is known again in a row drawn anew. */
  readonly name?: string;
  /** The record that was opened; none for a new form. */
  readonly recordId?: string;
  /** Where its row stood among the rows, which another one has taken once the record is gone from the list; -1 for none. */
  readonly place: number;
  /** Where the control stood among rows that belong to no list and name themselves, as the lanes of a day. */
  readonly named?: NamedPlace;
}

const nameOf = (control: HTMLElement): string => control.getAttribute("aria-label") ?? control.textContent?.trim() ?? "";

/**
 * Puts the focus on the heading of the record that was opened.
 *
 * @returns whether that is settled; not while the record is still read, or the page still lies behind the menu or the dialog
 *     the record was opened from: a heading that takes the focus there is announced to nobody
 */
function takeHeading(pane: HTMLElement | null): boolean {
  if (!pane || pane.closest(OUT_OF_REACH)) return false;
  const held = focusNow();
  if (held && (pane.contains(held) || held.matches(TYPED_IN))) return true;
  const heading = paneIsReading(pane) ? null : paneHeading(pane);
  if (!heading) return false;
  focusOn(heading);
  return true;
}

/**
 * Where the focus goes once a record is closed. From the keyboard it is the control the record was opened from, else that of
 * the same name in the row of the record, else the first one of the row. A reader with a pointer is given the row itself,
 * which lights up nothing and opens no hint.
 */
function placeOfReturn(opener: Opener | undefined, recordId: string | undefined, byPointer: boolean): HTMLElement | undefined {
  const row = recordId === undefined ? undefined : recordRowOf(document, recordId);
  const pressed = opener?.control && takesFocus(opener.control) ? opener.control : undefined;
  const inRow = (one: HTMLElement) => (byPointer ? one : (controlsOf(one).find((control) => nameOf(control) === opener?.name) ?? controlsOf(one)[0] ?? one));
  // A record that was opened from another one on screen belongs to its own row, and not to what the first was opened from.
  const own = opener !== undefined && (opener.recordId === undefined || opener.recordId === recordId);
  if (pressed && own && !(byPointer && row)) return pressed;
  if (row) return inRow(row);
  if (pressed) return pressed;
  const rows = opener && opener.place >= 0 ? recordRows() : [];
  const next = rows[Math.min(opener?.place ?? 0, rows.length - 1)];
  return next && inRow(next);
}

/** Gives the focus back once a record is closed, and answers whether that is settled. */
function giveBack(opener: Opener | undefined, recordId: string | undefined, byPointer: boolean): boolean {
  const own = placeOfReturn(opener, recordId, byPointer);
  const named = own ? undefined : namedRowAt(opener?.named ?? []);
  const to = own ?? (named && (byPointer ? named : (controlsOf(named)[0] ?? named)));
  // The question that was asked before the record closed is still on its way out.
  if (to?.closest(OUT_OF_REACH)) return false;
  if (focusNow()) return true;
  if (!to) return false;
  focusOn(to);
  // The page knows no such row by its record, and what was done in the record may have moved it out of sight.
  if (named) to.scrollIntoView?.({ block: "nearest" });
  return true;
}

/** What tells {@link useRecordFocus} which record stands open. */
export interface RecordFocusOptions {
  readonly view: CrudView;
  readonly selectedId: string | undefined;
  /** The record that is drawn, which is still the one before it while that one fades out. */
  readonly displayedId: string | null;
  /** Closes what stands open back to the list. */
  readonly close: () => void;
}

/** What the pane of a record hands to the element it is drawn in ({@link useRecordFocus}). */
export interface RecordPaneFocus {
  readonly ref: RefObject<HTMLDivElement | null>;
  readonly onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
}

/**
 * Moves the keyboard with a record that opens beside its list, or in the list's place, as a dialog does by itself.
 *
 * - A record the reader opens takes the focus on its heading, once it is read. Left where it was, on the row or on the button
 *   of the row's menu, a reader who works by the keyboard or by ear was told of nothing and had the whole list to go through.
 *   A form puts the focus on its first field itself.
 * - One that is only drawn takes none: the page opened or loaded again at its address, a record that is read anew, another
 *   presentation of it. Nor does a record take the focus from a field that is typed in.
 * - Closed, it gives the focus back to what it was opened from, or to its row where that was drawn anew. Where the row is gone
 *   as well, as after a delete, the row in its place takes it, and the heading of the screen where no row stands. A row that is
 *   no list's and no tree's, as a lane of a day or a card of a board, is known by the name it states (`data-focus-key`).
 * - `Escape` in the pane presses the close button of its head, so a form with typed input asks what that button asks.
 *
 * A record in a drawer or a dialog is left to the overlay, which hands these to no element.
 *
 * @internal
 */
export function useRecordFocus({ view, selectedId, displayedId, close }: RecordFocusOptions): RecordPaneFocus {
  const pane = useRef<HTMLDivElement>(null);
  const seen = useRef<{ readonly key: string; readonly recordId: string | undefined } | undefined>(undefined);
  const opener = useRef<Opener | undefined>(undefined);
  /** The move that is still to be made. */
  const wanted = useRef<"heading" | "opener" | undefined>(undefined);
  const reader = useRef({ acted: false, byPointer: false });
  const key = view === "list" ? "" : `${view}:${selectedId ?? ""}`;
  // Read while the next view is drawn, when what was pressed and the pane before it still stand.
  const changes = seen.current?.key !== key;
  const held = changes ? focusNow() : undefined;
  const pressed = held && openerFor(held);
  const stood = changes && pane.current !== null;
  const inPane = pressed !== undefined && pane.current?.contains(pressed) === true;
  const named = pressed && !inPane ? namedPlaceOf(pressed) : undefined;

  useLayoutEffect(() => {
    const before = seen.current;
    if (before?.key !== key) {
      // A page the reader came to from another screen opens its record for them; one that was loaded with it does not.
      const opened = before ? reader.current.acted || inPane || wanted.current !== undefined : (navigator.userActivation?.hasBeenActive ?? false);
      seen.current = { key, recordId: view === "list" ? before?.recordId : selectedId };
      reader.current.acted = false;
      if (view === "list") {
        wanted.current = opened && stood ? "opener" : undefined;
      } else {
        wanted.current = opened && view === "detail" ? "heading" : undefined;
        const from = inPane ? undefined : pressed;
        // What is pressed in the pane goes away with it: what was opened first is what the reader comes back to.
        if (from || !before || before.key === "") {
          const row = selectedId === undefined ? undefined : recordRowOf(document, selectedId);
          opener.current = { control: from, name: from && nameOf(from), recordId: selectedId, place: row ? recordRows().indexOf(row) : -1, named };
        }
      }
    }
    const over = () => {
      wanted.current = undefined;
    };
    if (wanted.current === "heading" && displayedId === selectedId) return onceDrawn(() => takeHeading(pane.current), over);
    if (wanted.current === "opener") return onceDrawn(() => giveBack(opener.current, seen.current?.recordId, reader.current.byPointer), over, { within: GIVEN_BACK_WITHIN, last: landOnHeading });
    return undefined;
    // What was read while the view was drawn belongs to the change of `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, displayedId]);

  useEffect(() => {
    const act = (event: Event) => {
      reader.current.acted = true;
      if (event.type === "keydown") reader.current.byPointer = false;
      if (event.type === "pointerdown") reader.current.byPointer = true;
    };
    // A screen reader presses with a click alone, and the browser's Back button tells the page nothing else.
    const ACTS = ["keydown", "pointerdown", "click", "popstate"] as const;
    for (const one of ACTS) window.addEventListener(one, act, true);
    return () => {
      for (const one of ACTS) window.removeEventListener(one, act, true);
    };
  }, []);

  const closeNow = useRef(close);
  closeNow.current = close;
  const onKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return;
    const { currentTarget, target } = event;
    // What stands open over the record is drawn elsewhere on the page, and closes itself.
    if (!(target instanceof HTMLElement) || !currentTarget.contains(target) || target.closest(HOLDS_LIST)) return;
    // The browser empties a search field that holds words.
    if (target instanceof HTMLInputElement && target.type === "search" && target.value !== "") return;
    event.preventDefault();
    const button = currentTarget.querySelector<HTMLElement>('[data-crud-slot="close"]');
    if (button) button.click();
    else closeNow.current();
  }, []);

  return { ref: pane, onKeyDown };
}
