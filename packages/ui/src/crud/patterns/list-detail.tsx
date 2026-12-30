import {
  type ReactNode,
  forwardRef,
  useCallback,
  useLayoutEffect,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import * as DialogPrimitive from "@radix-ui/react-dialog";

import { useTranslation } from "@simplix-react/i18n/react";

import { DialogContent } from "../../base/overlay/dialog";
import { SheetContent } from "../../base/overlay/sheet";
import { useUIDefaults } from "../../provider/ui-defaults-context";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import { REVEALED_ROW } from "../tree/use-revealed-row";
import { ListDetailContext, type ListDetailContextValue, type ListDetailVariant } from "./list-detail-context";
import { useRecordOnPhone } from "./use-record-on-phone";
import { type DetailResizeControl, DetailResizeHandle, clampWidth, useViewportWidth } from "./detail-resize";
import {
  crudListDetailDrawerStyle,
  crudListDetailDetailStyle,
  crudListDetailDrawerBodyStyle,
  crudListDetailListStyle,
  crudListDetailRootStyle,
} from "./list-detail.style";

// ── Context ──

export type { ListDetailContextValue, ListDetailVariant } from "./list-detail-context";

function useListDetail() {
  return useContext(ListDetailContext);
}

// ── Width mapping (3-column: list | divider | detail) ──

/**
 * Divider track width in px: the whole gap between the list and the detail card, a 2px rule with
 * 7px of padding on each side. It equals the gap a page leaves between its stacked cards.
 */
const DIVIDER_TRACK = 16;

// ── Root ──
//
// variant="panel" (desktop, detail open)
//
// ┌─────────────────────────────────────────────────────┐
// │ <section>  grid: 1fr │ 17px │ {detailWidth}px       │
// │ ┌───────────────┐ ┌┐ ┌────────────────────────────┐ │
// │ │ List (order-1)│ ││ │ Detail (order-3)           │ │
// │ │  [data-panel= │ ││ │  [data-panel="detail"]     │ │
// │ │   "list"]     │ ││ │                            │ │
// │ │               │ ││ │                            │ │
// │ │  toolbar      │ ││ │  CrudDetail / CrudForm     │ │
// │ │  table/cards  │ ││ │                            │ │
// │ │  pagination   │ ││ │                            │ │
// │ │               │ ││ │                            │ │
// │ └───────────────┘ └┘ └────────────────────────────┘ │
// │                   ↑                                 │
// │   Divider (order-2) / drag → resize                 │
// └─────────────────────────────────────────────────────┘
//
// variant="panel" (desktop, detail closed)
//
// ┌─────────────────────────────────────────────────────┐
// │ <section>  (no grid)                                │
// │ ┌─────────────────────────────────────────────────┐ │
// │ │ List  (full width)                              │ │
// │ └─────────────────────────────────────────────────┘ │
// │             Divider (opacity-0, pointer-events-none)│
// │             Detail  (opacity-0, pointer-events-none)│
// └─────────────────────────────────────────────────────┘
//
// variant="panel" (mobile) → flex col, detail hides list
//
// variant="dialog"
//
// ┌─────────────────────────┐    ┌─────────────────────┐
// │ <section>  (h-full)     │    │ Dialog overlay      │
// │ ┌─────────────────────┐ │    │ ┌─────────────────┐ │
// │ │ List  (full width)  │ │    │ │ Dialog content  │ │
// │ │                     │ │    │ │   max-w-2xl     │ │
// │ │                     │ │ →  │ │             [X] │ │
// │ │                     │ │    │ │  {children}     │ │
// │ └─────────────────────┘ │    │ └─────────────────┘ │
// └─────────────────────────┘    └─────────────────────┘

/** Common props shared by all width variants. */
export interface ListDetailBaseProps {
  /** Layout variant. `"panel"` renders side-by-side, `"dialog"` renders detail in a modal. */
  variant?: ListDetailVariant;
  /** Controlled active panel. When provided, overrides internal state. */
  activePanel?: "list" | "detail";
  /** Called when the dialog is dismissed (only applies to `"dialog"` variant). */
  onClose?: () => void;
  /** Fixed dialog height (e.g. `"60vh"`, `"500px"`). When set, the dialog uses a fixed height with internal scrolling. When omitted, the height fits the content up to the window less a margin (`100dvh - 2rem`), the ceiling of the shared dialog frame. Only applies to `"dialog"` variant. */
  dialogHeight?: string;
  /**
   * The narrowest width (px) the reader can drag the detail to, in every variant. Defaults to 280.
   * A detail opened at a width below it is drawn at it, unless the window has no room for that
   * beside the list's minimum.
   */
  minDetailWidth?: number;
  /**
   * The widest width (px) the reader can drag the detail to, in every variant. Without one the
   * room the variant leaves is the limit: the window less a margin for a drawer and a dialog, the
   * section less the list's minimum for a panel.
   */
  maxDetailWidth?: number;
  /** The narrowest width (px) the list keeps beside a panel. Defaults to 280. */
  minListWidth?: number;
  /**
   * Called with the width the reader chose once a drag ends, and after each key press on the
   * handle, so a product can remember it. The width is the detail's, in every variant.
   */
  onDetailWidthChange?: (width: number) => void;
  /**
   * Called when the reader double-presses the handle. The detail returns to `detailWidth`, so a
   * product that remembers a chosen width forgets it here.
   */
  onDetailWidthReset?: () => void;
  className?: string;
  children: ReactNode;
}

/** Props for the {@link ListDetail} compound component. Use either `detailWidth` or `listWidth`, not both. */
export type ListDetailProps = ListDetailBaseProps & (
  | { /** Fixed detail panel width in px. The list panel fills remaining space. */ detailWidth?: number; listWidth?: never }
  | { detailWidth?: never; /** Fixed list panel width in px. The detail panel fills remaining space. */ listWidth?: number }
);

/**
 * Standard width (px) of the detail panel in a list-detail screen.
 *
 * A detail body is a two-column field grid over a two-tier action footer, and at a narrower
 * width the pairs collapse into one column while long values wrap mid-token. The list panel
 * takes the remaining width, which is enough for the few columns a list shows before a row is
 * opened. Exported so an application states the same width wherever it needs the number
 * outside this component rather than repeating a literal.
 */
/**
 * How much room the detail gets when the framework is the one deciding, in px.
 *
 * <p><b>One number, because three were three different screens.</b> The panel column, the drawer
 * and the dialog were 600, 576 and 672, so an installation switching between them changed how much
 * content fits — a footer that cleared in one clipped in another, and an audit reading the narrow
 * one reported a screen defect that was really a setting.
 *
 * <p><b>768 because the widest of the three was 672 and still too narrow.</b> The organization
 * detail's action row — four buttons, in English, at a 1280 viewport — pushed its last button
 * 141px past the edge. At 768 that row ends 24px inside it.
 *
 * <p><b>A screen that pins `listWidth` does not use this in panel mode</b>: the list takes the width
 * it asked for and the detail column takes whatever remains.
 *
 * <p><b>The theme names the width first.</b> `--detail-panel-width` (theme/base.css, the same in
 * every design) puts the record panel at 440px beside a wide list; this number is the fallback for
 * an application whose stylesheet leaves the property unset.
 */
export const DETAIL_PANEL_WIDTH = 768;

// The two presentations that float over the list carry it as an inline `maxWidth` rather than a
// Tailwind cap. A class assembled from the constant (`sm:${DETAIL_MAX_WIDTH}`) is invisible to
// Tailwind, which reads source text and never sees the composed string — the class is simply never
// generated and the sheet silently falls back to the sheet default, narrower than any of the three
// were before. The inline style also keeps one number rather than a px constant and a Tailwind
// class that have to be edited in step.

/** Minimum width (px) for both list and detail panels during drag. */
const MIN_PANEL_WIDTH = 280;

/**
 * What a drawer leaves of the window beside it, in px, so a strip of the list stays in sight to
 * press on and close the drawer with.
 */
const DRAWER_GUTTER = 64;

/** What a dialog leaves of the window on both sides together; the frame's own `calc(100% - 2rem)`. */
const DIALOG_GUTTER = 32;

/**
 * The custom property through which the theme names the detail column's width, in px, for a
 * screen that names none. theme/base.css sets it for every design; a design or an application may
 * override it.
 */
const DESIGN_DETAIL_WIDTH_PROPERTY = "--detail-panel-width";

/**
 * The detail width the design in force names, read from the document and read again when the
 * design changes or the window does, since a design may name a width per window. `undefined`
 * when the design names none.
 */
function readDesignDetailWidth(): number | undefined {
  if (typeof document === "undefined") return undefined;
  const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(DESIGN_DETAIL_WIDTH_PROPERTY));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function useDesignDetailWidth(): number | undefined {
  // Read before the first paint: a detail that opens with the page would otherwise be drawn at the
  // fallback width and then animate to the design's, which reads as the panel shrinking by itself.
  const [width, setWidth] = useState<number | undefined>(readDesignDetailWidth);
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setWidth(readDesignDetailWidth());
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["data-design", "class", "style"] });
    // A detail opened in a wide window kept that window's width once it was narrowed, and the list
    // beside it stood at its least width until another screen was opened.
    window.addEventListener("resize", read);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", read);
    };
  }, []);
  return width;
}

export function ListDetailRoot({
  variant: variantProp,
  activePanel: activePanelProp,
  detailWidth: detailWidthProp,
  listWidth,
  minDetailWidth,
  maxDetailWidth,
  minListWidth,
  onDetailWidthChange,
  onDetailWidthReset,
  onClose,
  dialogHeight,
  className,
  children,
}: ListDetailProps) {
  // The installation's answer when the screen does not give one. A screen that names a variant
  // wins — that is the escape hatch for the one surface whose shape is genuinely its own — but a
  // screen naming `"panel"` because the scaffold wrote it there takes the choice away from every
  // installation without meaning to.
  const uiDefaults = useUIDefaults();
  // On a phone the detail is the page, whatever was asked for: a drawer covers the whole width
  // anyway and a dialog leaves a margin nothing can use, and both hide the way back behind a
  // backdrop. The panel variant's narrow layout already opens the detail in place of the list. An
  // open form stays where it was opened, since another variant is another tree.
  const [openForm, setOpenForm] = useState<string | undefined>(undefined);
  const { narrow, asPage } = useRecordOnPhone(openForm);
  const variant = asPage ? "panel" : (variantProp ?? uiDefaults.detailPresentation);
  const designDetailWidth = useDesignDetailWidth();
  const detailWidth = detailWidthProp ?? designDetailWidth ?? DETAIL_PANEL_WIDTH;

  const [activePanelState, setActivePanel] = useState<"list" | "detail">("list");
  const activePanel = activePanelProp ?? activePanelState;
  // The width the reader dragged the detail to, kept for the presentation it was dragged in: a
  // width chosen for a panel says nothing about how wide a drawer should be.
  const [chosenWidths, setChosenWidths] = useState<Partial<Record<ListDetailVariant, number>>>({});
  const chosenWidth = chosenWidths[variant] ?? null;
  const [dragListWidth, setDragListWidth] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  // The panel's section, kept as state so the observer below follows it: a list-detail that opened
  // as a drawer has no such section until the reader switches to the panel, and an effect that
  // looked once at mount would never see it.
  const [sectionEl, setSectionEl] = useState<HTMLElement | null>(null);
  // The section's width, so a detail column wider than the room beside a usable list gives way
  // instead of squeezing the list under its minimum. The tracks transition, so the panel narrows
  // smoothly as the window does.
  const [sectionWidth, setSectionWidth] = useState<number | null>(null);
  useEffect(() => {
    if (!sectionEl || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSectionWidth(entry.contentRect.width);
    });
    observer.observe(sectionEl);
    return () => observer.disconnect();
  }, [sectionEl]);
  const viewportWidth = useViewportWidth();

  // The widest the detail can be drawn: what the product allows, and no more than the variant has
  // room for. A panel leaves the list its minimum; a drawer and a dialog leave a margin of the
  // window, and a drawer a form keeps on a phone's window takes all of it. The room wins over the product's narrowest, so a narrow window keeps the list usable
  // and draws the detail narrower than the product would like; only the framework's own floor
  // stops it, and a bound that contradicts itself draws at the widest.
  const minList = minListWidth ?? MIN_PANEL_WIDTH;
  const room =
    variant === "drawer"
      ? viewportWidth - (narrow ? 0 : DRAWER_GUTTER)
      : variant === "dialog"
        ? viewportWidth - DIALOG_GUTTER
        : sectionWidth != null
          ? sectionWidth - DIVIDER_TRACK - minList
          : Number.POSITIVE_INFINITY;
  const maxDetail = Math.max(MIN_PANEL_WIDTH, Math.min(maxDetailWidth ?? Number.POSITIVE_INFINITY, room));
  const minDetail = Math.min(minDetailWidth ?? MIN_PANEL_WIDTH, maxDetail);
  const effectiveDetailWidth = clampWidth(chosenWidth ?? detailWidth, minDetail, maxDetail);

  const resizeDetail = useCallback(
    (target: number) => {
      const width = clampWidth(target, minDetail, maxDetail);
      setChosenWidths((current) => (current[variant] === width ? current : { ...current, [variant]: width }));
      // A list pinned to a width leaves the detail whatever remains, so the detail's width is
      // moved by moving the list's.
      if (listWidth != null && sectionWidth != null) setDragListWidth(sectionWidth - DIVIDER_TRACK - width);
    },
    [listWidth, maxDetail, minDetail, sectionWidth, variant],
  );
  const handleResizeStart = useCallback(() => setIsDragging(true), []);
  const handleResizeEnd = useCallback(() => setIsDragging(false), []);
  // Back to the width the screen or the design names.
  const handleResizeReset = useCallback(() => {
    setChosenWidths((current) => {
      const { [variant]: _dropped, ...rest } = current;
      return rest;
    });
    setDragListWidth(null);
    onDetailWidthReset?.();
  }, [onDetailWidthReset, variant]);

  // A chosen width is reported once the drag that chose it has ended, so a product that remembers
  // it writes once per drag rather than once per pointer move; a key press is not a drag, so it
  // reports at once.
  const onDetailWidthChangeRef = useRef(onDetailWidthChange);
  onDetailWidthChangeRef.current = onDetailWidthChange;
  useEffect(() => {
    if (chosenWidth != null && !isDragging) onDetailWidthChangeRef.current?.(chosenWidth);
  }, [chosenWidth, isDragging]);

  const effectiveListWidth = dragListWidth ?? listWidth;
  const resize: DetailResizeControl = {
    width: effectiveListWidth != null && sectionWidth != null ? sectionWidth - DIVIDER_TRACK - effectiveListWidth : effectiveDetailWidth,
    min: minDetail,
    max: maxDetail,
    onResize: resizeDetail,
    onResizeStart: handleResizeStart,
    onResizeEnd: handleResizeEnd,
    onReset: handleResizeReset,
  };
  const contextValue: ListDetailContextValue = { variant, activePanel, setActivePanel, dialogHeight, detailWidth: effectiveDetailWidth, resize, setOpenForm };

  const isDetailOpen = activePanel === "detail";
  // The columns animate only while the detail opens or closes. Any other change of width (the
  // design naming its own, the stylesheet arriving after the first paint, a new viewport) is
  // applied at once: run through the transition it reads as the panel resizing by itself.
  // Set during render, so the transition is on in the same paint as the columns it animates.
  // Declared before the dialog and drawer branch, so every variant runs the same hooks.
  const [toggling, setToggling] = useState(false);
  const [seenOpen, setSeenOpen] = useState(isDetailOpen);
  if (seenOpen !== isDetailOpen) {
    setSeenOpen(isDetailOpen);
    setToggling(true);
  }
  useEffect(() => {
    if (!toggling) return;
    const timer = window.setTimeout(() => setToggling(false), 400);
    return () => window.clearTimeout(timer);
  }, [toggling, isDetailOpen]);

  // Both overlay shapes hang off the same root, modal, with Radix's own behaviour: the backdrop is
  // drawn, it takes the clicks, and pressing it closes the detail.
  //
  // **The drawer was briefly non-modal so that pressing the next row swapped the record without
  // closing anything.** That was given up deliberately rather than lost: asked to choose, the
  // product wanted the backdrop to block and to close, which is what every other sheet in the
  // console does.
  //
  // **The interaction that buys is 「close, then choose」 — not 「press the row twice」.** Those are
  // different things and the difference is worth the sentence: the drawer covers the right of the
  // list, so a press on a row's middle lands on the drawer and does nothing at all. What the
  // reader actually does is press the part of the list still showing, which the backdrop takes as
  // 「close」, and then pick the row. Written down as 「two presses」 the next reader takes it for a
  // click that fails to register and goes looking for the bug.
  //
  // Anyone reversing this should know they are re-opening a decision, not fixing an oversight —
  // three separate things had to be switched off to get the single press (`modal`, the overlay,
  // and the dismissable layer's outside-press), and none of them was the whole answer alone.
  if (variant === "dialog" || variant === "drawer") {
    return (
      <ListDetailContext.Provider value={contextValue}>
        <DialogPrimitive.Root
          open={activePanel === "detail"}
          onOpenChange={(open) => {
            setActivePanel(open ? "detail" : "list");
            if (!open) onClose?.();
          }}
        >
          {/* The detail floats over the list here, so the list is full width in both states and
              the page owns the scroll throughout — this variant has no counterpart to the panel's
              capped state. */}
          <section className={cn("flex-1", className)}>
            {children}
          </section>
        </DialogPrimitive.Root>
      </ListDetailContext.Provider>
    );
  }

  const listCol = effectiveListWidth != null ? `${effectiveListWidth}px` : "1fr";
  const detailCol = effectiveListWidth != null ? "1fr" : `${effectiveDetailWidth}px`;
  // **Which box scrolls depends on whether the detail is open, and the two states are opposite.**
  //
  // Detail closed, the screen is a list: it is drawn whole and the page scrolls it. The section
  // takes its height from its content, the scrolling ancestor overflows, and the single scrollbar
  // is the page's own — so whatever a screen puts above the list (tiles, a tab strip, a period
  // bar) travels with it.
  //
  // Detail open, the screen is a record: the page must not scroll, or the detail beside the list
  // slides away with it. The section caps itself to the viewport again and each column scrolls
  // inside its own track.
  //
  // **The tempting simplification is one layout in both states** — cap always, and the list ends
  // the same distance from the bottom whether or not a detail is open. What that costs is a list
  // scrolling inside itself while the rest of the page stands still: a reader working down a
  // 1769px list through a 690px window has the screen frozen around a moving strip, and because
  // every list in a console inherits it at once it reads as how the product is rather than as a
  // mistake.
  //
  // The zero-width tracks stay in both states — they keep the close animating like the open, and
  // keep the list one grid item rather than a block that reflows on every toggle.
  const gridCols = isDetailOpen
    ? `${listCol} ${DIVIDER_TRACK}px ${detailCol}`
    : "1fr 0px 0px";

  // Structure of the section, by state.
  //
  // - Capped only while a detail stands beside it. The minimum height belongs to that state alone -
  //   it is the permission for a flex item to shrink below its own content, which is the whole
  //   mechanism being switched off when the list is on its own. It is 18rem and not 0: in a window as
  //   low as a phone's on its side, the header of the page would leave a form no room between its
  //   head and its footer, so the page scrolls there instead.
  // - `grid-rows-1` is `minmax(0, 1fr)`, which sizes to the track rather than to the row's content
  //   and collapses in a section with no height of its own.
  // - A drag that crosses the list and the panel selects every word it passes over, and the
  //   selection is left standing when the pointer comes up. `preventDefault` on the handle stops
  //   the selection from starting; `select-none` stops one that was already in progress from
  //   extending, and covers the case where the press landed on a word rather than on the handle
  //   itself.
  const sectionClassName = cn(
    "flex-1",
    isDetailOpen && "h-full min-h-[18rem] overflow-hidden",
    "md:grid",
    isDetailOpen ? "md:grid-rows-1" : "md:grid-rows-[auto]",
    isDragging && "select-none",
    "max-md:flex max-md:flex-col",
    className,
  );

  return (
    <ListDetailContext.Provider value={contextValue}>
      <section
        ref={setSectionEl}
        className={sectionClassName}
        style={gridCols ? { gridTemplateColumns: gridCols } : undefined}
        {...slotAttributes(crudListDetailRootStyle, { dragging: isDragging || !toggling })}
      >
        {children}
        <DetailResizeHandle control={resize} grows="left" collapsed={!isDetailOpen} className="md:order-2 self-stretch" />
      </section>
    </ListDetailContext.Provider>
  );
}

ListDetailRoot.displayName = "ListDetail";

// ── Divider (grid item, drag handle) ──
//
// Detail open (desktop):          Detail closed:
// ┌──┐                            (hidden)
// │||│ ← 2px rule + 7px padding
// │||│   each side (16px total)
// │||│   cursor: col-resize
// └──┘
//
// The handle itself is `DetailResizeHandle`, shared with the drawer and the dialog; the panel
// places it as the grid's middle track, which is the whole gap between the list and the detail
// card, so its rule and grip stand in the middle of that gap. The list keeps no padding of its
// own toward the handle: its scrollbar is drawn inside its own edge, as the detail's is.

// ── List panel ──
//
// Panel mode:                    Dialog mode:
// ┌───────────────────┐           ┌──────────────────────────┐
// │ <article> order-1 │           │ <article>  (full width)  │
// │ min-w-0, scrolls  │           │  no scroll of its own    │
// │                   │           │                          │
// │ {children}        │           │ {children}               │
// └───────────────────┘           └──────────────────────────┘
// detail open → pr-4             mobile + detail → hidden

export interface PanelProps {
  children: ReactNode;
  className?: string;
}

/** A row the list marks active: a table or tree row, or a card. */
const ACTIVE_ROW = '[data-part-active="true"], [data-slot="crud-card"][data-active="true"]';

/**
 * For how many milliseconds the reader's row is kept in sight after the detail opened or closed: over
 * the 320ms the columns take to reach their width, and what the list draws anew at that width. It is
 * a time and no number of frames, which a fast screen would be through before the columns are.
 */
const KEPT_FOR = 1000;

/** What a reader does that says where the list is to stand: the row is not brought back any more. */
const READER_ACTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

const ListPanel = forwardRef<HTMLElement, PanelProps>(({ children, className }, ref) => {
  const { variant, activePanel } = useListDetail();
  const own = useRef<HTMLElement | null>(null);
  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      own.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  // Opening the detail makes the list a column that scrolls inside itself, and closing it hands
  // the scroll back to the page; either change drops the place the reader was at. The row the
  // detail belongs to is brought back into sight, the least distance that shows it.
  // A closing detail stops marking its row active before the list is laid out again, so the row
  // last marked while the detail was open is the one brought back on closing. A row is marked
  // active as a table or tree row (`data-part-active`) or as a card (`data-active`), and the list
  // can switch between the two as its column narrows or widens; the row is found again by its
  // test id, which a row and its card share.
  // A tree names the row its reader is at by itself (`revealedId`). It goes ahead of the row last marked once the detail
  // closes: a form that closes to the tree saved another node than the one that was open before it.
  const columnScrolls = variant === "panel" && activePanel === "detail";
  const lastActive = useRef<{ readonly element: HTMLElement; readonly id: string | null } | null>(null);
  const activeRow = () => own.current?.querySelector<HTMLElement>(ACTIVE_ROW) ?? null;
  useLayoutEffect(() => {
    const active = activeRow();
    if (active) lastActive.current = { element: active, id: active.getAttribute("data-testid") };
  });
  const firstLayout = useRef(true);
  useLayoutEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false;
      return;
    }
    const remembered = lastActive.current;
    const find = (): HTMLElement | null => {
      const active = activeRow();
      if (active) return active;
      const revealed = columnScrolls ? null : own.current?.querySelector<HTMLElement>(REVEALED_ROW);
      if (revealed) return revealed;
      if (remembered?.element.isConnected) return remembered.element;
      if (!remembered?.id) return null;
      const id = remembered.id;
      return [...(own.current?.querySelectorAll<HTMLElement>("[data-testid]") ?? [])].find((one) => one.getAttribute("data-testid") === id) ?? null;
    };
    // The list reaches its new width over a moment, and its rows change on the way: columns come and
    // go, a cell takes another line, rows turn into cards. What stands above the list may open out as
    // well. Brought back once, the row was pushed past the foot of the page again, so it is kept in
    // sight until that is over, or until the reader moves the list.
    let frame = 0;
    let until: number | undefined;
    const stop = () => {
      cancelAnimationFrame(frame);
      for (const act of READER_ACTS) window.removeEventListener(act, stop, true);
    };
    const keep = (now: number) => {
      find()?.scrollIntoView({ block: "nearest" });
      until ??= now + KEPT_FOR;
      if (now < until) frame = requestAnimationFrame(keep);
      else stop();
    };
    for (const act of READER_ACTS) window.addEventListener(act, stop, { capture: true, passive: true });
    find()?.scrollIntoView({ block: "nearest" });
    frame = requestAnimationFrame(keep);
    return stop;
  }, [columnScrolls]);

  return (
    <article
      ref={setRefs}
      data-panel="list"
      className={cn(
        "flex flex-col min-w-0",
        // The list scrolls inside itself only while it is a column beside an open detail. On its
        // own it is drawn whole and the page scrolls it, so `min-h-0` is scoped to the same
        // condition as the overflow it enables.
        variant === "panel" && activePanel === "detail" && "min-h-0 overflow-auto",
        variant === "panel" && "md:order-1",
        // Panel mode mobile: hide when detail is active
        variant === "panel" && activePanel !== "list" && "max-md:hidden",
        className,
      )}
      {...slotAttributes(crudListDetailListStyle, {})}
    >
      {children}
      {/* Room under the last row, for the state where the page is what scrolls.
          **As padding it would not survive.** The expanded list is a flex item overflowing a
          chain of `min-h-0` ancestors, and neither a scroll container's own bottom padding nor an
          overflowing item's is counted in what there is to scroll \u2014 the last row ends flush
          against the window and reads as cut off. An element is counted.
          It takes no press: standing over the last row of a list that reaches the fold, it would
          swallow the control there, and an element that is drawn, reads correctly and cannot be
          clicked is the one defect a capture cannot show. */}
      {variant === "panel" && activePanel === "detail" ? null : (
        <div aria-hidden className="h-10 shrink-0 pointer-events-none" />
      )}
    </article>
  );
});

ListPanel.displayName = "ListDetail.List";

// ── Detail panel ──
//
// Panel mode (detail open):          Dialog mode:
// ┌────────────────────────┐         ┌──── Dialog.Portal ─────────┐
// │ <article> order-3      │         │ ┌── Overlay (bg-black/80)─┐│
// │ pl-4, opacity-100      │         │ │ ┌── Content ──────────┐ ││
// │                        │         │ │ │ max-w-2xl, centered │ ││
// │ {children}             │         │ │ │                 [X] │ ││
// │                        │         │ │ │ {children}          │ ││
// └────────────────────────┘         │ │ └─────────────────────┘ ││
// detail closed → opacity-0          │ └─────────────────────────┘│
//   pointer-events-none              └────────────────────────────┘

/**
 * The heading the detail draws in its overlay (the one in its head, else its first), read from what is on the screen, for the name the
 * overlay is announced by: a panel that adds a record is named 「Add ...」 as its heading reads, where
 * one fixed word would name every panel alike. It follows the heading as the panel changes.
 */
function usePanelHeading(): { bodyRef: (node: HTMLDivElement | null) => void; heading: string } {
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  const [heading, setHeading] = useState("");
  useEffect(() => {
    if (!body) return;
    // The head of a record or a form holds its name, at whatever level it is drawn; a body with no
    // such head is named by its first heading.
    const HEADINGS = "h1, h2, h3, h4, h5, h6, [role='heading']";
    const read = () => setHeading((body.querySelector(`[data-crud-slot="header"] :is(${HEADINGS})`) ?? body.querySelector(HEADINGS))?.textContent?.trim() ?? "");
    read();
    const observer = new MutationObserver(read);
    observer.observe(body, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [body]);
  return { bodyRef: setBody, heading };
}

const DetailPanel = forwardRef<HTMLElement, PanelProps>(({ children, className }, ref) => {
  const { variant, activePanel, dialogHeight, detailWidth = DETAIL_PANEL_WIDTH, resize } = useListDetail();
  const { t } = useTranslation("simplix/ui");
  const { bodyRef, heading } = usePanelHeading();

  if (variant === "drawer") {
    // **The drawer sits over the list and what is under it is covered — including, on a wide
    // monitor, a row's action column.** That is what a drawer is, and it is what this product
    // chose: the list is not narrowed to make room, so its right-hand columns are unreachable
    // while the detail is open, and moving to another record is 「close, then choose」 rather than
    // a press that swaps it. A covered action column is the shape working as chosen, not a defect
    // to route around.
    //
    // Narrowing the list instead is the `panel` variant, which is the same detail in a column
    // beside it. Making the drawer narrow the list would not be a third option — it would make the
    // two presentations the same thing with an animation between them, which is the reason there
    // are two of them at all. Anyone reading a covered action column as a defect should read this
    // first: it is the shape, chosen with that cost known.
    return (
      <SheetContent
        ref={ref as React.Ref<HTMLDivElement>}
        side="right"
        aria-describedby={undefined}
        // `Sheet`'s own close button is dropped: the detail this holds brings its own — the same
        // one the panel variant shows — and two of them in one corner is a screen telling the
        // reader there are two ways out of the same thing.
        showCloseButton={false}
        className={className}
        {...partAttributes(crudListDetailDrawerStyle, {})}
        // The sheet's own `sm:max-w-sm` is sized for a settings pane and made the drawer the
        // narrowest of the three presentations - the one the reader was most likely looking at
        // fitted the least. The inline `maxWidth` below replaces it; an inline style outranks any
        // class, so nothing has to be unset here.
        // The sheet's `w-3/4` is a phone's answer, and a phone reaches a drawer only with a form that
        // was open as the window narrowed, which takes the window's width, so the width is the detail's own, set inline: the same width the panel
        // gives the detail, which a reader can drag.
        style={{ width: detailWidth, maxWidth: detailWidth }}
      >
        <DialogPrimitive.Title className="sr-only">{heading || t("common.detail")}</DialogPrimitive.Title>
        {/* The same slot padding the dialog variant pushes down, for the same reason: the header
            and footer rules have to span the full width rather than stopping inside a gutter. */}
        <div ref={bodyRef} className="contents" {...slotAttributes(crudListDetailDrawerBodyStyle, {})}>
          {children}
        </div>
        {/* Last in the DOM, so the first control of the detail takes the focus the drawer moves
            into itself as it opens, rather than this handle. It stands on the sheet's left edge,
            centred on the boundary, and runs the sheet's full height, which is the window's. Like
            the panel's divider it draws nothing at rest: its rule and its grip appear with the
            pointer on the boundary, on press and on keyboard focus. */}
        {resize ? <DetailResizeHandle control={resize} grows="left" className="absolute inset-y-0 left-0 z-[3] w-[3px] -translate-x-1/2" /> : null}
      </SheetContent>
    );
  }

  if (variant === "dialog") {
    // The shared dialog frame: scrim, landing motion, height ceiling and the bottom sheet below
    // `sm`. The detail draws its own header, scrolling body and footer, so the frame is a bare
    // column (`frame="column"`, `flush`) and the detail's own close replaces the corner one.
    return (
      <DialogContent
        ref={ref as React.Ref<HTMLDivElement>}
        aria-describedby={undefined}
        frame="column"
        flush
        showCloseButton={false}
        className={cn("sm:max-w-[var(--detail-open-width)]", className)}
        style={{ "--detail-open-width": `${detailWidth}px`, ...(dialogHeight ? { height: dialogHeight } : {}) } as React.CSSProperties}
      >
        <DialogPrimitive.Title className="sr-only">{heading || t("common.detail")}</DialogPrimitive.Title>
        {/* The clip that rounds the detail's corners sits on this wrapper. */}
        <div ref={bodyRef} className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[inherit]">
          {children}
        </div>
        {/* Last in the DOM for the reason the drawer's is, and outside the clip, so each handle stands
            on its side edge, centred on the boundary as the drawer's is; it stops short of the
            rounded corners at both ends. A centred dialog grows on both sides, so each edge under
            the pointer keeps up with it at two px of width for each px dragged; the right edge is
            the keyboard's. */}
        {resize ? (
          <>
            <DetailResizeHandle control={resize} grows="left" ratio={2} pointerOnly className="absolute inset-y-[var(--radius-overlay,0.75rem)] left-0 z-[3] w-[3px] -translate-x-1/2" />
            <DetailResizeHandle control={resize} grows="right" ratio={2} className="absolute inset-y-[var(--radius-overlay,0.75rem)] right-0 z-[3] w-[3px] translate-x-1/2" />
          </>
        ) : null}
      </DialogContent>
    );
  }

  return (
    <article
      ref={ref}
      className={cn(
        "min-h-0 min-w-0 md:order-3 flex flex-col",
        activePanel === "detail"
          ? "overflow-hidden"
          : "max-md:hidden overflow-hidden md:pointer-events-none",
        className,
      )}
      {...slotAttributes(crudListDetailDetailStyle, { open: activePanel === "detail" })}
    >
      {children}
    </article>
  );
});

DetailPanel.displayName = "ListDetail.Detail";

// ── Compound export ──

import { ListDetailViewSwitch } from "./list-detail-view-switch";

/**
 * List-detail layout in three shapes:
 * - `"panel"`: side-by-side, with a draggable divider. The framework's default.
 * - `"drawer"`: the list keeps its full width and the detail slides in from the right edge.
 * - `"dialog"`: the list keeps its full width and the detail opens as a centred modal.
 *
 * **`variant` is normally not passed.** Panel and drawer are the same screen said two ways — the
 * same detail, the same content, opened by the same act and closed back to the same list — and
 * which one an installation gets is set once through `UIProvider`'s `detailPresentation`. A screen
 * that hardcodes `variant="panel"` takes that choice away from every installation, usually without
 * meaning to, because the scaffold wrote it there. Pass one only where the shape is genuinely this
 * screen's own, and `"dialog"` is the case that usually is.
 *
 * **A wireframe board draws this as a list with a panel beside it whichever shape is in force.**
 * The board's claim is that the detail opens next to the list, not that it is a panel; a screen
 * rendering a drawer against a board drawn as list-detail is not a divergence.
 *
 * Sub-components: List, Detail, ViewSwitch, useListDetail.
 */
export const ListDetail = Object.assign(ListDetailRoot, {
  List: ListPanel,
  Detail: DetailPanel,
  ViewSwitch: ListDetailViewSwitch,
  useListDetail,
});
