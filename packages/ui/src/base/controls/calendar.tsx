import { type ComponentPropsWithRef, forwardRef, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { listSeparator } from "@simplix-react/i18n";
import { useTranslation } from "@simplix-react/i18n/react";

import { slotAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import {
  calendarDayMarkStyle,
  calendarDayStyle,
  calendarGridStyle,
  calendarHeaderStyle,
  calendarLegendDaysStyle,
  calendarLegendStyle,
  calendarMonthGridStyle,
  calendarMonthPanelStyle,
  calendarMonthStyle,
  calendarMonthsStyle,
  calendarNavButtonStyle,
  calendarStyle,
  calendarTitleLabelStyle,
  calendarTitleStyle,
  calendarWeekdayStyle,
} from "./calendar.style";
import { useDefaultDisplayZone, useToday } from "../../crud/shared/display-zone-context";
import { createSelfResolving } from "../../provider/self-resolving";
import {
  endOfWeek as endOfWeekFn,
  isSameDay,
  isSameWeek,
  startOfWeek as startOfWeekFn,
} from "../../utils/date-math";
import { isDayOut, monthsOut } from "../../utils/calendar-bounds";
import { getMonthNames } from "../../utils/format-date";

export interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

/** What a caller says of one day of a calendar. */
export interface CalendarDayState {
  /** The day cannot be picked. Without it the day is only marked, and is picked as any other. */
  readonly disabled?: boolean;
  /** Why the day is closed, or what it is marked for, in the reader's language ("Holiday"). */
  readonly reason: string;
}

export interface CalendarProps
  extends Omit<ComponentPropsWithRef<"div">, "onSelect"> {
  selected?: Date;
  onSelect?: (date: Date) => void;
  /** The first day that can be pressed. The way to the months before it stops at its own (the years, in `month` mode). */
  minDate?: Date;
  /** The last day that can be pressed. The way to the months after it stops at its own (the years, in `month` mode). */
  maxDate?: Date;
  /**
   * The state of a day, asked for every day shown (at its local midnight): `undefined` for an
   * ordinary day. A closed day (`disabled`) is drawn dim and takes no press by pointer or keyboard,
   * a marked one carries a dot, and either tells its reason to assistive technology and in a line
   * under the month, since a touch screen shows no tooltip. Not read in `month` mode.
   */
  dayState?: (date: Date) => CalendarDayState | undefined;
  mode?: "single" | "range" | "week" | "month";
  selectedRange?: DateRange;
  onSelectRange?: (range: DateRange) => void;
  numberOfMonths?: number;
  /** BCP 47 locale tag for weekday/month names (e.g. `"ko-KR"`). Defaults to browser locale. */
  locale?: string;
  /** Controlled displayed month. When set, the calendar shows this month. */
  month?: Date;
  /** Callback when the displayed month changes (controlled mode). */
  onMonthChange?: (date: Date) => void;
  /**
   * The day marked as today, and the one the calendar opens on where nothing is chosen. By default the
   * day it is in the zone of `DisplayZoneProvider`, which is not the browser's for a reader abroad.
   */
  today?: Date;
  /** Hide built-in prev/next navigation (for parent-controlled navigation). */
  hideNavigation?: boolean;
  /** Hide month/year header row. */
  hideHeader?: boolean;
}

/** How many days each arrow key moves the focus by. */
const DAYS_OF_ARROW: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
/** How many months a page key moves the focus by. */
const MONTHS_OF_PAGE: Readonly<Record<string, number>> = { PageUp: -1, PageDown: 1 };
/** Every key a day answers beside Enter and Space. */
const DAY_KEYS: ReadonlySet<string> = new Set([...Object.keys(DAYS_OF_ARROW), ...Object.keys(MONTHS_OF_PAGE), "Home", "End"]);

/**
 * Puts the focus on the calendar's day that stands in the Tab order, for the `onOpenAutoFocus` of an
 * overlay that opens for a calendar. Left to itself the overlay focuses its first control, which is the
 * button of the month before. An overlay without a day grid is left to itself.
 */
export function focusCalendarDay(event: Event): void {
  const overlay = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
  const day = overlay?.querySelector<HTMLElement>(`[data-slot="${calendarDayStyle.slot}"][tabindex="0"]`);
  if (!day) return;
  event.preventDefault();
  // The overlay may not have its place yet: a scroll to the day would move the page under it.
  day.focus({ preventScroll: true });
}

function getWeekdayNames(locale?: string): string[] {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: "short" });
  // 2024-01-07 is a Sunday
  return Array.from({ length: 7 }, (_, i) =>
    formatter.format(new Date(2024, 0, 7 + i)).slice(0, 2),
  );
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

/** The day one of {@link DAY_KEYS} goes to from a day, or undefined where it stays. */
function dayOfKey(key: string, from: Date, minDate?: Date, maxDate?: Date): Date | undefined {
  const [year, month, day] = [from.getFullYear(), from.getMonth(), from.getDate()];
  const step = DAYS_OF_ARROW[key];
  if (step !== undefined) {
    const next = new Date(year, month, day + step);
    return isDayOut(next, minDate, maxDate) ? undefined : next;
  }
  const turn = MONTHS_OF_PAGE[key];
  let to = turn === undefined
    // The ends of the row the day stands in, which begins on Sunday, whatever week a choice covers.
    ? new Date(year, month, day - from.getDay() + (key === "Home" ? 0 : 6))
    // The same day of the other month, or its last one where it is shorter.
    : new Date(year, month + turn, Math.min(day, getDaysInMonth(year, month + turn)));
  // A bound on the way there is as far as the key goes.
  const back = to < from ? 1 : -1;
  while (!isSameDay(to, from) && isDayOut(to, minDate, maxDate)) to = new Date(to.getFullYear(), to.getMonth(), to.getDate() + back);
  // A page key turns the month or does nothing.
  return isSameDay(to, from) || (turn !== undefined && to.getMonth() === month) ? undefined : to;
}

function isInRange(date: Date, from: Date | undefined, to: Date | undefined): boolean {
  if (!from || !to) return false;
  return date > from && date < to;
}

function isRangeStart(date: Date, from: Date | undefined): boolean {
  if (!from) return false;
  return isSameDay(date, from);
}

function isRangeEnd(date: Date, to: Date | undefined): boolean {
  if (!to) return false;
  return isSameDay(date, to);
}

function buildMonthDays(year: number, month: number): Array<Date | null> {
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const cells: Array<Date | null> = [];

  for (let i = 0; i < firstDay; i++) {
    cells.push(null);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(new Date(year, month, d));
  }

  return cells;
}

/** The most days a line of the legend names before it is cut. */
const LEGEND_DAYS = 3;

/** One line of a month's legend per reason, in the order of the days: the days it speaks of and the reason. */
function legendOf(
  days: readonly (Date | null)[],
  dayState: CalendarProps["dayState"],
  locale: string | undefined,
): { readonly reason: string; readonly days: string }[] {
  if (!dayState) return [];
  const byReason = new Map<string, number[]>();
  for (const day of days) {
    const reason = day ? dayState(day)?.reason : undefined;
    if (day && reason) byReason.set(reason, [...(byReason.get(reason) ?? []), day.getDate()]);
  }
  return [...byReason].map(([reason, dates]) => ({
    reason,
    days: dates.slice(0, LEGEND_DAYS).join(listSeparator(locale)) + (dates.length > LEGEND_DAYS ? " …" : ""),
  }));
}

// ── Chevron icons (shared across modes) ──

function ChevronLeft({ className }: { className?: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path d="M8.84182 3.13514C9.04327 3.32401 9.05348 3.64042 8.86462 3.84188L5.43521 7.49991L8.86462 11.1579C9.05348 11.3594 9.04327 11.6758 8.84182 11.8647C8.64036 12.0535 8.32394 12.0433 8.13508 11.8419L4.38508 7.84188C4.20477 7.64955 4.20477 7.35027 4.38508 7.15794L8.13508 3.15794C8.32394 2.95648 8.64036 2.94628 8.84182 3.13514Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
    </svg>
  );
}

function ChevronRight({ className }: { className?: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path d="M6.1584 3.13508C6.35985 2.94621 6.67627 2.95642 6.86514 3.15788L10.6151 7.15788C10.7954 7.3502 10.7954 7.64949 10.6151 7.84182L6.86514 11.8418C6.67627 12.0433 6.35985 12.0535 6.1584 11.8646C5.95694 11.6757 5.94673 11.3593 6.1356 11.1579L9.56501 7.49985L6.1356 3.84182C5.94673 3.64036 5.95694 3.32394 6.1584 3.13508Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
    </svg>
  );
}

// ── Month grid (for mode="month") ──

function MonthGrid({
  year,
  selectedRange,
  onSelectMonth,
  locale,
  minDate,
  maxDate,
  today,
}: {
  year: number;
  selectedRange?: DateRange;
  onSelectMonth: (range: DateRange) => void;
  locale?: string;
  minDate?: Date;
  maxDate?: Date;
  today: Date;
}) {
  const monthNames = useMemo(() => getMonthNames(locale ?? "en"), [locale]);

  return (
    <div className="grid grid-cols-2" {...slotAttributes(calendarMonthGridStyle, {})}>
      {monthNames.map((name, i) => {
        const mStart = new Date(year, i, 1);
        const mEnd = new Date(year, i + 1, 0);
        const disabled = monthsOut(year, i, 1, minDate, maxDate) !== undefined;
        const isSelected =
          selectedRange?.from != null &&
          selectedRange.from.getFullYear() === year &&
          selectedRange.from.getMonth() === i;
        const isCurrentMonth =
          today.getFullYear() === year && today.getMonth() === i;

        return (
          <button
            key={i}
            type="button"
            disabled={disabled}
            aria-pressed={isSelected || undefined}
            onClick={() => onSelectMonth({ from: mStart, to: mEnd })}
            className="flex h-8 items-center justify-center disabled:pointer-events-none"
            {...slotAttributes(calendarMonthStyle, {
              current: isCurrentMonth && !isSelected,
              selected: isSelected,
            })}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The reasons under one month. It takes the width of the grid and wraps in it (`w-0 min-w-full`): a
 * long reason must not widen the calendar.
 */
function CalendarLegend({ days, dayState, locale }: { days: readonly (Date | null)[]; dayState: CalendarProps["dayState"]; locale?: string }) {
  const lines = legendOf(days, dayState, locale);
  if (lines.length === 0) return null;
  return (
    // Every day tells its own reason to assistive technology already.
    <ul aria-hidden="true" className="flex w-0 min-w-full flex-wrap" {...slotAttributes(calendarLegendStyle, {})}>
      {lines.map((line) => (
        <li key={line.reason} className="min-w-0 max-w-full break-words">
          <span {...slotAttributes(calendarLegendDaysStyle, {})}>{line.days}</span> {line.reason}
        </li>
      ))}
    </ul>
  );
}

// ── Main Calendar ──

export const CalendarBase = forwardRef<HTMLDivElement, CalendarProps>(
  (
    {
      className,
      selected,
      onSelect,
      minDate,
      maxDate,
      dayState,
      mode = "single",
      selectedRange,
      onSelectRange,
      numberOfMonths = 1,
      locale: localeProp,
      month: controlledMonth,
      onMonthChange,
      today: todayGiven,
      hideNavigation = false,
      hideHeader = false,
      ...rest
    },
    ref,
  ) => {
    const { t, locale: i18nLocale } = useTranslation("simplix/ui");
    const locale = localeProp ?? i18nLocale;
    const todayInZone = useToday(useDefaultDisplayZone());
    const today = todayGiven ?? todayInZone;

    const [uncontrolledMonth, setUncontrolledMonth] = useState(() => {
      if ((mode === "range" || mode === "week") && selectedRange?.from) return selectedRange.from;
      return selected ?? today;
    });

    const viewDate = controlledMonth ?? uncontrolledMonth;

    function setViewDate(updater: Date | ((prev: Date) => Date)) {
      const next = typeof updater === "function" ? updater(viewDate) : updater;
      onMonthChange?.(next);
      if (controlledMonth === undefined) {
        setUncontrolledMonth(next);
      }
    }

    const [rangeStart, setRangeStart] = useState<Date | undefined>(undefined);
    const [hoveredDate, setHoveredDate] = useState<Date | undefined>(undefined);

    // The day the focus was on last, with the choice that stood then.
    const [lastDay, setLastDay] = useState<{ readonly day: Date; readonly choice: number | undefined } | undefined>(undefined);

    // The day a key moved to. Its button may stand in a month that is drawn only with the next render.
    const movedTo = useRef<Date | undefined>(undefined);
    const dayButtons = useRef(new Map<number, HTMLButtonElement>());
    useEffect(() => {
      if (!movedTo.current) return;
      dayButtons.current.get(movedTo.current.getTime())?.focus();
      movedTo.current = undefined;
    });

    const weekdayNames = useMemo(() => getWeekdayNames(locale), [locale]);
    // The accessible name of a day that carries a reason: its number alone would read as "25, holiday".
    const longDay = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: "full" }), [locale]);

    const baseYear = viewDate.getFullYear();
    const baseMonth = viewDate.getMonth();

    const months = useMemo(() => {
      const result: Array<{ year: number; month: number; days: Array<Date | null> }> = [];
      for (let i = 0; i < numberOfMonths; i++) {
        const d = new Date(baseYear, baseMonth + i, 1);
        const y = d.getFullYear();
        const m = d.getMonth();
        result.push({ year: y, month: m, days: buildMonthDays(y, m) });
      }
      return result;
    }, [baseYear, baseMonth, numberOfMonths]);

    function navigateMonth(delta: number) {
      setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    }

    function navigateYear(delta: number) {
      setViewDate((prev) => new Date(prev.getFullYear() + delta, prev.getMonth(), 1));
    }

    function handleDayClick(date: Date) {
      if (mode === "single") {
        onSelect?.(date);
        return;
      }

      if (mode === "week") {
        const from = startOfWeekFn(date);
        const to = endOfWeekFn(date);
        onSelectRange?.({ from, to });
        return;
      }

      // Range mode
      if (!rangeStart) {
        setRangeStart(date);
        onSelectRange?.({ from: date, to: undefined });
      } else {
        if (date < rangeStart) {
          setRangeStart(date);
          onSelectRange?.({ from: date, to: undefined });
        } else {
          onSelectRange?.({ from: rangeStart, to: date });
          setRangeStart(undefined);
        }
      }
    }

    // A key moves the focus and chooses nothing: a day is chosen by Enter, Space or a press.
    function handleDayKeyDown(event: KeyboardEvent<HTMLButtonElement>, date: Date) {
      if (!DAY_KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // Taken at a bound too: the page or the overlay would scroll under the day otherwise.
      event.preventDefault();
      const next = dayOfKey(event.key, date, minDate, maxDate);
      if (!next) return;
      const shown = dayButtons.current.get(next.getTime());
      if (shown) {
        shown.focus();
        return;
      }
      movedTo.current = next;
      navigateMonth(next < date ? -1 : 1);
    }

    function handleMonthSelect(range: DateRange) {
      onSelectRange?.(range);
    }

    // Determine range highlighting based on mode
    const rangeFrom = (() => {
      if (mode === "range") return selectedRange?.from ?? rangeStart;
      if (mode === "week") return selectedRange?.from;
      return undefined;
    })();
    const rangeTo = (() => {
      if (mode === "range") return selectedRange?.to;
      if (mode === "week") return selectedRange?.to;
      return undefined;
    })();

    const isChosen = (date: Date): boolean =>
      mode === "single"
        ? selected != null && isSameDay(date, selected)
        : isRangeStart(date, rangeFrom)
          || isRangeEnd(date, rangeTo)
          || isInRange(date, rangeFrom, rangeTo)
          || (mode === "week" && selectedRange?.from != null && isSameWeek(date, selectedRange.from));

    // The one day in the Tab order: the day the focus was on, else the chosen one, today, or the first that can be
    // pressed. A new choice takes the place back from a day it does not cover ("Now", a ready-made range).
    const choice = (mode === "single" ? selected : rangeFrom)?.getTime();
    const tabStop = (() => {
      if (mode === "month") return undefined;
      const days = months.flatMap((shown) => shown.days).filter((day): day is Date => day !== null && !isDayOut(day, minDate, maxDate));
      const stood = lastDay && (lastDay.choice === choice || isChosen(lastDay.day)) ? lastDay.day : undefined;
      return (stood && days.find((day) => isSameDay(day, stood)))
        ?? days.find(isChosen)
        ?? days.find((day) => isSameDay(day, today))
        ?? days.find((day) => !dayState?.(day)?.disabled)
        ?? days[0];
    })();

    // Week mode hover range
    const hoverWeekFrom = mode === "week" && hoveredDate ? startOfWeekFn(hoveredDate) : undefined;
    const hoverWeekTo = mode === "week" && hoveredDate ? endOfWeekFn(hoveredDate) : undefined;

    // Month mode: year-only navigation
    const isMonthMode = mode === "month";
    const prevLabel = isMonthMode ? t("date.previousYear") : t("date.previousMonth");
    const nextLabel = isMonthMode ? t("date.nextYear") : t("date.nextMonth");
    const handlePrev = isMonthMode ? () => navigateYear(-1) : () => navigateMonth(-1);
    const handleNext = isMonthMode ? () => navigateYear(1) : () => navigateMonth(1);
    // The way stops where nothing beyond it can be pressed; a view outside the bounds can still come back to them.
    const prevStops = (isMonthMode ? monthsOut(baseYear - 1, 0, 12, minDate, maxDate) : monthsOut(baseYear, baseMonth - 1, 1, minDate, maxDate)) === "before";
    const nextStops = (isMonthMode ? monthsOut(baseYear + 1, 0, 12, minDate, maxDate) : monthsOut(baseYear, baseMonth + numberOfMonths, 1, minDate, maxDate)) === "after";

    // Header label
    const headerLabel = isMonthMode
      ? new Intl.DateTimeFormat(locale, { year: "numeric" }).format(new Date(baseYear, 0, 1))
      : months.map(({ year, month }) =>
          new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(year, month, 1)),
        );

    return (
      <div
        ref={ref}
        className={cn("w-fit", className)}
        {...rest}
        {...slotAttributes(calendarStyle, {})}
      >
        {/* Header */}
        {!hideHeader && (
          <nav
            className="flex items-center justify-between"
            {...slotAttributes(calendarHeaderStyle, {})}
          >
            {!hideNavigation ? (
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center"
                // Not `disabled`: the press that reaches the last month would lose the focus with it.
                aria-disabled={prevStops || undefined}
                onClick={prevStops ? undefined : handlePrev}
                aria-label={prevLabel}
                {...slotAttributes(calendarNavButtonStyle, {})}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : <span />}
            <div className="flex" {...slotAttributes(calendarTitleStyle, {})}>
              {isMonthMode ? (
                <span {...slotAttributes(calendarTitleLabelStyle, {})}>{headerLabel}</span>
              ) : (
                (headerLabel as string[]).map((label, i) => (
                  <span key={i} {...slotAttributes(calendarTitleLabelStyle, {})}>{label}</span>
                ))
              )}
            </div>
            {!hideNavigation ? (
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center"
                aria-disabled={nextStops || undefined}
                onClick={nextStops ? undefined : handleNext}
                aria-label={nextLabel}
                {...slotAttributes(calendarNavButtonStyle, {})}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : <span />}
          </nav>
        )}

        {/* Month mode: sizing row + month grid */}
        {isMonthMode && (
          <div>
            {/* Invisible sizing row — 7 cells matching the day grid to maintain consistent width */}
            <div
              className="grid grid-cols-[repeat(7,minmax(0,2.75rem))] md:grid-cols-[repeat(7,minmax(0,2.25rem))]"
              {...slotAttributes(calendarGridStyle, {})}
            >
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} className="h-0 w-full" aria-hidden="true" />
              ))}
            </div>
            <MonthGrid
              year={baseYear}
              selectedRange={selectedRange}
              onSelectMonth={handleMonthSelect}
              today={today}
              locale={locale}
              minDate={minDate}
              maxDate={maxDate}
            />
          </div>
        )}

        {/* Day grid modes: single, range, week */}
        {!isMonthMode && (
          <div className="flex" {...slotAttributes(calendarMonthsStyle, {})}>
            {months.map(({ year, month, days }) => (
              <div
                key={`${year}-${month}`}
                className="flex-1 min-w-0"
                {...slotAttributes(calendarMonthPanelStyle, { framed: numberOfMonths > 1 })}
              >
                {/* Day-of-week headers */}
                <header
                  className="grid grid-cols-[repeat(7,minmax(0,2.75rem))] md:grid-cols-[repeat(7,minmax(0,2.25rem))]"
                  {...slotAttributes(calendarGridStyle, {})}
                >
                  {weekdayNames.map((day, i) => (
                    <span
                      key={i}
                      className="flex h-9 w-full items-center justify-center md:h-7"
                      {...slotAttributes(calendarWeekdayStyle, {})}
                    >
                      {day}
                    </span>
                  ))}
                </header>

                {/* Day grid */}
                <div
                  className="grid grid-cols-[repeat(7,minmax(0,2.75rem))] md:grid-cols-[repeat(7,minmax(0,2.25rem))]"
                  {...slotAttributes(calendarGridStyle, {})}
                >
                  {days.map((date, i) => {
                    if (!date) {
                      return <span key={`empty-${i}`} className="h-8" />;
                    }

                    const isSelected = mode === "single" && selected ? isSameDay(date, selected) : false;
                    const isToday = isSameDay(date, today);
                    const disabled = isDayOut(date, minDate, maxDate);
                    const state = dayState?.(date);
                    const closed = state?.disabled === true;

                    // Range/week highlighting
                    const useRange = mode === "range" || mode === "week";
                    const inRange = useRange && isInRange(date, rangeFrom, rangeTo);
                    const isStart = useRange && isRangeStart(date, rangeFrom);
                    const isEnd = useRange && isRangeEnd(date, rangeTo);

                    // Week mode hover highlighting
                    const inHoverWeek =
                      mode === "week" &&
                      !selectedRange?.from &&
                      hoverWeekFrom != null &&
                      hoverWeekTo != null &&
                      date >= hoverWeekFrom &&
                      date <= hoverWeekTo;

                    // Week mode: highlight entire selected week
                    const inSelectedWeek =
                      mode === "week" &&
                      selectedRange?.from != null &&
                      isSameWeek(date, selectedRange.from);

                    return (
                      <button
                        key={date.toISOString()}
                        type="button"
                        disabled={disabled}
                        // Not `disabled`: the focus has to reach a closed day for its reason to be read.
                        aria-disabled={closed || undefined}
                        // The chosen days are coloured alone otherwise, which neither a screen reader nor forced colors tells.
                        aria-pressed={isChosen(date) || undefined}
                        aria-current={isToday ? "date" : undefined}
                        // The bare number says neither the weekday nor the month of the day it stands for.
                        aria-label={state ? `${longDay.format(date)}, ${state.reason}` : longDay.format(date)}
                        title={state?.reason}
                        tabIndex={tabStop && isSameDay(date, tabStop) ? 0 : -1}
                        ref={(button) => {
                          if (button) dayButtons.current.set(date.getTime(), button);
                          else dayButtons.current.delete(date.getTime());
                        }}
                        onFocus={() => setLastDay({ day: date, choice })}
                        onClick={closed ? undefined : () => handleDayClick(date)}
                        onKeyDown={(event) => handleDayKeyDown(event, date)}
                        onMouseEnter={mode === "week" ? () => setHoveredDate(date) : undefined}
                        onMouseLeave={mode === "week" ? () => setHoveredDate(undefined) : undefined}
                        className="relative flex h-11 w-full items-center justify-center disabled:pointer-events-none md:h-9"
                        {...slotAttributes(calendarDayStyle, {
                          // A stored day that has been closed since still reads as the chosen one.
                          closed: closed && !isSelected && !isStart && !isEnd,
                          today: isToday,
                          selected: isSelected,
                          inrange: inRange,
                          start: isStart,
                          end: isEnd,
                          weekselected: mode === "week" && inSelectedWeek && !isStart && !isEnd,
                          weekhover: inHoverWeek,
                        })}
                      >
                        {date.getDate()}
                        {state && !closed ? (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2"
                            {...slotAttributes(calendarDayMarkStyle, {})}
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                <CalendarLegend days={days} dayState={dayState} locale={locale} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  },
);

CalendarBase.displayName = "Calendar";

export const Calendar = createSelfResolving("Calendar", CalendarBase);
