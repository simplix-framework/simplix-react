import { useTranslation } from "@simplix-react/i18n/react";
import { useCallback, useEffect, useRef } from "react";

import { cn } from "../../utils/cn";
import { slotAttributes } from "../../design/slot-style";
import { signaturePadCanvasStyle, signaturePadClearStyle } from "./signature-pad.style";

/** Props for the {@link SignaturePad} component. */
export interface SignaturePadProps {
  /**
   * Capture mode: `drawn` opens a freehand canvas (finger / stylus / mouse),
   * `typed` renders {@link SignaturePadProps.typedName} in a script typeface.
   */
  mode: "drawn" | "typed";
  /** Name rendered as the signature in `typed` mode. */
  typedName?: string;
  /**
   * Fires with the captured signature as a PNG data URL, or `null` while the
   * pad holds none (nothing drawn, a dot alone, or a blank typed name).
   */
  onChange?: (dataUrl: string | null) => void;
  /** Canvas height in CSS pixels; defaults to 160. The width tracks the container. */
  height?: number;
  disabled?: boolean;
  className?: string;
}

const TYPED_FONT = '48px "Segoe Script", "Savoye LET", "Snell Roundhand", cursive';
const STROKE_STYLE = "#1f2937";
const STROKE_WIDTH = 2.5;
/** How far the ink has to reach, across or down, to be a signature and no touch by accident. In CSS pixels. */
const LEAST_REACH = 16;

/** One stroke: its points in CSS pixels of the pad, at the scale the ink was first drawn. */
type Stroke = { x: number; y: number }[];

/** Whether the strokes reach far enough to be somebody's signature: a dot, or a finger that slipped, is none. */
function reachesFar(strokes: Stroke[]): boolean {
  const points = strokes.filter((stroke) => stroke.length > 1).flat();
  if (points.length === 0) return false;
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return Math.max(right - left, bottom - top) >= LEAST_REACH;
}

/**
 * Signature capture surface with two modes: freehand drawing on a canvas and a
 * typed name rendered in a signature typeface. Either mode reports the result
 * as a PNG data URL through `onChange`, so submit paths upload one format
 * regardless of how the signature was captured.
 *
 * The pad follows its width. A phone turned to the side to sign, or a resized
 * window, leaves the strokes where they were drawn, made smaller only where the
 * new width would cut them, and the next stroke is drawn under the finger.
 *
 * @example
 * ```tsx
 * <SignaturePad mode="drawn" onChange={setSignatureDataUrl} />
 * <SignaturePad mode="typed" typedName={name} onChange={setSignatureDataUrl} />
 * ```
 */
export function SignaturePad({
  mode,
  typedName,
  onChange,
  height = 160,
  disabled,
  className,
}: SignaturePadProps) {
  const { t } = useTranslation("simplix/ui");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // What the canvas shows is kept beside it: setting a canvas's size empties it, and a stretched canvas draws
  // away from the finger.
  const strokesRef = useRef<Stroke[]>([]);
  const inkWidthRef = useRef(0);
  const scaleRef = useRef(1);
  const paintedWidthRef = useRef(0);
  /**
   * The touches on the pad, each with the stroke it draws. A hand rests on a phone while its finger signs, and
   * either may come first: the touch whose stroke reaches far enough is the one that signs, and until it ends the
   * others draw nothing.
   */
  const touchesRef = useRef(new Map<number, Stroke>());
  const signingRef = useRef<number | null>(null);

  const name = mode === "typed" ? (typedName?.trim() ?? "") : null;

  /** Sizes the canvas to the pad as it stands and draws what it holds: the typed name, or the strokes. */
  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    paintedWidthRef.current = width;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scaleRef.current = inkWidthRef.current > width && width > 0 ? width / inkWidthRef.current : 1;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    if (name) {
      context.font = TYPED_FONT;
      context.fillStyle = STROKE_STYLE;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(name, width / 2, height / 2, width);
      return;
    }
    // The pen stays set for the strokes to come. Its line keeps the width it was drawn with, scaled with the ink.
    context.scale(scaleRef.current, scaleRef.current);
    context.strokeStyle = STROKE_STYLE;
    context.lineWidth = STROKE_WIDTH;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const stroke of strokesRef.current) {
      if (stroke.length < 2) continue;
      context.beginPath();
      stroke.forEach((point, index) => (index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y)));
      context.stroke();
    }
  }, [name, height]);

  const report = useCallback(() => {
    const canvas = canvasRef.current;
    const drawn = name === null ? reachesFar(strokesRef.current) : name !== "";
    // A pad that is not laid out yet has nothing to give: its canvas is no picture.
    onChangeRef.current?.(canvas && drawn && canvas.width > 0 ? canvas.toDataURL("image/png") : null);
  }, [name]);

  const empty = useCallback(() => {
    strokesRef.current = [];
    inkWidthRef.current = 0;
    touchesRef.current.clear();
    signingRef.current = null;
    paint();
    report();
  }, [paint, report]);

  // Another mode, name or height starts from a blank surface; the typed mode draws its name on it.
  useEffect(empty, [empty]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (canvas.clientWidth === paintedWidthRef.current) return;
      paint();
      // The strokes are the same signature still, so nothing is reported for them. A name is reported again: the
      // pad it was first drawn on may have had no width.
      if (name !== null) report();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [paint, report, name]);

  /** Where the pointer stands on the ink: inside the canvas's border, at the scale the ink is shown. */
  const pointOf = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - canvas.clientLeft) / scaleRef.current,
      y: (event.clientY - rect.top - canvas.clientTop) / scaleRef.current,
    };
  };

  /** Adds a point and remembers how far across the pad the ink reaches. What ran off the pad was never seen. */
  const addPoint = (stroke: Stroke, point: Stroke[number], canvas: HTMLCanvasElement) => {
    stroke.push(point);
    inkWidthRef.current = Math.max(inkWidthRef.current, Math.min(point.x + STROKE_WIDTH, canvas.clientWidth / scaleRef.current));
  };

  /** Takes back what every touch but the signing one drew. */
  const dropOthers = (signing: number) => {
    const others = [...touchesRef.current].filter(([id]) => id !== signing).map(([, stroke]) => stroke);
    signingRef.current = signing;
    touchesRef.current = new Map([...touchesRef.current].filter(([id]) => id === signing));
    if (others.length === 0) return;
    strokesRef.current = strokesRef.current.filter((stroke) => !others.includes(stroke));
    const reach = Math.max(0, ...strokesRef.current.flat().map((point) => point.x + STROKE_WIDTH));
    inkWidthRef.current = Math.min(inkWidthRef.current, reach);
    paint();
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || mode !== "drawn") return;
    // A first touch comes when no other is left, whether or not the pad was told of their end.
    if (event.isPrimary) {
      touchesRef.current.clear();
      signingRef.current = null;
    }
    if (signingRef.current !== null) return;
    const canvas = event.currentTarget;
    canvas.setPointerCapture(event.pointerId);
    // The width can have changed in the frame the observer has not told of yet.
    if (canvas.clientWidth !== paintedWidthRef.current) paint();
    const stroke: Stroke = [];
    addPoint(stroke, pointOf(event), canvas);
    strokesRef.current.push(stroke);
    touchesRef.current.set(event.pointerId, stroke);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const stroke = touchesRef.current.get(event.pointerId);
    if (!stroke) return;
    const from = stroke[stroke.length - 1]!;
    const to = pointOf(event);
    addPoint(stroke, to, event.currentTarget);
    const context = event.currentTarget.getContext("2d");
    if (context) {
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.stroke();
    }
    if (signingRef.current === null && reachesFar([stroke])) dropOthers(event.pointerId);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const stroke = touchesRef.current.get(event.pointerId);
    if (!stroke) return;
    touchesRef.current.delete(event.pointerId);
    if (signingRef.current === event.pointerId) signingRef.current = null;
    if (stroke.length > 1) report();
  };

  return (
    <div className={cn("relative", className)}>
      <canvas
        ref={canvasRef}
        className={cn(
          "w-full",
          mode === "drawn" && !disabled && "cursor-crosshair touch-none",
        )}
        {...slotAttributes(signaturePadCanvasStyle, { disabled: Boolean(disabled) })}
        style={{ height }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
      />
      {mode === "drawn" && !disabled ? (
        <button
          type="button"
          onClick={empty}
          aria-label={t("field.clearSignature")}
          className="absolute right-2 top-2"
          {...slotAttributes(signaturePadClearStyle, {})}
        >
          ⟲
        </button>
      ) : null}
    </div>
  );
}
