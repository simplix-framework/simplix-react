import { useCallback } from "react";

import type { TimeValue } from "../time-select";

import { timeAtOrAfter, timePlusHours, zoneDayOf, zoneInstantAt, zoneTimeOf } from "./zone-time";

/** The inputs a window inside one day is edited through, with their setters. */
export interface SingleDayWindow {
  /** The zone-local `yyyy-MM-dd` of the window, or null while unset. */
  readonly day: string | null;
  readonly startTime: TimeValue | null;
  readonly endTime: TimeValue | null;
  readonly setDay: (day: string) => void;
  readonly setStartTime: (time: TimeValue | null) => void;
  readonly setEndTime: (time: TimeValue | null) => void;
}

/** What {@link useSingleDayWindow} edits. */
export interface UseSingleDayWindowOptions {
  /** The IANA zone the window's wall clock is anchored to (the site's). */
  readonly zone: string;
  /** The start instant held now (RFC 3339). */
  readonly startAt: string | null | undefined;
  /** The end instant held now (RFC 3339). */
  readonly endAt: string | null | undefined;
  /** Receives both instants composed again; an empty string is an unset end. */
  readonly onChange: (next: { startAt: string; endAt: string }) => void;
  /** Hours the end trails a freshly picked start by. @defaultValue 1 */
  readonly defaultDurationHours?: number;
  /** The start time given when the day is picked first. @defaultValue 09:00 */
  readonly defaultStartTime?: TimeValue;
}

const NINE: TimeValue = { hours: 9, minutes: 0 };

/**
 * The state of a window confined to one zone-local day: one date and two times of day, composed
 * into a pair of instants at every edit.
 *
 * @remarks
 * The day is picked once and both ends read it, so no edit moves the pair across midnight.
 * Picking the day gives both times a value, so a picker never shows a time the form would not
 * send. A freshly picked start moves the end `defaultDurationHours` behind it; an end the
 * operator moved stays where it is and gives way only when the start would pass it.
 *
 * @param options the zone, the instants held and where the edited pair goes
 * @returns the day, the two times and their setters
 */
export function useSingleDayWindow({
  zone,
  startAt,
  endAt,
  onChange,
  defaultDurationHours = 1,
  defaultStartTime = NINE,
}: UseSingleDayWindowOptions): SingleDayWindow {
  const day = zoneDayOf(zone, startAt) ?? zoneDayOf(zone, endAt);
  const startTime = zoneTimeOf(zone, startAt);
  const endTime = zoneTimeOf(zone, endAt);

  const emit = useCallback(
    (nextDay: string | null, start: TimeValue | null, end: TimeValue | null) => {
      onChange({
        startAt: zoneInstantAt(zone, nextDay, start) ?? "",
        endAt: zoneInstantAt(zone, nextDay, end) ?? "",
      });
    },
    [zone, onChange],
  );

  const setDay = useCallback(
    (nextDay: string) => {
      // The window is stored as two instants, so a day without times cannot be held. Both ends
      // get a time here, so what the operator reads is what is saved.
      const start = startTime ?? defaultStartTime;
      const end = endTime ?? timePlusHours(start, defaultDurationHours);
      emit(nextDay, start, end);
    },
    [emit, startTime, endTime, defaultStartTime, defaultDurationHours],
  );

  const setStartTime = useCallback(
    (time: TimeValue | null) => {
      if (!time) {
        emit(day, null, endTime);
        return;
      }
      const nextEnd = !endTime || timeAtOrAfter(time, endTime) ? timePlusHours(time, defaultDurationHours) : endTime;
      emit(day, time, nextEnd);
    },
    [emit, day, endTime, defaultDurationHours],
  );

  const setEndTime = useCallback((time: TimeValue | null) => emit(day, startTime, time), [emit, day, startTime]);

  return { day, startTime, endTime, setDay, setStartTime, setEndTime };
}
