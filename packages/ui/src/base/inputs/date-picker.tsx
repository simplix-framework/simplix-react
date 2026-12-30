import { useCallback, useId, useMemo, useState } from "react";
import { useTranslation } from "@simplix-react/i18n/react";

import { Calendar, focusCalendarDay, type CalendarDayState } from "../controls";
import { useDefaultDisplayZone, useToday } from "../../crud/shared/display-zone-context";
import { CalendarDotIcon, XIcon } from "../../crud/shared/icons";
import { ResponsivePopover } from "../overlay/responsive-popover";
import { MonthYearSelect } from "./month-year-select";
import { TimeSelectControl } from "./time-picker";
import { cn } from "../../utils/cn";
import { describedByIds } from "../../utils/described-by";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import {
  datePickerActionStyle,
  datePickerActionsStyle,
  datePickerClearStyle,
  datePickerFooterStyle,
  datePickerHeaderStyle,
  datePickerLabelStyle,
  datePickerNavButtonStyle,
  datePickerNavStyle,
  datePickerPanelStyle,
  datePickerSelectsStyle,
  datePickerStyle,
  datePickerTriggerStyle,
  datePickerZoneStyle,
  datePickerCalendarStyle,
} from "./date-picker.style";
import { fieldMessageStyle } from "../../fields/shared/field-message.style";
import {
  formatDateMedium,
  formatDateTime,
  generateYears,
  getMonthNames,
  isYearFirstLocale,
  toBcp47,
} from "../../utils/format-date";
import {
  clampToRange,
  isHourDisabled,
  isMinuteDisabled,
  withTime,
} from "../../utils/time-select";
import { monthsOut, monthWithin } from "../../utils/calendar-bounds";
import { isSameDay, startOfDay } from "../../utils/date-math";
import { decodeInstant } from "../../utils/rfc3339-date";

/** Whether two dates stand in one minute, the finest a time is picked in. */
function isSameMinute(a: Date, b: Date): boolean {
  return Math.floor(a.getTime() / 60_000) === Math.floor(b.getTime() / 60_000);
}

/** The bound a date lies past, and on which side; nothing within the range and in the very minute of a bound. */
function pastBound(date: Date, minDate: Date | undefined, maxDate: Date | undefined): { side: "before" | "after"; bound: Date } | undefined {
  if (minDate && date < minDate && !isSameMinute(date, minDate)) return { side: "before", bound: minDate };
  if (maxDate && date > maxDate && !isSameMinute(date, maxDate)) return { side: "after", bound: maxDate };
  return undefined;
}

// ── DatePicker ──

/** Props for the {@link DatePicker} component. */
export interface DatePickerProps {
  /**
   * Id placed on the trigger button so an enclosing field label can point its
   * `htmlFor` at it — without it the label names nothing.
   */
  id?: string;
  /**
   * The id of the element that names the field: the trigger is then read as that name and what is chosen.
   * With {@link DatePickerProps.id} and a `<label htmlFor>` alone, what is chosen is read as the trigger's description,
   * since the label's text stands in place of the trigger's own.
   */
  "aria-labelledby"?: string;
  /** Ids of what the field says of itself (an error, a help text), read after what is chosen. */
  "aria-describedby"?: string;
  /** Whether what the field holds was refused, which the trigger states beside the sentence that says why. */
  "aria-invalid"?: boolean;
  /**
   * What the button that empties the field is called ("Clear Visit date"). Left out it reads "Clear", which names no field
   * in a form of several.
   */
  clearLabel?: string;
  /** Currently selected date. */
  value: Date | undefined;
  /** Called when the date changes. */
  onChange: (date: Date | undefined) => void;
  /** Placeholder text when no date is selected. */
  placeholder?: string;
  /** Short locale code (e.g. `"ko"`, `"en"`, `"ja"`). Defaults to current i18n language. */
  locale?: string;
  /** Start year for the year dropdown. @defaultValue current year - 10 */
  startYear?: number;
  /** End year for the year dropdown. @defaultValue current year + 10 */
  endYear?: number;
  /** Reverse year order in dropdown. */
  reverseYears?: boolean;
  /** Earliest selectable date; the way to the months before it stops at its own. When it carries a time of day, hour/minute options outside the range are disabled. */
  minDate?: Date;
  /** Latest selectable date; the way to the months after it stops at its own. When it carries a time of day, hour/minute options outside the range are disabled. */
  maxDate?: Date;
  /**
   * The days that cannot be picked and the days to mark, each with its reason (see `dayState` of
   * `Calendar`). Asked with the day at its local midnight, in the display zone when one is set.
   */
  dayState?: (date: Date) => CalendarDayState | undefined;
  /** Show clear button when a value is selected. @defaultValue true */
  clearable?: boolean;
  /** Disable the picker. */
  disabled?: boolean;
  /** Additional class name for the trigger button. */
  className?: string;
  /**
   * Draw the field as the middle segment of a button group, at the group's size.
   * Set by {@link DateNavigator}; leave unset elsewhere.
   */
  joined?: "sm" | "default";
  /**
   * Show time selection: an hour/minute spinner input row under the calendar.
   * A press on the hour or minute box, an arrow key or typing drops a scrollable option list open.
   * @defaultValue false
   */
  showTime?: boolean;
  /**
   * Use a 12-hour clock with an AM/PM toggle. Set to `false` for a 24-hour
   * clock (the toggle is hidden and the hour list shows 0-23).
   * Only applies when {@link DatePickerProps.showTime} is enabled.
   * @defaultValue true
   */
  hour12?: boolean;
  /**
   * Interval between minute options in the option list. Direct input and
   * the spinner still accept any minute.
   * Only applies when {@link DatePickerProps.showTime} is enabled.
   * @defaultValue 1
   */
  minuteStep?: number;
  /**
   * IANA display timezone. When set, the picker treats its value's local fields
   * as this zone's wall clock and renders a zone label; `Now` and the default
   * view month use this zone's clock.
   *
   * @remarks
   * The incoming `value` must be a FLOATING `Date` whose local fields are the
   * display-zone wall clock (produced by the parent via `decodeInstant`). When
   * `displayZone` is set, `minDate`/`maxDate` should likewise be passed as
   * floating Dates in the same zone (or left undefined); mixing a floating value
   * with a true-instant bound compares misaligned clocks.
   */
  displayZone?: string;
  /** Optional label shown under the calendar, e.g. "Site time · Asia/Seoul". Defaults to the IANA id. */
  displayZoneLabel?: React.ReactNode;
  /**
   * Opens the calendar under the field on a phone too, as on a wide window, where it otherwise opens
   * as a dialog. For a field that stands inside a popover of its own (the time range's from and to).
   */
  popoverOnPhone?: boolean;
  /**
   * Whether the calendar is open, for a caller that closes it itself: a screen whose back closes the
   * calendar. The caller keeps what {@link DatePickerProps.onOpenChange} says, since the press that opens
   * the calendar is what sets the month it opens on and begins the draft of a time. Left out, the picker
   * holds it.
   */
  open?: boolean;
  /** Called with every opening and closing the reader asks for, whoever holds {@link DatePickerProps.open}. */
  onOpenChange?: (open: boolean) => void;
}

/**
 * Standalone date picker with a popover calendar and month/year dropdowns.
 *
 * A day alone is chosen by the press: it reaches {@link DatePickerProps.onChange} and the calendar
 * closes. The day already chosen closes it and calls nothing. The calendar opens on the chosen day, or
 * on today: the arrow keys, Home, End, PageUp and PageDown move between the days, and Enter or Space
 * chooses. Close, Escape and an outside click leave the field as it is.
 *
 * With {@link DatePickerProps.showTime} it also renders an hour/minute spinner input row (with AM/PM
 * toggle) whose boxes drop a scrollable option list open on a press, an arrow key or typing. The
 * calendar and the time then edit a pending draft: it reaches {@link DatePickerProps.onChange} only
 * when the user presses Select, and Close, Escape or an outside click discards it.
 *
 * The trigger's clear button clears the field immediately.
 *
 * @example
 * ```tsx
 * <DatePicker value={date} onChange={setDate} locale="ko" showTime />
 * ```
 */
export function DatePicker({
  id,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": invalid,
  clearLabel,
  value,
  onChange,
  placeholder,
  locale: localeProp,
  startYear = new Date().getFullYear() - 10,
  endYear = new Date().getFullYear() + 10,
  reverseYears = false,
  minDate,
  maxDate,
  dayState,
  clearable = true,
  disabled = false,
  className,
  joined,
  showTime = false,
  hour12 = true,
  minuteStep = 1,
  displayZone,
  displayZoneLabel,
  popoverOnPhone = false,
  open: openGiven,
  onOpenChange,
}: DatePickerProps) {
  const { t, locale: currentLocale } = useTranslation("simplix/ui");
  const locale = localeProp ?? currentLocale;
  const bcp47 = toBcp47(locale);
  const yearFirst = isYearFirstLocale(locale);
  const defaultPlaceholder = placeholder ?? t(showTime ? "date.pickDateTime" : "date.pickDate");
  const valueId = useId();

  // Whose day is today. A day alone belongs to no zone, so it is the application's; a day with a time
  // and no zone of its own stands in the browser's clock, as its value does.
  const defaultZone = useDefaultDisplayZone();
  const today = useToday(displayZone ?? (showTime ? undefined : defaultZone));
  // "Now", as the clock of the value shows it: a floating moment in the display zone.
  const clockNow = useCallback(
    () => clampToRange((displayZone && decodeInstant(new Date(), displayZone)) || new Date(), minDate, maxDate),
    [displayZone, minDate, maxDate],
  );

  const isClosed = useCallback((date: Date) => dayState?.(startOfDay(date))?.disabled === true, [dayState]);

  // Draft pre-selected when the field has no value: today, floored to the start
  // of the day and clamped into [minDate, maxDate]. Display-zone aware. A closed day is offered as no
  // draft: Select would hand over a day the reader cannot press.
  const defaultDraft = useCallback(() => {
    const day = clampToRange(today, minDate, maxDate);
    return isClosed(day) ? undefined : day;
  }, [today, minDate, maxDate, isClosed]);

  const [openHeld, setOpenHeld] = useState(false);
  const open = openGiven ?? openHeld;
  const setOpen = useCallback(
    (next: boolean) => {
      setOpenHeld(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );
  // With a time, the draft holds the pending selection inside the popover: it is copied to the field
  // (via onChange) only when the user presses Select, and closing in any other way discards it. A day
  // alone has no draft, since its press is the choice.
  const [draft, setDraft] = useState<Date | undefined>(value);
  const [viewMonth, setViewMonth] = useState<Date>(value ?? today);
  const [hours, setHours] = useState(() => value?.getHours() ?? 0);
  const [minutes, setMinutes] = useState(() => value?.getMinutes() ?? 0);

  // Reset the draft to the committed value each time the popover opens, so a
  // previously abandoned edit never leaks into the next session.
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) {
        // With no committed value, the calendar opens on today's month. With a time today is pre-selected
        // as well, so Select is enabled at once.
        const initialDraft = value ?? defaultDraft();
        const initialTime = value ?? (initialDraft && clampToRange(withTime(initialDraft, 0, 0), minDate, maxDate));
        setDraft(initialDraft);
        setHours(initialTime?.getHours() ?? 0);
        setMinutes(initialTime?.getMinutes() ?? 0);
        setViewMonth(initialDraft ?? clampToRange(today, minDate, maxDate));
      }
      setOpen(next);
    },
    [value, defaultDraft, today, minDate, maxDate, setOpen],
  );

  // The calendar compares day cells at midnight, so a minDate carrying a time
  // of day would disable its own day. Floor it for day-level comparison.
  const calendarMinDate = useMemo(() => {
    if (!showTime || !minDate) return minDate;
    const d = new Date(minDate);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [showTime, minDate]);

  const years = useMemo(() => generateYears(startYear, endYear, reverseYears), [startYear, endYear, reverseYears]);
  const monthNames = useMemo(() => getMonthNames(locale), [locale]);

  const yearOptions = useMemo(
    () => years.map((y) => ({ value: y.toString(), label: y.toString(), disabled: monthsOut(y, 0, 12, calendarMinDate, maxDate) !== undefined })),
    [years, calendarMinDate, maxDate],
  );

  const viewYear = viewMonth.getFullYear();
  const monthOptions = useMemo(
    () => monthNames.map((name, i) => ({ value: i.toString(), label: name, disabled: monthsOut(viewYear, i, 1, calendarMinDate, maxDate) !== undefined })),
    [monthNames, viewYear, calendarMinDate, maxDate],
  );
  // The way stops where no day beyond it can be pressed.
  const prevStops = monthsOut(viewYear, viewMonth.getMonth() - 1, 1, calendarMinDate, maxDate) === "before";
  const nextStops = monthsOut(viewYear, viewMonth.getMonth() + 1, 1, calendarMinDate, maxDate) === "after";

  const handlePrevMonth = useCallback(() => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }, []);

  const handleNextMonth = useCallback(() => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }, []);

  // A year whose bound cuts the month on screen opens on the nearest month that holds a day to press.
  const handleYearChange = useCallback((year: string) => {
    setViewMonth((prev) => monthWithin(parseInt(year), prev.getMonth(), calendarMinDate, maxDate));
  }, [calendarMinDate, maxDate]);

  const handleMonthChange = useCallback((monthIndex: string) => {
    setViewMonth((prev) => new Date(prev.getFullYear(), parseInt(monthIndex), 1));
  }, []);

  const handleSelect = useCallback(
    (date: Date) => {
      if (showTime) {
        // Stage the pick: its time is still to be judged, and Select hands both over. A time the picked day does not
        // take gives way to its nearest one at once, where the reader sees it before pressing Select.
        const near = clampToRange(withTime(date, hours, minutes), minDate, maxDate);
        setDraft(date);
        setHours(near.getHours());
        setMinutes(near.getMinutes());
        return;
      }
      if (!value || !isSameDay(date, value)) onChange(date);
      setOpen(false);
    },
    [showTime, hours, minutes, minDate, maxDate, value, onChange, setOpen],
  );

  const commitTime = useCallback((h24: number, m: number) => {
    setHours(h24);
    setMinutes(m);
  }, []);

  const handleNow = useCallback(() => {
    const now = clockNow();
    now.setSeconds(0, 0);
    setViewMonth(now);
    setDraft(now);
    setHours(now.getHours());
    setMinutes(now.getMinutes());
  }, [clockNow]);

  // A typed time past a bound is not replaced behind the reader's back: the line under the time says the bound, and
  // Select waits. The time stored already is kept, as its day is.
  const staged = showTime && draft ? withTime(draft, hours, minutes) : undefined;
  const past = staged && !(value && isSameMinute(staged, value)) ? pastBound(staged, minDate, maxDate) : undefined;
  const pastId = useId();

  // Commit the draft of a day and a time to the field and close.
  const handleCommit = useCallback(() => {
    if (!draft) {
      setOpen(false);
      return;
    }
    onChange(clampToRange(withTime(draft, hours, minutes), minDate, maxDate));
    setOpen(false);
  }, [draft, hours, minutes, minDate, maxDate, onChange, setOpen]);

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onChange(undefined);
    },
    [onChange],
  );

  const hourDisabledInDay = useCallback(
    (hour24: number) => (draft ? isHourDisabled(draft, hour24, minDate, maxDate) : false),
    [draft, minDate, maxDate],
  );

  const minuteDisabledInDay = useCallback(
    (hour24: number, minute: number) =>
      draft ? isMinuteDisabled(draft, hour24, minute, minDate, maxDate) : false,
    [draft, minDate, maxDate],
  );

  const YearSelect = (
    <MonthYearSelect
      value={viewMonth.getFullYear().toString()}
      label={t("date.selectYear")}
      options={yearOptions}
      onChange={handleYearChange}
      className="w-auto min-w-19"
    />
  );

  const MonthSelect = (
    <MonthYearSelect
      value={viewMonth.getMonth().toString()}
      label={t("date.selectMonth")}
      options={monthOptions}
      onChange={handleMonthChange}
      className="w-auto min-w-17"
    />
  );

  const isClearable = clearable && value !== undefined && value !== null && !disabled;

  // The clear affordance overlays the trigger instead of sitting inside it: a control nested in a
  // control leaves the keyboard and assistive technology to guess which of the two a press belongs
  // to, and the guesses disagree.
  return (
    <span
      className={cn("relative inline-flex w-full items-center", className)}
      {...slotAttributes(datePickerStyle, { joined })}
    >
    <ResponsivePopover
      popoverOnPhone={popoverOnPhone}
      open={open}
      onOpenChange={handleOpenChange}
      title={defaultPlaceholder}
      onOpenAutoFocus={focusCalendarDay}
      trigger={
        <button
          id={id}
          type="button"
          aria-labelledby={ariaLabelledBy ? `${ariaLabelledBy} ${valueId}` : undefined}
          aria-describedby={describedByIds(id && !ariaLabelledBy && value ? valueId : undefined, ariaDescribedBy)}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          data-empty={!value}
          className={cn(
            // `h-8`, which is what `Input`, `SelectTrigger`, `NumberInput` and the time
            // picker are. A row of fields reads as one row only if they are one height, and
            // four pixels is enough to see and not enough to name.
            "inline-flex h-8 w-full items-center justify-start disabled:cursor-not-allowed",
          )}
          {...slotAttributes(datePickerTriggerStyle, { clearable: isClearable })}
        >
          <CalendarDotIcon className="h-4 w-4 shrink-0" />
          <span id={valueId} className="flex-1 truncate" {...slotAttributes(datePickerLabelStyle, {})}>
            {value
              ? showTime
                ? formatDateTime(value, bcp47)
                : formatDateMedium(value, bcp47)
              : defaultPlaceholder}
          </span>
        </button>
      }
    >
      <div {...slotAttributes(datePickerPanelStyle, {})}>
          {/* Header: month/year navigation + optional time inputs */}
          <div className="flex items-center" {...slotAttributes(datePickerHeaderStyle, {})}>
            <div
              className="flex flex-1 items-center justify-between"
              {...slotAttributes(datePickerNavStyle, {})}
            >
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center"
                {...slotAttributes(datePickerNavButtonStyle, {})}
                // Not `disabled`: the press that reaches the last month would lose the focus with it.
                aria-disabled={prevStops || undefined}
                onClick={prevStops ? undefined : handlePrevMonth}
                aria-label={t("date.previousMonth")}
              >
                <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
                  <path d="M8.84182 3.13514C9.04327 3.32401 9.05348 3.64042 8.86462 3.84188L5.43521 7.49991L8.86462 11.1579C9.05348 11.3594 9.04327 11.6758 8.84182 11.8647C8.64036 12.0535 8.32394 12.0433 8.13508 11.8419L4.38508 7.84188C4.20477 7.64955 4.20477 7.35027 4.38508 7.15794L8.13508 3.15794C8.32394 2.95648 8.64036 2.94628 8.84182 3.13514Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
                </svg>
              </button>
              <div className="flex items-center" {...slotAttributes(datePickerSelectsStyle, {})}>
                {yearFirst ? (
                  <>{YearSelect}{MonthSelect}</>
                ) : (
                  <>{MonthSelect}{YearSelect}</>
                )}
              </div>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center"
                {...slotAttributes(datePickerNavButtonStyle, {})}
                aria-disabled={nextStops || undefined}
                onClick={nextStops ? undefined : handleNextMonth}
                aria-label={t("date.nextMonth")}
              >
                <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
                  <path d="M6.1584 3.13508C6.35985 2.94621 6.67627 2.95642 6.86514 3.15788L10.6151 7.15788C10.7954 7.3502 10.7954 7.64949 10.6151 7.84182L6.86514 11.8418C6.67627 12.0433 6.35985 12.0535 6.1584 11.8646C5.95694 11.6757 5.94673 11.3593 6.1356 11.1579L9.56501 7.49985L6.1356 3.84182C5.94673 3.64036 5.95694 3.32394 6.1584 3.13508Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
          {/* Calendar (header hidden: we provide our own) */}
          <Calendar
            mode="single"
            selected={showTime ? draft : value}
            onSelect={handleSelect}
            month={viewMonth}
            onMonthChange={setViewMonth}
            today={today}
            minDate={calendarMinDate}
            maxDate={maxDate}
            dayState={dayState}
            locale={bcp47}
            hideHeader
            {...partAttributes(datePickerCalendarStyle, {})}
          />
          {/* Time input under the calendar; focusing hour or minute drops its option list open.
              The lists drop UP over the calendar: the popover ends right below the time
              input, so opening downward would escape the popover and the viewport. */}
          {showTime && (
            <TimeSelectControl
              hours={hours}
              minutes={minutes}
              onCommit={commitTime}
              hour12={hour12}
              minuteStep={minuteStep}
              isHourDisabled={hourDisabledInDay}
              isMinuteDisabled={minuteDisabledInDay}
              dropDirection="up"
              aria-describedby={past ? pastId : undefined}
              aria-invalid={past ? true : undefined}
            />
          )}
          {showTime && (
            <p id={pastId} role="status" className="empty:hidden" {...slotAttributes(fieldMessageStyle, { variant: "error" })}>
              {past ? t(past.side === "before" ? "date.notBefore" : "date.notAfter", { at: formatDateTime(past.bound, bcp47) }) : null}
            </p>
          )}
          {displayZone && (
            <div {...slotAttributes(datePickerZoneStyle, {})}>{displayZoneLabel ?? displayZone}</div>
          )}
          {/* Footer: Close, and with a time Now and Select (commit) */}
          <div
            className="flex items-center justify-between"
            {...slotAttributes(datePickerFooterStyle, {})}
          >
            <div>
              {showTime && (
                <button
                  type="button"
                  onClick={handleNow}
                  disabled={isClosed(clockNow())}
                  className="inline-flex h-7 items-center disabled:cursor-not-allowed"
                  {...slotAttributes(datePickerActionStyle, { kind: "now" })}
                >
                  {t("date.now")}
                </button>
              )}
            </div>
            <div className="flex items-center" {...slotAttributes(datePickerActionsStyle, {})}>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-7 items-center"
                {...slotAttributes(datePickerActionStyle, { kind: "close" })}
              >
                {t("common.close")}
              </button>
              {showTime && (
                <button
                  type="button"
                  onClick={handleCommit}
                  // The day already stored is kept even where it was closed since: the reader may be changing its time alone.
                  disabled={!draft || past !== undefined || (isClosed(draft) && !(value && isSameDay(draft, value)))}
                  className="inline-flex h-7 items-center disabled:cursor-not-allowed"
                  {...slotAttributes(datePickerActionStyle, { kind: "select" })}
                >
                  {t("common.select")}
                </button>
              )}
            </div>
          </div>
        </div>
    </ResponsivePopover>
      {isClearable && (
        <button
          type="button"
          aria-label={clearLabel ?? t("common.clear")}
          onClick={handleClear}
          className="absolute right-2"
          {...slotAttributes(datePickerClearStyle, {})}
        >
          <XIcon className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
  );
}
