// Presentational subcomponents for the time range selector. These are pure of
// interaction logic; the parent wires handlers and passes computed geometry.

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import ReactApexChart from "react-apexcharts";

import { useTranslation } from "@simplix-react/i18n/react";

import { asciiDigits } from "../../../utils/ascii-digits";
import { cn } from "../../../utils/cn";
import { slotAttributes } from "../../../design/slot-style";
import { DatePicker } from "../date-picker";
import { formatBucketLabel } from "./helpers";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../navigation/dropdown-menu";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { CHART_HEIGHT, CUSTOM_PRESET_KEY, type WindowPreset } from "./types";
import {
  timeRangeFieldColonStyle,
  timeRangeFieldInputStyle,
  timeRangeFieldLabelStyle,
  timeRangeFieldRowStyle,
  timeRangeFieldStyle,
  timeRangeFieldTimeStyle,
  timeRangeLabelStyle,
  timeRangeLabelsStyle,
  timeRangeNavButtonStyle,
  timeRangeNowLineStyle,
  timeRangePresetTriggerStyle,
  timeRangePresetStyle,
  timeRangePresetsStyle,
  timeRangeSelectionBoxStyle,
  timeRangeTooltipArrowStyle,
  timeRangeTooltipCountStyle,
  timeRangeTooltipStyle,
} from "./time-range-selector.style";

type TFunc = (key: string, opts?: { defaultValue?: string }) => string;

// ── Heatmap canvas (memoized so drag/hover re-renders do not redraw the chart) ──

interface HeatmapCanvasProps {
  chartKey: string;
  options: ApexCharts.ApexOptions;
  series: { name: string; data: { x: string; y: number }[] }[];
}

/**
 * The width of a box as it is drawn: measured before the first paint, then followed. It is 0 while
 * nothing can be measured (a hidden box, no layout).
 */
function useDrawnWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * The bars of the strip.
 *
 * <p>The chart is told its width rather than left to measure itself: it listens to the window
 * alone, so a width that changed while the page was in the background was missed, the bars ran past
 * the card and no longer stood over their ticks. The box keeps whatever it draws inside itself, but
 * for the hairline of the outer cells, so the page never scrolls sideways over it.
 *
 * <p>The width is stated in the options as well as in the `width` of the wrapper. The wrapper
 * compares its `width` with the one the chart was created under, never with the one it drew last, so
 * a box that grew and came back to its first width (a menu folded and opened again) handed the
 * chart nothing: the bars kept the wide drawing and stood over other hours than their own. The
 * options are compared with those of the render before.
 */
export const HeatmapCanvas = memo(function HeatmapCanvas({ chartKey, options, series }: HeatmapCanvasProps) {
  const [ref, measured] = useDrawnWidth();
  const width = measured > 0 ? measured : "100%";
  const drawn = useMemo(() => ({ ...options, chart: { ...options.chart, width } }), [options, width]);
  return (
    <div ref={ref} className="min-w-0 overflow-clip [overflow-clip-margin:2px]">
      <ReactApexChart key={chartKey} type="heatmap" options={drawn} series={series} height={CHART_HEIGHT} width={width} />
    </div>
  );
});

// ── Navigation arrows ──

export function NavButton({ direction, onClick, label }: { direction: "prev" | "next"; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      className="shrink-0 flex items-center justify-center w-6 h-5"
      onClick={onClick}
      aria-label={label}
      {...slotAttributes(timeRangeNavButtonStyle, {})}
    >
      {direction === "prev" ? <ChevronLeftIcon className="size-3.5" /> : <ChevronRightIcon className="size-3.5" />}
    </button>
  );
}

// ── Preset bar (with optional custom chip) ──

function formatPresetLabel(preset: WindowPreset, t: TFunc): string {
  // Default label: split a `<number><unit>` key and translate only the unit suffix.
  const match = preset.key.match(/^(\d+)(\w+)$/);
  const fallback = match ? `${match[1]}${t(`timeRange.units.${match[2]}`, { defaultValue: match[2] })}` : preset.label;
  // Allow a localizer/host to override the whole label per preset key.
  return t(`timeRange.presets.${preset.key}`, { defaultValue: fallback });
}

interface PresetBarProps {
  presets: WindowPreset[];
  /** The lit preset, or null while nothing is selected: the window on screen is then only a default. */
  activeKey: string | null;
  onSelect: (preset: WindowPreset) => void;
  /**
   * Called when the lit preset is pressed again, which turns the selection off like pressing a lit
   * chip does. Left out, a second press selects the same window again.
   */
  onClear?: () => void;
  /** Whether the controls bar is narrower than {@link PRESET_ROW_MIN_PX}: the presets fold into a menu. */
  compact: boolean;
  /** Called by the menu's 「Expand to selection」, offered only while a span inside the window is selected. */
  onExpand?: () => void;
  t: TFunc;
}

/**
 * Below this controls-bar width the eleven presets no longer fit beside the range badge, and
 * the row folds into a menu beside the calendar and 「Now」. Measured on the bar rather
 * than on the preset group itself: the group is what gets squeezed, so its own width never tells
 * you it has run out of room.
 */
export const PRESET_ROW_MIN_PX = 620;

export function PresetBar({ presets, activeKey, onSelect, onClear, compact, onExpand, t }: PresetBarProps) {
  // Narrow: one control instead of eleven. The presets are mutually exclusive, so a menu says the
  // same thing as the row and costs one button. It is a button and a menu rather than a native
  // select: a phone enlarges a form control's text to 16px, which made the select taller than the
  // calendar and 「Now」 beside it.
  if (compact) {
    const lit = presets.find((p) => p.key === activeKey);
    return (
      <div
        className="ml-auto flex items-center"
        {...slotAttributes(timeRangePresetsStyle, { layout: "compact" })}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex h-7 items-center whitespace-nowrap"
              {...slotAttributes(timeRangePresetTriggerStyle, {})}
              aria-label={
                lit
                  ? `${t("timeRange.window", { defaultValue: "Range" })}: ${formatPresetLabel(lit, t)}`
                  : t("timeRange.window", { defaultValue: "Range" })
              }
            >
              {lit ? formatPresetLabel(lit, t) : t("timeRange.window", { defaultValue: "Range" })}
              <ChevronDownIcon className="relative top-px size-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup
              value={activeKey ?? ""}
              onValueChange={(key) => {
                const picked = presets.find((p) => p.key === key);
                if (picked) onSelect(picked);
              }}
            >
              {presets.map((preset) => (
                <DropdownMenuRadioItem key={preset.key} value={preset.key}>
                  {formatPresetLabel(preset, t)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            {onExpand && <DropdownMenuSeparator />}
            {onExpand && (
              <DropdownMenuItem onSelect={onExpand}>{t("timeRange.expand", { defaultValue: "Expand to selection" })}</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  return (
    <div
      className="flex items-center"
      {...slotAttributes(timeRangePresetsStyle, { layout: "row" })}
    >
      {presets.map((preset) => (
        <button
          key={preset.key}
          type="button"
          aria-pressed={activeKey === preset.key}
          {...slotAttributes(timeRangePresetStyle, { active: activeKey === preset.key })}
          onClick={() => (activeKey === preset.key && onClear ? onClear() : onSelect(preset))}
        >
          {formatPresetLabel(preset, t)}
        </button>
      ))}
    </div>
  );
}

// ── Selection box with always-visible action bars ──

interface SelectionBoxProps {
  left: number;
  right: number;
  accentColor: string;
}

/**
 * The span of the strip that is currently selected.
 *
 * <p>A marker only. What can be done with the selection — zoom into it, drop it — sits with the
 * window controls above, where the eye already goes for anything that changes the window, rather
 * than pinned to an edge that moves as the selection is dragged.
 */
export function SelectionBox({ left, right, accentColor }: SelectionBoxProps) {
  return (
    <div
      className="absolute pointer-events-none"
      {...slotAttributes(timeRangeSelectionBoxStyle, {})}
      style={{
        left: `calc(${left * 100}% - 1px)`,
        top: -1,
        bottom: -1,
        width: `calc(${(right - left) * 100}% + 2px)`,
        // Dashed and hairline: the selection marks a span of the strip, and a solid band that
        // heavy competes with the density it is supposed to be framing.
        border: `1.5px dashed ${accentColor}`,
      }}
    />
  );
}

// ── Live drag preview box (no actions, follows the pointer) ──

export function DragPreviewBox({ left, right, accentColor }: { left: number; right: number; accentColor: string }) {
  return (
    <div
      className="absolute pointer-events-none"
      {...slotAttributes(timeRangeSelectionBoxStyle, {})}
      style={{
        left: `calc(${left * 100}% - 1px)`,
        top: -1,
        bottom: -1,
        width: `calc(${(right - left) * 100}% + 2px)`,
        border: `1.5px dashed ${accentColor}`,
      }}
    />
  );
}

// ── Current-time indicator ──

export function NowIndicator({ pct }: { pct: number | null }) {
  if (pct == null) return null;
  return (
    <div className="absolute pointer-events-none z-20" style={{ left: `${pct * 100}%`, top: 0, bottom: 0 }}>
      <div className="absolute -translate-x-1/2" style={{ top: 0, width: 0, height: 0, borderLeft: "4px solid transparent", borderRight: "4px solid transparent", borderTop: "5px solid var(--destructive, #ef4444)" }} />
      <div
        className="absolute -translate-x-1/2 bottom-0 w-px"
        style={{ top: 5 }}
        {...slotAttributes(timeRangeNowLineStyle, {})}
      />
    </div>
  );
}

// ── Local-time boundary markers ──

export function BoundaryMarkers({ markers }: { markers: number[] }) {
  return (
    <>
      {markers.map((pct, i) => (
        <div
          key={i}
          className="absolute top-0 bottom-0 pointer-events-none z-10"
          style={{ left: `calc(${pct * 100}% - 0.5px)`, width: 0, borderLeft: "1px dashed var(--foreground, #333)", opacity: 0.4 }}
        />
      ))}
    </>
  );
}

// ── Hover tooltip ──

interface HoverTooltipProps {
  hoverIdx: number;
  bucketCount: number;
  viewFrom: Date;
  bucketMinutes: number;
  counts: number[];
  locale?: string;
  hour12?: boolean;
  timeZone?: string;
}

export function HoverTooltip({ hoverIdx, bucketCount, viewFrom, bucketMinutes, counts, locale, hour12, timeZone }: HoverTooltipProps) {
  return (
    <div
      className="absolute pointer-events-none z-50"
      style={{ left: `${((hoverIdx + 0.5) / bucketCount) * 100}%`, bottom: -2, transform: "translate(-50%, 100%)" }}
    >
      <div className="flex flex-col items-center">
        <svg width="10" height="5" {...slotAttributes(timeRangeTooltipArrowStyle, {})} style={{ filter: "drop-shadow(0 -1px 1px rgb(0 0 0 / 0.1))" }} aria-hidden="true">
          <polygon points="0,5 10,5 5,0" fill="currentColor" />
        </svg>
        <div className="whitespace-nowrap" {...slotAttributes(timeRangeTooltipStyle, {})}>
          {formatBucketLabel(new Date(viewFrom.getTime() + hoverIdx * bucketMinutes * 60 * 1000), bucketMinutes, locale, hour12, timeZone)}
          {/* A slice whose count was not answered is named by its time alone: a zero would be a claim. */}
          {counts[hoverIdx] !== undefined && (
            <>
              {" — "}
              <span {...slotAttributes(timeRangeTooltipCountStyle, {})}>{counts[hoverIdx]}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Time labels row (first/last anchored to avoid edge clipping) ──

/** Roughly how much room one axis label needs before its neighbour starts touching it. */
const LABEL_MIN_PX = 56;

export function TimeLabels({ labels }: { labels: { pct: number; text: string }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Every nth label, where n is whatever keeps them from colliding at this width. Dropping
  // labels is what a narrow axis needs; overlapping them reads as neither.
  const step = width > 0 && labels.length > 1
    ? Math.max(1, Math.ceil((labels.length * LABEL_MIN_PX) / width))
    : 1;

  // The last label always survives: it names where the window ends. The kept label before it
  // gives way when the two would touch, or the axis reads "00:0000:00".
  const lastIdx = labels.length - 1;
  const beforeLast = lastIdx > 0 ? (lastIdx - 1) - ((lastIdx - 1) % step) : -1;
  const dropBeforeLast = beforeLast > 0 && width > 0
    && (labels[lastIdx].pct - labels[beforeLast].pct) * width < LABEL_MIN_PX;
  const shown = (i: number) =>
    i === lastIdx || (i % step === 0 && !(dropBeforeLast && i === beforeLast));

  return (
    <div
      ref={ref}
      className="relative h-4 pointer-events-none"
      {...slotAttributes(timeRangeLabelsStyle, {})}
    >
      {labels.map((l, i) => {
        if (!shown(i)) return null;
        const atStart = l.pct <= 0.001;
        const atEnd = l.pct >= 0.999;
        const translate = atStart ? "translate-x-0" : atEnd ? "-translate-x-full" : "-translate-x-1/2";
        return (
          <span
            key={i}
            className={cn("absolute whitespace-nowrap", translate)}
            style={{ left: `${l.pct * 100}%` }}
            {...slotAttributes(timeRangeLabelStyle, {})}
          >
            {l.text}
          </span>
        );
      })}
    </div>
  );
}

// ── Date + time input (calendar popover body) ──

/**
 * One two-digit box of a clock. What is typed stands as it is while the box is edited ("1" is not
 * padded to "01", or the 4 of 14 could never follow), and a number the clock does not show is not
 * taken.
 */
function ClockBox({ value, max, ariaLabel, onCommit }: { value: number; max: number; ariaLabel: string; onCommit: (value: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      value={typed ?? value.toString().padStart(2, "0")}
      onFocus={(e) => e.target.select()}
      onBlur={() => setTyped(null)}
      onChange={(e) => {
        const digits = asciiDigits(e.target.value).replace(/\D/g, "").slice(0, 2);
        const next = parseInt(digits, 10);
        if (next > max) return;
        setTyped(digits);
        if (!Number.isNaN(next)) onCommit(next);
      }}
      className="w-10 h-8"
      {...slotAttributes(timeRangeFieldInputStyle, {})}
    />
  );
}

export function DateTimeInput({ label, value, onChange }: { label: string; value: Date; onChange: (d: Date) => void }) {
  const { t } = useTranslation("simplix/ui");

  return (
    <div className="flex flex-col" {...slotAttributes(timeRangeFieldStyle, {})}>
      <span {...slotAttributes(timeRangeFieldLabelStyle, {})}>{label}</span>
      <div className="flex items-center" {...slotAttributes(timeRangeFieldRowStyle, {})}>
        <DatePicker
          value={value}
          onChange={(d) => {
            if (!d) return;
            const next = new Date(d);
            next.setHours(value.getHours(), value.getMinutes(), 0, 0);
            onChange(next);
          }}
          clearable={false}
          // It stands inside the bar's calendar popover, so it opens under the field as on a wide
          // window rather than as a dialog over it.
          popoverOnPhone
          className="h-8"
        />
        <div className="flex items-center" {...slotAttributes(timeRangeFieldTimeStyle, {})}>
          <ClockBox
            value={value.getHours()}
            max={23}
            ariaLabel={`${label} ${t("date.hour")}`}
            onCommit={(hours) => {
              const next = new Date(value);
              next.setHours(hours);
              onChange(next);
            }}
          />
          <span {...slotAttributes(timeRangeFieldColonStyle, {})}>:</span>
          <ClockBox
            value={value.getMinutes()}
            max={59}
            ariaLabel={`${label} ${t("date.minute")}`}
            onCommit={(minutes) => {
              const next = new Date(value);
              next.setMinutes(minutes);
              onChange(next);
            }}
          />
        </div>
      </div>
    </div>
  );
}

// Re-export for the custom chip key check.
export { CUSTOM_PRESET_KEY };
