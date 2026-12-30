import { type RefObject, useEffect, useRef } from "react";

import { holdFocus } from "../base/controls/use-kept-focus";
import { HEADINGS, paneHeading, paneIsReading, RECORD_PANE } from "../crud/shared/record-pane";
import { controlsOf, recordRowOf } from "../crud/shared/record-rows";
import { focusNow, focusOn, movesUnderWay, onceDrawn, OUT_OF_REACH, takesFocus } from "./focus-moves";

/** What stands for one of several on a screen: a row of a table, an entry of a list, a card, or a line that is pressed whole. */
const ROW = 'tr, li, [role="row"], [role="listitem"], [data-slot="crud-card"], :is(button, a)[data-part]:not([data-slot])';

/** For how many milliseconds the focus waits until what a command changed is drawn. */
const DRAWN_WITHIN = 1000;

/** For how many milliseconds the focus waits for the heading of a screen that was opened, which may still be loaded. */
const OPENED_WITHIN = 5000;

/** Where a control stands on its screen, which tells its place once the control is gone. */
export interface ScreenPlace {
  readonly control: HTMLElement;
  /** What it is called, read while it stands: a button at work says something else. */
  readonly name: string;
  /** Whether the browser shows the focus on it, as it does for a reader at the keyboard. */
  readonly shown: boolean;
  readonly path: string;
  /** From the control outward to the screen: each element, and what it stands in. */
  readonly trail: readonly { readonly child: Element; readonly parent: Element }[];
  /** Its row, what that stands in, and its place among the rows there. */
  readonly row: { readonly element: Element; readonly among: Element; readonly at: number } | undefined;
}

/** The screens that keep the focus now, the one drawn last at the end. */
const screens: HTMLElement[] = [];

/** How many regions put the focus on a screen that is opened in them ({@link useOpenedScreen}). */
let opening = 0;

/** The path of the screen that was drawn last there: until it is the present one, another screen is still on its way. */
let drawnPath = "";

/** What a control is called: by its own label, by that of its field, or by what it says. */
const nameOf = (control: HTMLElement): string =>
  control.getAttribute("aria-label") ?? (control as Partial<HTMLInputElement>).labels?.[0]?.textContent?.trim() ?? control.textContent?.trim() ?? "";

const sameKind = (one: Element, other: Element): boolean => one.tagName === other.tagName && one.getAttribute("data-part") === other.getAttribute("data-part");

const rowsAmong = (among: Element, row: Element): HTMLElement[] => [...among.children].filter((one): one is HTMLElement => sameKind(one, row));

/**
 * Where a control stands on the screen it is drawn in.
 *
 * @returns nothing for one that stands on no screen, as in a dialog or in the menu of the window
 * @internal
 */
export function screenPlaceOf(control: HTMLElement): ScreenPlace | undefined {
  const screen = screens.at(-1);
  if (!screen || control === screen || !screen.contains(control)) return undefined;
  const trail: { child: Element; parent: Element }[] = [];
  for (let child: Element = control; child !== screen && child.parentElement; child = child.parentElement) trail.push({ child, parent: child.parentElement });
  const element = control.closest(ROW);
  const among = element && screen.contains(element) ? element.parentElement : null;
  return {
    control,
    name: nameOf(control),
    shown: control.matches(":focus-visible"),
    path: window.location.pathname,
    trail,
    row: element && among ? { element, among, at: rowsAmong(among, element).indexOf(element as HTMLElement) } : undefined,
  };
}

/** The controls of an area that are the control of the place drawn anew: of its kind, and called by its name. */
const likeIn = (area: Element, { control, name }: ScreenPlace): HTMLElement[] =>
  [...area.querySelectorAll<HTMLElement>(control.tagName)].filter((one) => one === control || (one.getAttribute("type") === control.getAttribute("type") && nameOf(one) === name));

/** Puts the focus on a control, also on a button that is off for now, which holds it until the focus leaves. */
function takeFocus(control: HTMLElement): boolean {
  if (takesFocus(control)) control.focus({ preventScroll: true });
  return document.activeElement === control || holdFocus(control);
}

/** The row that stands for the record the lost control belonged to, or the one that took its place. */
function rowFor({ row }: ScreenPlace, screen: HTMLElement, area: Element): HTMLElement | undefined {
  if (!row) return undefined;
  if (row.element.isConnected) return row.element as HTMLElement;
  const recordId = /^(?:list|tree)-row-(.+)$/.exec((row.element as HTMLElement).dataset.testid ?? "")?.[1];
  const anew = recordId === undefined ? undefined : recordRowOf(screen, recordId);
  if (anew) return anew;
  // The whole list was drawn anew where what the row stood in is gone as well.
  const among = row.among.isConnected ? row.among : [...area.querySelectorAll(ROW)].find((one) => sameKind(one, row.element))?.parentElement;
  const rows = among ? rowsAmong(among, row.element) : [];
  return rows[Math.min(Math.max(row.at, 0), rows.length - 1)];
}

/** The last heading ahead of the place, in the smallest area around it that has one. */
function headingBefore({ trail }: ScreenPlace, screen: HTMLElement): HTMLElement | undefined {
  const at = trail.findIndex(({ parent }) => parent.isConnected);
  const areas = at === -1 ? [screen] : trail.slice(at).map(({ parent }) => parent);
  let inner: Element | undefined;
  for (const area of areas) {
    // What the area holds stands at the place itself until a smaller area was looked through.
    const past = inner;
    const ahead = [...area.querySelectorAll<HTMLElement>(HEADINGS)].filter((one) => takesFocus(one) && (past === undefined || Boolean(past.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_PRECEDING)));
    if (ahead.length > 0) return past === undefined ? ahead[0] : ahead.at(-1);
    inner = area;
  }
  return [...screen.querySelectorAll<HTMLElement>(HEADINGS)].find(takesFocus);
}

/** Puts the focus on a row: on its control of that name or its first one, and on the row itself for a reader with a pointer, whom a control would show its hint. */
function takeRow(row: HTMLElement, { name, shown }: ScreenPlace): boolean {
  const controls = controlsOf(row);
  const control = row.matches("button, a") ? row : (controls.find((one) => nameOf(one) === name) ?? controls[0]);
  if (shown && control) return takeFocus(control);
  focusOn(row);
  return document.activeElement === row;
}

const headingOf = (screen: Element): HTMLElement | undefined => [...screen.querySelectorAll<HTMLElement>(HEADINGS)].find(takesFocus);

/**
 * Gives the focus to the first heading of the screen once it can be reached, unless something holds it.
 *
 * @returns whether a screen takes care of it
 * @internal
 */
export function landOnHeading(): boolean {
  const screen = screens.at(-1);
  if (!screen) return false;
  const settle = (): boolean => {
    if (focusNow()) return true;
    const heading = screen.closest(OUT_OF_REACH) ? undefined : headingOf(screen);
    if (heading) focusOn(heading);
    return heading !== undefined;
  };
  onceDrawn(settle, () => undefined, { within: DRAWN_WITHIN });
  return true;
}

/**
 * Gives the focus to what stands for a control that is gone with what a command changed: its row or the one that took its
 * place, else the same control where its form was drawn anew, else the heading of the record it belonged to, else the
 * heading its place stands under. What is still being read is waited for, for a moment: a key that is pressed meanwhile
 * goes on from the heading. A focus that somebody moved is left alone, and nothing scrolls.
 *
 * @returns whether a screen takes care of it
 * @internal
 */
export function landFocus(place: ScreenPlace | undefined): boolean {
  const screen = screens.at(-1);
  if (!screen || !place) return false;
  // A record that opens or closes moves the focus itself.
  if (movesUnderWay()) return true;
  const { trail, row } = place;
  const stays = window.location.pathname === place.path;
  // The control went away with its screen, and the screen that is on its way takes the focus.
  if (!stays && opening > 0 && drawnPath !== window.location.pathname) return true;
  const inRecord = stays && trail.some(({ child }) => child.matches(RECORD_PANE));
  const paneNow = () => (inRecord ? screen.querySelector(RECORD_PANE) : null);
  const inForm = trail.some(({ child }) => child.matches("form"));
  const again = (area: Element) => {
    const gone = trail.find(({ parent }) => parent.isConnected)?.child;
    return likeIn(area, place)[gone && gone !== place.control ? likeIn(gone, place).indexOf(place.control) : 0];
  };
  const settle = (): boolean => {
    if (focusNow()) return true;
    if (screen.closest(OUT_OF_REACH)) return false;
    const area = trail.find(({ parent }) => parent.isConnected)?.parent ?? screen;
    if (stays) {
      const rowNow = rowFor(place, screen, area);
      if (rowNow && takeRow(rowNow, place)) return true;
      const control = again(area);
      if (control && takeFocus(control)) return true;
    }
    const pane = paneNow();
    const heading = pane ? (paneIsReading(pane) ? null : paneHeading(pane)) : stays && (row || inRecord || inForm) ? null : headingBefore(place, screen);
    if (!heading) return false;
    focusOn(heading);
    return true;
  };
  onceDrawn(settle, () => undefined, {
    within: DRAWN_WITHIN,
    last: () => {
      const pane = paneNow();
      const heading = (pane && paneHeading(pane)) ?? headingBefore(place, screen);
      if (heading && !focusNow()) focusOn(heading);
    },
  });
  return true;
}

/**
 * Keeps the focus on the screen when the control that held it leaves with what a command changed: a decided request, a verb
 * the record no longer offers, a form that was saved and drawn anew. A browser lets the focus fall to the page then, and a
 * reader at the keyboard starts over from the first control of the window. {@link landFocus} says where it goes, and an
 * overlay whose opener is gone asks the same (`useOverlayFocus`).
 *
 * What leaves with the press itself is a change of view, as a chip that is taken off or a text that is unfolded: the browser
 * goes on from the place it stood at, and so it does inside a form that stands.
 *
 * Call it once, in the element a console draws its screens in.
 *
 * @param region the element the screens are drawn in
 */
export function useScreenFocus(region: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const screen = region.current;
    if (!screen) return;
    screens.push(screen);
    let place: ScreenPlace | undefined;
    let pressing = false;
    let released: ReturnType<typeof setTimeout> | undefined;
    const press = () => {
      pressing = true;
      clearTimeout(released);
      released = setTimeout(() => {
        pressing = false;
      });
    };
    const taken = ({ target }: FocusEvent) => {
      place = target instanceof HTMLElement ? screenPlaceOf(target) : undefined;
    };
    // A press beside every control takes the focus from one that still stands. A browser may tell of one that is removed too, ahead of it.
    const left = ({ relatedTarget }: FocusEvent) => {
      if (relatedTarget === null) queueMicrotask(() => {
        if (place?.control.isConnected && !focusNow()) place = undefined;
      });
    };
    const drawn = new MutationObserver((changes) => {
      if (!place || place.control.isConnected || focusNow()) return;
      const lost = place;
      place = undefined;
      const area = lost.trail.find(({ parent }) => parent.isConnected)?.parent;
      if (!pressing && !area?.closest("form")) return void landFocus(lost);
      const added = changes.flatMap((change) => [...change.addedNodes]);
      const anew = area && likeIn(area, lost).find((one) => added.some((node) => node.contains(one)));
      if (anew) takeFocus(anew);
    });
    if (focusNow()) place = screenPlaceOf(focusNow()!);
    document.addEventListener("focusin", taken);
    document.addEventListener("focusout", left);
    window.addEventListener("keydown", press, true);
    window.addEventListener("click", press, true);
    drawn.observe(screen, { childList: true, subtree: true });
    return () => {
      screens.splice(screens.indexOf(screen), 1);
      clearTimeout(released);
      drawn.disconnect();
      document.removeEventListener("focusin", taken);
      document.removeEventListener("focusout", left);
      window.removeEventListener("keydown", press, true);
      window.removeEventListener("click", press, true);
    };
  }, [region]);
}

/**
 * Puts the focus on the heading of each screen the reader opens, so that a screen reader says where they are and the next
 * `Tab` goes on from there. It stayed on the entry of the menu, or fell to the page with the link that was pressed.
 *
 * A screen that opens at a field, a form or a record puts the focus there itself, and keeps it, as a form does that opens in
 * a dialog or a drawer over the screen: once that is closed, `useOverlayFocus` gives the focus to the heading. A screen with
 * no heading takes the focus as a whole. The first screen of a page takes none, and neither does one nobody opened, as by a redirect
 * while the page loads. Nothing scrolls.
 *
 * Call it once, beside {@link useScreenFocus}.
 *
 * @param region the element the screens are drawn in
 * @param screen names the screen that is drawn there now, as by the path of its route; `undefined` until one is
 */
export function useOpenedScreen(region: RefObject<HTMLElement | null>, screen: string | undefined): void {
  const drawn = useRef(screen);
  /** What held the focus as the reader pressed last, a control or the way back of the browser: by the time a screen is drawn, a field of its own may hold it. */
  const pressed = useRef<HTMLElement | undefined>(undefined);
  useEffect(() => {
    opening += 1;
    drawnPath = window.location.pathname;
    const press = () => {
      pressed.current = focusNow();
    };
    for (const act of ["keydown", "click", "popstate"]) window.addEventListener(act, press, true);
    return () => {
      opening -= 1;
      for (const act of ["keydown", "click", "popstate"]) window.removeEventListener(act, press, true);
    };
  }, []);
  useEffect(() => {
    if (screen === undefined || drawn.current === screen) return;
    const first = drawn.current === undefined;
    drawn.current = screen;
    const nobodyOpened = first || navigator.userActivation?.hasBeenActive === false;
    /** Whether the screen, or the reader, has put the focus somewhere on it. A page header keeps its element over another title. */
    const placed = (area: HTMLElement) => {
      const held = focusNow();
      return held !== undefined && held !== pressed.current && held !== headingOf(area) && held !== area && area.contains(held);
    };
    const give = (heading: HTMLElement) => {
      // A heading that holds the focus already is read out only as it takes it.
      if (focusNow() === heading) heading.blur();
      focusOn(heading);
    };
    /** Gives the focus to a screen as a whole for this once: standing focusable, it would take that of every press on its ground. */
    const giveWhole = (area: HTMLElement) => {
      if (!area.hasAttribute("tabindex")) area.addEventListener("blur", () => area.removeAttribute("tabindex"), { once: true });
      focusOn(area);
    };
    const settle = (): boolean => {
      const area = region.current;
      if (!area || area.closest(OUT_OF_REACH)) return false;
      if (placed(area)) return true;
      const heading = headingOf(area);
      if (heading) give(heading);
      return heading !== undefined;
    };
    let stop = () => undefined as void;
    // A screen states its title in an effect of its own, and a record it opens at waits for its own heading by then.
    const drawnBy = setTimeout(() => {
      drawnPath = window.location.pathname;
      if (nobodyOpened || movesUnderWay()) return;
      stop = onceDrawn(settle, () => undefined, {
        within: OPENED_WITHIN,
        // A reader who goes on among the entries of the menu is left there.
        last: (key) => {
          const area = region.current;
          // Behind a form that opened over it the screen takes nothing: the trap of the form would fetch the focus back.
          if (!area || area.closest(OUT_OF_REACH) || placed(area) || (key && focusNow())) return;
          const heading = headingOf(area);
          if (heading) give(heading);
          else giveWhole(area);
        },
      });
    });
    return () => {
      clearTimeout(drawnBy);
      stop();
    };
  }, [region, screen]);
}
