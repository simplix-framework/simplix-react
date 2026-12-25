import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useTranslation } from "@simplix-react/i18n/react";

import { CaretDownIcon } from "../../crud/shared/icons";
import { cn } from "../../utils/cn";
import { slotAttributes } from "../../design/slot-style";
import {
  timeMeridiemOptionStyle,
  timeMeridiemStyle,
  timeScrollColumnStyle,
  timeScrollListStyle,
  timeScrollOptionStyle,
  timeSelectColonStyle,
  timeSelectControlStyle,
  timeSelectRowStyle,
  timeSpinnerInputStyle,
  timeSpinnerStepStyle,
  timeSpinnerSteppersStyle,
} from "./time-picker.style";
import {
  clampTimeValue,
  isHourOutOfRange,
  isMinuteOutOfRange,
  padTimeUnit,
  to12Hour,
  to24Hour,
  wrapValue,
  type TimeValue,
} from "../../utils/time-select";
import { fieldMessageStyle } from "../../fields/shared/field-message.style";
import { asciiDigits } from "../../utils/ascii-digits";
import { readTypedHour } from "../../utils/typed-hour";
import { useFocusLeft } from "../../hooks/use-focus-left";
import { useMediaQuery } from "../../hooks/use-media-query";

export type { TimeValue };

// ── TimeSpinnerInput (internal) ──

function TimeSpinnerInput({
  value,
  emptyBase,
  min,
  max,
  onCommit,
  onType,
  refusedId,
  invalid,
  ariaLabel,
  disabled,
  onArrive,
  onOpen,
}: {
  /** Displayed value, or `null` while the control holds no time at all. */
  value: number | null;
  /**
   * Value the spinner steps from while the box is empty: the display value the zero-filled
   * time would show. A press therefore commits a whole time rather than half of one.
   */
  emptyBase: number;
  min: number;
  max: number;
  /** Called with the display value a step reaches. */
  onCommit: (value: number) => void;
  /**
   * Called with the digits typed. The owner reads them and commits what they mean; `"unreadable"`
   * keeps them out of the box, which then holds what it held, and `"partial"` leaves them standing
   * until another digit comes or the box is left.
   */
  onType: (digits: string) => "read" | "partial" | "unreadable";
  /** Id of the sentence that says the last digits were not taken, while it stands. */
  refusedId?: string;
  /** Whether the field's time was refused. */
  invalid?: boolean;
  ariaLabel: string;
  disabled?: boolean;
  /** Called when the box takes the focus, whichever way it came. */
  onArrive?: () => void;
  /**
   * Called when the reader asks for the option list: a press on the box, an arrow key or typing. The
   * focus alone asks for nothing. A form that sends the reader to a refused field focuses its box, and
   * a list that opened there covered the sentence under the field that says why.
   */
  onOpen?: () => void;
}) {
  const [text, setText] = useState(() => (value == null ? "" : padTimeUnit(value)));
  const [editing, setEditing] = useState(false);
  // Digits left standing uncommitted (a lone 0), read as they are once the box is left.
  const partial = useRef<string | undefined>(undefined);

  // While typing, keep the raw digits ("1" must stay "1", not become "01",
  // or a second digit could never be entered). Overwrite only when the value
  // no longer matches the text (it was changed from outside: option list
  // click, spinner, external update) or when not editing. An empty control
  // shows an empty box, and `parseInt("")` is NaN, which matches no value.
  useEffect(() => {
    setText((prev) => {
      if (editing && parseInt(prev, 10) === value) return prev;
      return value == null ? "" : padTimeUnit(value);
    });
  }, [value, editing]);

  const handleTextChange = useCallback(
    (raw: string) => {
      const digits = asciiDigits(raw).replace(/\D/g, "").slice(0, 2);
      partial.current = undefined;
      const read = digits === "" ? "read" : onType(digits);
      if (read === "unreadable") return;
      if (read === "partial") partial.current = digits;
      setText(digits);
    },
    [onType],
  );

  const step = useCallback(
    (delta: number) => {
      // From empty, the first press settles the field where it already sits rather than
      // stepping past it: an empty box reads as the zero-filled time, so stepping would
      // hand back a number nobody chose (hour up landing on 01, minute up on :01). Once a
      // value is held the arrows step normally.
      onCommit(value == null ? emptyBase : wrapValue(value + delta, min, max));
    },
    [value, emptyBase, min, max, onCommit],
  );

  return (
    <div className="flex min-w-0 flex-1 items-stretch">
      <input
        type="text"
        inputMode="numeric"
        // Keep the intrinsic width tiny so the flex layout (not the input's
        // default size) decides the popover width; flex-1 stretches it back.
        size={2}
        value={text}
        aria-label={ariaLabel}
        aria-describedby={refusedId}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onChange={(e) => {
          onOpen?.();
          handleTextChange(e.target.value);
        }}
        onFocus={(e) => {
          setEditing(true);
          e.target.select();
          onArrive?.();
        }}
        onClick={() => onOpen?.()}
        onBlur={() => {
          setEditing(false);
          if (partial.current !== undefined) onType(partial.current.padStart(2, "0"));
          partial.current = undefined;
          setText(value == null ? "" : padTimeUnit(value));
        }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          onOpen?.();
          // Alt+ArrowDown opens the list and leaves the time as it is, as it does on a select.
          if (e.key === "ArrowUp") step(1);
          else if (!e.altKey) step(-1);
        }}
        className="min-w-8 flex-1 disabled:cursor-not-allowed"
        {...slotAttributes(timeSpinnerInputStyle, {})}
      />
      <div className="flex shrink-0 flex-col" {...slotAttributes(timeSpinnerSteppersStyle, {})}>
        <button
          type="button"
          tabIndex={-1}
          aria-label={`${ariaLabel} +`}
          disabled={disabled}
          onClick={() => step(1)}
          className="flex flex-1 items-center justify-center disabled:pointer-events-none"
          {...slotAttributes(timeSpinnerStepStyle, { direction: "increase" })}
        >
          <CaretDownIcon className="h-3 w-3 rotate-180" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={`${ariaLabel} -`}
          disabled={disabled}
          onClick={() => step(-1)}
          className="flex flex-1 items-center justify-center disabled:pointer-events-none"
          {...slotAttributes(timeSpinnerStepStyle, { direction: "decrease" })}
        >
          <CaretDownIcon className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

// ── MeridiemToggle (internal) ──

function MeridiemToggle({
  pm,
  onChange,
  amLabel,
  pmLabel,
  disabled,
}: {
  /** `null` while the control holds no time: neither half is marked. */
  pm: boolean | null;
  onChange: (pm: boolean) => void;
  amLabel: string;
  pmLabel: string;
  disabled?: boolean;
}) {
  return (
    <div
      className="flex shrink-0 items-stretch"
      role="group"
      {...slotAttributes(timeMeridiemStyle, {})}
    >
      <button
        type="button"
        aria-pressed={pm === false}
        disabled={disabled}
        onClick={() => onChange(false)}
        className="whitespace-nowrap disabled:pointer-events-none"
        {...slotAttributes(timeMeridiemOptionStyle, { position: "first", active: pm === false })}
      >
        {amLabel}
      </button>
      <button
        type="button"
        aria-pressed={pm === true}
        disabled={disabled}
        onClick={() => onChange(true)}
        className="whitespace-nowrap disabled:pointer-events-none"
        {...slotAttributes(timeMeridiemOptionStyle, { position: "second", active: pm === true })}
      >
        {pmLabel}
      </button>
    </div>
  );
}

// ── TimeScrollColumn (internal) ──

interface TimeColumnItem {
  value: number;
  label: string;
  disabled: boolean;
}

function TimeScrollColumn({
  items,
  selected,
  onSelect,
  ariaLabel,
  width,
  drop,
  className,
  style,
}: {
  items: TimeColumnItem[];
  /** `null` while the control holds no time: the list opens with nothing marked. */
  selected: number | null;
  onSelect: (value: number) => void;
  ariaLabel: string;
  /** Width of the time input this column belongs to, so the two line up exactly. */
  width?: number;
  /** Which side of the input row the list opens on. */
  drop: "up" | "down";
  className?: string;
  style?: CSSProperties;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const centerOnMount = useRef(true);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLButtonElement>("[data-selected='true']");
    el?.scrollIntoView?.({ block: centerOnMount.current ? "center" : "nearest" });
    centerOnMount.current = false;
  }, [selected]);

  return (
    <div
      className={cn("relative", width == null && "w-14", className)}
      style={{ ...style, ...(width == null ? {} : { width }) }}
      aria-label={ariaLabel}
      {...slotAttributes(timeScrollColumnStyle, { drop })}
    >
      <div
        ref={listRef}
        // A browser puts a scrolling box in the Tab order when nothing in it takes the focus.
        tabIndex={-1}
        className="absolute inset-0 flex flex-col overflow-y-auto"
        {...slotAttributes(timeScrollListStyle, {})}
      >
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            disabled={item.disabled}
            // Out of the Tab order: the box above types and steps every value of the list, so Tab from
            // the minutes goes on to the next field of the form.
            tabIndex={-1}
            // Keep focus on the time input: a blur here would close the list before the click lands.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onSelect(item.value)}
            className="flex h-7 w-full shrink-0 items-center justify-center whitespace-nowrap disabled:pointer-events-none"
            {...slotAttributes(timeScrollOptionStyle, { selected: item.value === selected })}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── TimeSelectControl (internal, shared with DatePicker) ──

/**
 * Props for the {@link TimeSelectControl} building block.
 * Works on a 24-hour (hours, minutes) pair; the owner decides how the
 * committed time is combined with a date (or not). Either half may be
 * `null`, which means the control holds no time at all.
 */
export interface TimeSelectControlProps {
  /** Current hours in 24-hour form (0-23), or `null` when nothing is held. */
  hours: number | null;
  /** Current minutes (0-59), or `null` when nothing is held. */
  minutes: number | null;
  /**
   * Called with the new 24-hour time on every change. Always a whole time: the first action on
   * an empty control fills the half that was not chosen with zero.
   */
  onCommit: (hours24: number, minutes: number) => void;
  /** Use a 12-hour clock with an AM/PM toggle. @defaultValue true */
  hour12?: boolean;
  /** Interval between minute options in the option list. @defaultValue 1 */
  minuteStep?: number;
  /** Disable all inputs and buttons. */
  disabled?: boolean;
  /** Marks hours whose option-list entry should be disabled. */
  isHourDisabled?: (hour24: number) => boolean;
  /** Marks minutes whose option-list entry should be disabled. */
  isMinuteDisabled?: (hour24: number, minute: number) => boolean;
  /** Where the option lists open relative to the input row. @defaultValue "down" */
  dropDirection?: "up" | "down";
  /** Class name for the outer wrapper. */
  className?: string;
  /** Class name merged into the bordered input row (e.g. to change its height). */
  rowClassName?: string;
  /**
   * Id of the element naming this control. The hour/minute boxes are a
   * composite with no single labelable element, so a field label reaches it
   * as the group's name rather than through `htmlFor`.
   */
  "aria-labelledby"?: string;
  /** Ids of what the field says of itself (an error, a help text), read with the group's name. */
  "aria-describedby"?: string;
  /** Whether the time was refused. A group cannot be invalid, so the hour and the minute boxes state it. */
  "aria-invalid"?: boolean;
}

/**
 * Hour/minute spinner input row with an AM/PM toggle whose fields drop
 * scrollable option lists open on a press, an arrow key or typing, and not on
 * the focus alone. Building block for {@link TimePicker} and the `showTime`
 * mode of the date picker.
 */
export function TimeSelectControl({
  hours,
  minutes,
  onCommit,
  hour12 = true,
  minuteStep = 1,
  disabled = false,
  isHourDisabled,
  isMinuteDisabled,
  dropDirection = "down",
  className,
  rowClassName,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": invalid,
}: TimeSelectControlProps) {
  const { t } = useTranslation("simplix/ui");
  const step = Math.max(1, Math.floor(minuteStep));
  // The zero-filled reading of an empty control: what the boxes step from and what a half-made
  // choice is completed with, so every commit carries a whole time. Nothing is displayed from
  // it: the boxes read `hours`/`minutes`, which stay null until the user acts.
  const baseHours = hours ?? 0;
  const baseMinutes = minutes ?? 0;
  const meridiem = to12Hour(baseHours);

  // The option lists sit directly over the time inputs, so each list takes the width
  // of the input part it belongs to: the hour list spans the AM/PM toggle and the hour
  // box, the minute list the minute box. Measured rather than fixed, because the AM/PM
  // labels are locale-dependent and any fixed width would leave a gap in some language.
  // Element state (not refs) because the inputs may live inside a portal that is not
  // mounted yet when a mount effect would otherwise try to read them.
  const [hourInputEl, setHourInputEl] = useState<HTMLDivElement | null>(null);
  const [minuteInputEl, setMinuteInputEl] = useState<HTMLDivElement | null>(null);
  const [columnWidths, setColumnWidths] = useState<{ hour?: number; minute?: number }>({});
  // Which time input is being edited: its option list is the one that drops open.
  const [activeTimeField, setActiveTimeField] = useState<"hour" | "minute" | null>(null);
  // On a phone the floating list covers the very field it belongs to and fights
  // the on-screen keyboard, so the spinner boxes and their steppers are the whole
  // control there — every value stays reachable by typing or stepping.
  const listSuppressed = useMediaQuery("(max-width: 767px)");
  const activateField = useCallback(
    (field: "hour" | "minute") => setActiveTimeField(listSuppressed ? null : field),
    [listSuppressed],
  );
  // The focus opens no list, and a box it arrives at closes the list of the other one.
  const arriveAt = useCallback(
    (field: "hour" | "minute") => setActiveTimeField((open) => (open === field ? open : null)),
    [],
  );

  const wrapperRef = useRef<HTMLDivElement>(null);
  // True while a pointer interaction that started inside the wrapper is ongoing.
  // Dragging the option list's scrollbar blurs the time input (relatedTarget null),
  // and closing on that blur would kill the list mid-scroll — so blur-close is
  // suppressed for inside interactions and outside clicks close the list instead.
  const pointerInsideRef = useRef(false);

  useEffect(() => {
    if (!activeTimeField) return;
    const handleDown = (e: Event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setActiveTimeField(null);
      }
    };
    const handleUp = () => {
      pointerInsideRef.current = false;
    };
    // mousedown listeners in addition to pointerdown: Chrome fires only
    // mousedown (no pointer events) for native scrollbar interactions.
    document.addEventListener("pointerdown", handleDown);
    document.addEventListener("mousedown", handleDown);
    document.addEventListener("pointerup", handleUp);
    document.addEventListener("mouseup", handleUp);
    return () => {
      document.removeEventListener("pointerdown", handleDown);
      document.removeEventListener("mousedown", handleDown);
      document.removeEventListener("pointerup", handleUp);
      document.removeEventListener("mouseup", handleUp);
    };
  }, [activeTimeField]);

  // Escape while a list is open closes that list and nothing else. A dialog or drawer around the
  // control dismisses on Escape from a document capture listener (Radix `useEscapeKeydown`) and
  // skips the dismissal when the event is already default-prevented; a window capture listener
  // runs before it, so the form the control sits in stays open. Propagation is left alone: only
  // the dismissal is withheld.
  useEffect(() => {
    if (!activeTimeField) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setActiveTimeField(null);
    };
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [activeTimeField]);

  useEffect(() => {
    if (!hourInputEl || !minuteInputEl) return;
    const measure = () => setColumnWidths({
      hour: hourInputEl.offsetWidth,
      minute: minuteInputEl.offsetWidth,
    });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(hourInputEl);
    observer.observe(minuteInputEl);
    return () => observer.disconnect();
  }, [hourInputEl, minuteInputEl]);

  const hourItems = useMemo<TimeColumnItem[]>(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        // 12-hour mode lists the full day chronologically: AM 12, AM 1 ... PM 11
        const h12 = to12Hour(i);
        const label = hour12
          ? `${h12.pm ? t("date.pm") : t("date.am")} ${padTimeUnit(h12.hour12)}`
          : padTimeUnit(i);
        return { value: i, label, disabled: isHourDisabled?.(i) ?? false };
      }),
    [hour12, t, isHourDisabled],
  );

  const minuteItems = useMemo<TimeColumnItem[]>(() => {
    const items: TimeColumnItem[] = [];
    for (let m = 0; m < 60; m += step) {
      items.push({
        value: m,
        label: padTimeUnit(m),
        disabled: isMinuteDisabled?.(baseHours, m) ?? false,
      });
    }
    // Keep an off-step current minute visible so the selection mark never disappears
    if (minutes != null && minutes % step !== 0) {
      const idx = items.findIndex((item) => item.value > minutes);
      const current: TimeColumnItem = {
        value: minutes,
        label: padTimeUnit(minutes),
        disabled: isMinuteDisabled?.(baseHours, minutes) ?? false,
      };
      if (idx === -1) items.push(current);
      else items.splice(idx, 0, current);
    }
    return items;
  }, [step, baseHours, minutes, isMinuteDisabled]);

  // The box whose last digits name no hour or minute, which the line under the row says.
  const [refused, setRefused] = useState<"hour" | "minute" | null>(null);
  const refusedId = useId();
  // Tab out of the control closes the list, and what was not taken is the box's to say only while the
  // reader is at the control: both go once the next field holds the focus.
  useFocusLeft(wrapperRef, activeTimeField !== null || refused !== null, () => {
    setActiveTimeField(null);
    setRefused(null);
  });
  // Whether the half of the day beside the hour is only what an empty control reads as: typing "12"
  // commits "1" on the way, and that 1 AM is nobody's choice of the morning.
  const halfUnchosen = useRef(false);

  const commit = useCallback(
    (hours24: number, m: number) => {
      setRefused(null);
      onCommit(hours24, m);
    },
    [onCommit],
  );

  const handleHourCommit = useCallback(
    (displayHour: number) => {
      halfUnchosen.current = false;
      commit(hour12 ? to24Hour(displayHour, meridiem.pm) : displayHour, baseMinutes);
    },
    [commit, hour12, meridiem.pm, baseMinutes],
  );

  const handleHourType = (digits: string) => {
    if (hours == null) halfUnchosen.current = true;
    const read = readTypedHour(digits, { hour12, pm: meridiem.pm, halfChosen: !halfUnchosen.current });
    if (read === "partial") {
      setRefused(null);
      return "partial";
    }
    if (read === "unreadable") {
      setRefused("hour");
      return "unreadable";
    }
    commit(read, baseMinutes);
    return "read";
  };

  const handleMinuteType = (digits: string) => {
    const typed = parseInt(digits, 10);
    if (typed > 59) {
      setRefused("minute");
      return "unreadable";
    }
    commit(baseHours, typed);
    return "read";
  };

  const handleMinuteCommit = useCallback(
    (m: number) => {
      commit(baseHours, m);
    },
    [commit, baseHours],
  );

  const handleMeridiemChange = useCallback(
    (pm: boolean) => {
      halfUnchosen.current = false;
      commit(to24Hour(meridiem.hour12, pm), baseMinutes);
    },
    [commit, meridiem.hour12, baseMinutes],
  );

  const listPositionClass = dropDirection === "up" ? "bottom-full" : "top-full";

  return (
    <div
      ref={wrapperRef}
      role="group"
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      className={cn("relative", className)}
      {...slotAttributes(timeSelectControlStyle, {})}
      onPointerDownCapture={() => {
        pointerInsideRef.current = true;
      }}
      // Chrome fires no pointer events when the native scrollbar is grabbed —
      // only mousedown on the scrollable element — so track that path too.
      onMouseDownCapture={() => {
        pointerInsideRef.current = true;
      }}
      // A click ends the press it came from. The one that opens a list is over before the listeners
      // that wait for its end stand, and would keep the list open over a window that lost the focus.
      onClickCapture={() => {
        pointerInsideRef.current = false;
      }}
      onBlur={(e) => {
        // Here the focus goes to no element, as when the window loses it; useFocusLeft hears the rest.
        // A blur of a pointer interaction inside the wrapper (option click, scrollbar drag) keeps the
        // list: a press outside closes it through the document listener.
        if (e.relatedTarget !== null) return;
        setRefused(null);
        if (!pointerInsideRef.current) setActiveTimeField(null);
      }}
    >
      <div
        className={cn("flex h-8 items-stretch overflow-hidden", rowClassName)}
        {...slotAttributes(timeSelectRowStyle, { disabled })}
      >
        {/* grow (flex-basis auto), not flex-1: preserving each part's intrinsic
            width and splitting only the leftover keeps the two inputs equal. */}
        <div ref={setHourInputEl} className="flex min-w-0 grow items-stretch">
          {hour12 && (
            <MeridiemToggle
              pm={hours == null ? null : meridiem.pm}
              onChange={handleMeridiemChange}
              amLabel={t("date.am")}
              pmLabel={t("date.pm")}
              disabled={disabled}
            />
          )}
          <TimeSpinnerInput
            value={hours == null ? null : hour12 ? meridiem.hour12 : hours}
            emptyBase={hour12 ? meridiem.hour12 : baseHours}
            min={hour12 ? 1 : 0}
            max={hour12 ? 12 : 23}
            onCommit={handleHourCommit}
            onType={handleHourType}
            refusedId={refused === "hour" ? refusedId : undefined}
            invalid={invalid}
            ariaLabel={t("date.hour")}
            disabled={disabled}
            onArrive={() => arriveAt("hour")}
            onOpen={() => activateField("hour")}
          />
        </div>
        <div ref={setMinuteInputEl} className="flex min-w-0 grow items-stretch">
          <span
            className="flex shrink-0 items-center"
            {...slotAttributes(timeSelectColonStyle, {})}
          >
            :
          </span>
          <TimeSpinnerInput
            value={minutes}
            emptyBase={baseMinutes}
            min={0}
            max={59}
            onCommit={handleMinuteCommit}
            onType={handleMinuteType}
            refusedId={refused === "minute" ? refusedId : undefined}
            invalid={invalid}
            ariaLabel={t("date.minute")}
            disabled={disabled}
            onArrive={() => arriveAt("minute")}
            onOpen={() => activateField("minute")}
          />
        </div>
      </div>
      {/* The digits a box did not take leave it as it was, so the control says that they were not taken. */}
      <p id={refusedId} role="status" className="empty:hidden" {...slotAttributes(fieldMessageStyle, { variant: "error" })}>
        {refused ? t(refused === "hour" ? "date.hourUnreadable" : "date.minuteUnreadable") : null}
      </p>
      {activeTimeField === "hour" && (
        <TimeScrollColumn
          items={hourItems}
          selected={hours}
          onSelect={(h) => {
            halfUnchosen.current = false;
            commit(h, baseMinutes);
          }}
          ariaLabel={t("date.hour")}
          width={columnWidths.hour}
          drop={dropDirection}
          className={cn("absolute left-0 z-10 h-56", listPositionClass)}
        />
      )}
      {activeTimeField === "minute" && (
        <TimeScrollColumn
          items={minuteItems}
          selected={minutes}
          onSelect={(m) => commit(baseHours, m)}
          ariaLabel={t("date.minute")}
          width={columnWidths.minute}
          drop={dropDirection}
          className={cn("absolute z-10 h-56", listPositionClass)}
          style={{ left: columnWidths.hour }}
        />
      )}
    </div>
  );
}

// ── TimePicker ──

/** Props for the {@link TimePicker} component. */
export interface TimePickerProps {
  /** Currently selected time of day. Without one the hour and minute boxes stand empty. */
  value: TimeValue | null | undefined;
  /** Called with the new time on every change. */
  onChange: (value: TimeValue) => void;
  /** Use a 12-hour clock with an AM/PM toggle. Set to `false` for a 24-hour clock. @defaultValue true */
  hour12?: boolean;
  /** Interval between minute options in the option list. Direct input and the spinner still accept any minute. @defaultValue 1 */
  minuteStep?: number;
  /** Earliest selectable time. Out-of-range options are disabled and commits are clamped. */
  minTime?: TimeValue;
  /** Latest selectable time. Out-of-range options are disabled and commits are clamped. */
  maxTime?: TimeValue;
  /** Disable the picker. */
  disabled?: boolean;
  /** Additional class name for the wrapper. */
  className?: string;
  /** Id of the element naming this picker; see {@link TimeSelectControlProps}. */
  "aria-labelledby"?: string;
  /** Ids of what the field says of itself (an error, a help text), read with the group's name. */
  "aria-describedby"?: string;
  /** Whether the time was refused. A group cannot be invalid, so the hour and the minute boxes state it. */
  "aria-invalid"?: boolean;
}

/**
 * Standalone time-of-day input: hour/minute spinner boxes with an AM/PM
 * toggle, where a press on a box, an arrow key or typing drops a scrollable option list open.
 * The focus alone opens none, so a field the reader is sent to shows what is said under it.
 * Shares its UI with the date picker's `showTime` mode.
 *
 * Without a value the boxes are empty and neither half of the day is marked: a number is drawn
 * only when a time is held. The first action (a typed digit, a step, AM or PM) commits a whole
 * time, the half that was not chosen filled with zero.
 *
 * On the 12-hour clock a typed 13 to 23 is that hour of the afternoon and 0 is midnight; 12 typed
 * while nobody has chosen AM or PM is noon. A number no clock shows is not taken, and a line under
 * the boxes says so.
 *
 * @example
 * ```tsx
 * <TimePicker value={time} onChange={setTime} minuteStep={5} />
 * ```
 */
export function TimePicker({
  value,
  onChange,
  hour12 = true,
  minuteStep = 1,
  minTime,
  maxTime,
  disabled = false,
  className,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": invalid,
}: TimePickerProps) {
  const handleCommit = useCallback(
    (hours24: number, minutes: number) => {
      onChange(clampTimeValue({ hours: hours24, minutes }, minTime, maxTime));
    },
    [onChange, minTime, maxTime],
  );

  const hourDisabled = useCallback(
    (hour24: number) => isHourOutOfRange(hour24, minTime, maxTime),
    [minTime, maxTime],
  );

  const minuteDisabled = useCallback(
    (hour24: number, minute: number) => isMinuteOutOfRange(hour24, minute, minTime, maxTime),
    [minTime, maxTime],
  );

  return (
    <TimeSelectControl
      hours={value?.hours ?? null}
      minutes={value?.minutes ?? null}
      onCommit={handleCommit}
      hour12={hour12}
      minuteStep={minuteStep}
      disabled={disabled}
      isHourDisabled={hourDisabled}
      isMinuteDisabled={minuteDisabled}
      dropDirection="down"
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-invalid={invalid}
      // The control fills its column as every other form control does, and shrinks with a
      // narrow column: the hour and minute boxes give up width before the column overflows.
      className={className}
      // Match the height of Input and the other form controls
      rowClassName="h-9"
    />
  );
}
