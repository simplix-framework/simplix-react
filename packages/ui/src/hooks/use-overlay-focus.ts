import { useCallback, useEffect, useRef, useState } from "react";

import { holdFocus } from "../base/controls/use-kept-focus";
import { openerFor, takesFocus } from "./focus-moves";
import { landFocus, landOnHeading, type ScreenPlace, screenPlaceOf } from "./use-screen-focus";

/** Where the focus stood: the element, and what tells its place once the element itself is gone. */
interface FocusPlace {
  readonly element: HTMLElement;
  /** From the element outward to the overlay: each parent, with the neighbour that came before. */
  readonly trail: readonly { readonly parent: Element; readonly before: Element | null }[];
}

/** What an overlay was opened from, and where that stood on its screen, for a command that takes it away. */
interface Opener {
  readonly control: HTMLElement;
  readonly place: ScreenPlace | undefined;
}

/** An overlay that is open now. */
interface OpenOverlay {
  readonly content: HTMLElement;
  /** Puts the focus where it last stood in the overlay, or on the overlay where that is gone. */
  readonly resume: () => void;
  /** Hands it what an overlay under it was opened from, which it gives the focus back to where its own opener is gone. */
  readonly inherit: (opener: Opener) => void;
}

/** The modal overlays that are open, the one on top last. */
const openOverlays: OpenOverlay[] = [];

const TABBABLE = "a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable], [tabindex]";

/** Whether the focus can go back to what an overlay was opened from. */
const takesFocusBack = ({ control }: Opener): boolean => takesFocus(control);

/** Whether an overlay has nothing it was opened from. A button that is off for a moment, as while its work is saved, is still there. */
const openerGone = (opener: Opener | null): boolean => opener === null || !opener.control.isConnected;

function placeOf(element: HTMLElement, content: HTMLElement): FocusPlace {
  const trail: { parent: Element; before: Element | null }[] = [];
  for (let node: Element = element; node !== content && node.parentElement; node = node.parentElement) {
    trail.push({ parent: node.parentElement, before: node.previousElementSibling });
  }
  return { element, trail };
}

/** Whether a control stands in an overlay that is closed and only leaves the page by its animation yet. */
const isLeavingWith = (control: HTMLElement): boolean => control.closest('[role="dialog"], [role="alertdialog"]')?.getAttribute("data-state") === "closed";

/** Whether `element` comes after the place, for a reader who goes through the overlay with Tab. */
function comesAfter(place: FocusPlace, element: Element): boolean {
  const { element: held, trail } = place;
  if (held.isConnected) return Boolean(held.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
  const level = trail.find(({ parent }) => parent.isConnected);
  if (!level) return true;
  const { parent, before } = level;
  // What replaced the element stands where it stood: behind the neighbour that came before it, or
  // at the head of the parent where it was the first.
  if (before?.isConnected) {
    return !before.contains(element) && Boolean(before.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
  }
  return Boolean(parent.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
}

/** The next element Tab reaches from a place whose own element can no longer hold the focus. */
function nextStop(content: HTMLElement, place: FocusPlace | null, backwards: boolean): HTMLElement | undefined {
  const stops = [...content.querySelectorAll<HTMLElement>(TABBABLE)].filter((one) => one.tabIndex >= 0 && takesFocus(one));
  if (!place) return backwards ? stops[stops.length - 1] : stops[0];
  const after = stops.findIndex((one) => comesAfter(place, one));
  // Past either end the round begins again, as it does in the overlay itself.
  if (backwards) return after === -1 ? stops[stops.length - 1] : stops[after - 1] ?? stops[stops.length - 1];
  return stops[after] ?? stops[0];
}

/**
 * Keeps the keyboard inside a modal overlay when the element that held the focus goes away.
 *
 * Radix traps the focus by putting it back on the element that had it last. Where that element was
 * removed or disabled meanwhile (the button that opened a second overlay and was gone when that one
 * closed, a button that is processing), nothing holds the focus, and the next Tab goes to the page
 * behind the overlay, whose buttons can then be pressed. Two moments are covered:
 *
 * - an overlay closes whose opener is gone: the focus goes to the overlay under it, never behind it;
 * - Tab is pressed while nothing holds the focus: it goes on from the place where the focus stood.
 *
 * Where a second overlay opens in the same press that closes the first, the first has no focus to
 * give back: it stays where the second opened. So it does with whatever took the focus while the
 * overlay went away, as a field that was refused. The second takes over what the first was opened
 * from: a refusal that opens over a confirmation is left for the button that asked it.
 *
 * Where the opener went away with what the overlay changed (a verb the record no longer offers, a row that was decided)
 * and no overlay stands under this one, the screen says what takes its place ({@link landFocus}). A dialog that opened with
 * its screen, as a form another screen leads to, was opened from nothing on it, and the heading of the screen takes it.
 *
 * An overlay opened from an entry of a menu is given back to the button of that menu, which is known
 * as it opens: the entry goes away with the menu. The menu hands the focus to its button by itself a
 * moment later, but the trap of the overlay takes it back before the button is told of it.
 *
 * It also keeps an overlay at its top as it opens. Radix puts the focus on the first control without
 * scrolling, but a group of choices hands it on to the choice that is set, and that scrolls: with
 * the group below the fold the overlay would open past everything it says ahead of the choice. It
 * stands at its top then, and the overlay itself holds the focus.
 *
 * An overlay that works beside its page (`modal={false}` on its root) draws no backdrop, which is how
 * it is told here: the keyboard may leave it, and closing it takes the focus from nothing the reader
 * has moved on to.
 *
 * @returns the refs for the overlay's backdrop and content, and the handlers of its opening and closing
 */
export function useOverlayFocus(): {
  readonly backdropRef: (backdrop: HTMLElement | null) => void;
  readonly contentRef: (content: HTMLElement | null) => void;
  readonly rememberOpener: () => void;
  readonly openAtTop: (event: Event) => void;
  readonly returnFocus: (event: Event) => void;
} {
  const [backdrop, setBackdrop] = useState<HTMLElement | null>(null);
  const [content, contentRef] = useState<HTMLElement | null>(null);
  // The backdrop of a drawer fades out ahead of the drawer, which is a modal overlay to its end: it is known until the content is gone.
  const backdropRef = useCallback((node: HTMLElement | null) => {
    if (node) setBackdrop(node);
  }, []);
  const opener = useRef<Opener | null>(null);
  const modal = useRef(false);

  useEffect(() => {
    if (!content) return;
    modal.current = backdrop !== null;
    if (!backdrop) return;
    let place: FocusPlace | null = null;
    const entry: OpenOverlay = {
      content,
      resume: () => {
        if (place && takesFocus(place.element)) place.element.focus();
        else content.focus({ preventScroll: true });
      },
      inherit: (from) => {
        if (openerGone(opener.current)) opener.current = from;
      },
    };
    openOverlays.push(entry);
    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target === content) return;
      if (content.contains(target)) place = placeOf(target, content);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (openOverlays[openOverlays.length - 1] !== entry || content.getAttribute("data-state") === "closed") return;
      const held = document.activeElement;
      const lost = place !== null && !takesFocus(place.element);
      if (held !== null && held !== document.body && !(held === content && lost)) return;
      event.preventDefault();
      // The trap of the overlay would take the same press for one made at the place moved to.
      event.stopPropagation();
      if (place && !lost) place.element.focus();
      else (nextStop(content, place, event.shiftKey) ?? content).focus();
    };
    if (document.activeElement instanceof HTMLElement && document.activeElement !== content && content.contains(document.activeElement)) {
      place = placeOf(document.activeElement, content);
    }
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      openOverlays.splice(openOverlays.indexOf(entry), 1);
      // The next opening may draw no backdrop. One that is drawn already is its own.
      if (!content.isConnected) setBackdrop((now) => (now === backdrop ? null : now));
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [backdrop, content]);

  const rememberOpener = useCallback(() => {
    const held = document.activeElement;
    const control = held instanceof HTMLElement && held !== document.body ? openerFor(held) : undefined;
    opener.current = control ? { control, place: screenPlaceOf(control) } : null;
  }, []);

  const openAtTop = useCallback((event: Event) => {
    const panel = event.currentTarget;
    // A caller that puts the focus itself has chosen where the overlay opens.
    if (event.defaultPrevented || !(panel instanceof HTMLElement)) return;
    // The first control takes the focus after this event, in the same task.
    queueMicrotask(() => {
      const moved: Element[] = [];
      for (let node = document.activeElement; node && panel.contains(node); node = node.parentElement) {
        if (node.scrollTop > 0) moved.push(node);
      }
      if (moved.length === 0) return;
      for (const node of moved) node.scrollTop = 0;
      panel.focus({ preventScroll: true });
    });
  }, []);

  const returnFocus = useCallback((event: Event) => {
    const from = opener.current;
    opener.current = null;
    const held = document.activeElement;
    if (event.defaultPrevented) return;
    // This one may still be among them: React puts its parts away in a task of its own, before or after this one.
    const under = openOverlays.filter((one) => one.content !== event.currentTarget && one.content.isConnected).at(-1);
    // Another overlay opened as this one closed and holds the focus, or something on the page took it.
    if (held !== null && held !== document.body && (!modal.current || !under || under.content.contains(held))) {
      if (modal.current) event.preventDefault();
      // What stands in the overlay under this one goes away with it, and is nothing it could go back to.
      if (modal.current && from && takesFocusBack(from) && !under?.content.contains(from.control)) under?.inherit(from);
      return;
    }
    if (from && takesFocusBack(from)) {
      event.preventDefault();
      // A question whether to leave a form closes with the form, which hands the focus on itself once it is gone.
      if (!isLeavingWith(from.control)) from.control.focus();
      return;
    }
    if (under) {
      event.preventDefault();
      under.resume();
      return;
    }
    // An overlay that opened with its screen was opened from nothing on it.
    if (!from) {
      if (modal.current && landOnHeading()) event.preventDefault();
      return;
    }
    // A button that is off while its work is saved is still what the overlay was opened from.
    // What was opened from an overlay that is gone by now, as the question from its form, leads to the screen under both.
    if ((from.control.isConnected && holdFocus(from.control)) || landFocus(from.place) || (modal.current && !from.place && landOnHeading())) event.preventDefault();
  }, []);

  return { backdropRef, contentRef, rememberOpener, openAtTop, returnFocus };
}
