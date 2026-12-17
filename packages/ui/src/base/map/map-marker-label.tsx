import { useEffect, type ReactNode } from "react";

import { cn } from "../../utils/cn";
import { useMap } from "./map";

// ── Placement ──

/** A box in viewport pixels. */
interface LabelRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where a label stands next to its pin, in the order they are tried. */
type MarkerLabelPlacement = "bottom" | "right" | "left" | "top";

const PLACEMENTS: readonly MarkerLabelPlacement[] = ["bottom", "right", "left", "top"];

/** Pixels between a pin and its label. */
const GAP = 2;

function labelRectAt(placement: MarkerLabelPlacement, pin: LabelRect, width: number, height: number): LabelRect {
  const midX = (pin.left + pin.right) / 2;
  const midY = (pin.top + pin.bottom) / 2;
  switch (placement) {
    case "bottom":
      return { left: midX - width / 2, top: pin.bottom + GAP, right: midX + width / 2, bottom: pin.bottom + GAP + height };
    case "top":
      return { left: midX - width / 2, top: pin.top - GAP - height, right: midX + width / 2, bottom: pin.top - GAP };
    case "right":
      return { left: pin.right + GAP, top: midY - height / 2, right: pin.right + GAP + width, bottom: midY + height / 2 };
    case "left":
      return { left: pin.left - GAP - width, top: midY - height / 2, right: pin.left - GAP, bottom: midY + height / 2 };
  }
}

function overlaps(a: LabelRect, b: LabelRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function inside(a: LabelRect, area: LabelRect): boolean {
  return a.left >= area.left && a.right <= area.right && a.top >= area.top && a.bottom <= area.bottom;
}

/** One marker's pin and the size of its label, as {@link placeMarkerLabels} reads them. */
interface MarkerLabelInput {
  pin: LabelRect;
  width: number;
  height: number;
}

/**
 * Chooses where each marker's label stands: below its pin unless that covers another pin, an
 * earlier label or one of the obstacles (the map's controls) or leaves the map, then right, left
 * and above in turn. A label no side can keep clear stays below its pin. Labels are placed in the
 * order given, so an earlier marker keeps the side it prefers.
 */
function placeMarkerLabels(
  markers: readonly MarkerLabelInput[],
  obstacles: readonly LabelRect[],
  area: LabelRect,
): Array<{ placement: MarkerLabelPlacement; rect: LabelRect }> {
  const placed: LabelRect[] = [];
  return markers.map((marker, index) => {
    const blockers = [...markers.filter((_, other) => other !== index).map((other) => other.pin), ...obstacles, ...placed];
    const candidates = PLACEMENTS.map((placement) => ({ placement, rect: labelRectAt(placement, marker.pin, marker.width, marker.height) }));
    const chosen =
      candidates.find(({ rect }) => inside(rect, area) && !blockers.some((blocker) => overlaps(rect, blocker))) ?? candidates[0]!;
    placed.push(chosen.rect);
    return chosen;
  });
}

// ── Layout pass over one map ──

const LABEL_SELECTOR = "[data-map-marker-label]";

function toRect(rect: DOMRect): LabelRect {
  return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
}

/** Reads every marker label of the map, chooses its side and moves it there. */
function layoutMarkerLabels(container: HTMLElement): void {
  const labels = Array.from(container.querySelectorAll<HTMLElement>(`.maplibregl-marker ${LABEL_SELECTOR}`));
  if (labels.length === 0) return;
  // Every marker's pin blocks a label, a marker without a label included.
  const markers = Array.from(container.querySelectorAll<HTMLElement>(".maplibregl-marker"));
  const pinOf = (marker: HTMLElement): LabelRect =>
    toRect((marker.querySelector<HTMLElement>("[data-map-pin]") ?? marker).getBoundingClientRect());
  const labelled = labels.map((label) => ({ label, marker: label.closest<HTMLElement>(".maplibregl-marker")! }));
  const unlabelled = markers.filter((marker) => !marker.querySelector(LABEL_SELECTOR)).map(pinOf);
  const controls = Array.from(container.querySelectorAll<HTMLElement>("[data-slot=map-controls-group], .maplibregl-ctrl")).map(
    (control) => toRect(control.getBoundingClientRect()),
  );
  const results = placeMarkerLabels(
    labelled.map(({ label, marker }) => ({ pin: pinOf(marker), width: label.offsetWidth, height: label.offsetHeight })),
    [...unlabelled, ...controls],
    toRect(container.getBoundingClientRect()),
  );
  results.forEach(({ placement, rect }, index) => {
    const { label } = labelled[index]!;
    const origin = (label.offsetParent ?? label.parentElement)?.getBoundingClientRect();
    if (!origin) return;
    label.style.left = `${rect.left - origin.left}px`;
    label.style.top = `${rect.top - origin.top}px`;
    label.dataset.placement = placement;
  });
}

// The pass reads every label of the map, so the labels of one map share one pass per frame.
const pendingLayouts = new WeakMap<HTMLElement, number>();

function scheduleLabelLayout(container: HTMLElement): void {
  if (pendingLayouts.has(container)) return;
  pendingLayouts.set(
    container,
    requestAnimationFrame(() => {
      pendingLayouts.delete(container);
      layoutMarkerLabels(container);
    }),
  );
}

// ── MapMarkerLabel ──

/** Props for the {@link MapMarkerLabel} component. */
interface MapMarkerLabelProps {
  children?: ReactNode;
  /** Classes for the label's look; its position is the map's. */
  className?: string;
}

/**
 * The name drawn next to a marker. Rendered inside a {@link MapMarker}'s children, it stands below
 * the pin, and moves to the right, the left or above when below would cover another marker's pin,
 * another label or the map's controls. Every label of the map is placed again when the map stops
 * moving or changes size.
 */
function MapMarkerLabel({ children, className }: MapMarkerLabelProps) {
  const { map } = useMap();

  useEffect(() => {
    if (!map) return;
    const container = map.getContainer();
    const relayout = () => scheduleLabelLayout(container);
    relayout();
    map.on("moveend", relayout);
    map.on("resize", relayout);
    return () => {
      map.off("moveend", relayout);
      map.off("resize", relayout);
      // A label that leaves changes what the others have to avoid.
      relayout();
    };
  }, [map]);

  // The text decides the label's size, and the size decides which side keeps clear.
  useEffect(() => {
    if (map) scheduleLabelLayout(map.getContainer());
  }, [map, children]);

  return (
    <span data-map-marker-label="" className={cn("absolute left-0 top-full whitespace-nowrap", className)}>
      {children}
    </span>
  );
}

export { MapMarkerLabel, placeMarkerLabels };
export type { MapMarkerLabelProps, MarkerLabelPlacement, LabelRect as MarkerLabelRect, MarkerLabelInput };
