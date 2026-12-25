/** Whether a day (at its local midnight) lies outside the bounds of a calendar. */
export function isDayOut(day: Date, minDate?: Date, maxDate?: Date): boolean {
  return Boolean((minDate && day < minDate) || (maxDate && day > maxDate));
}

/**
 * The side of the bounds a month, or a run of months, lies wholly on: no day of it can be pressed.
 * `undefined` where one can.
 *
 * @param year the year the run begins in
 * @param month the month it begins with, counted from 0; one before or after the year is taken as it falls
 * @param count how many months it runs: 12 from January is a year
 */
export function monthsOut(year: number, month: number, count: number, minDate?: Date, maxDate?: Date): "before" | "after" | undefined {
  if (minDate && new Date(year, month + count, 0) < minDate) return "before";
  if (maxDate && new Date(year, month, 1) > maxDate) return "after";
  return undefined;
}

/** The first day of a month, moved to the nearest month that holds a day inside the bounds. */
export function monthWithin(year: number, month: number, minDate?: Date, maxDate?: Date): Date {
  const out = monthsOut(year, month, 1, minDate, maxDate);
  const bound = out === "before" ? minDate : out === "after" ? maxDate : undefined;
  return bound ? new Date(bound.getFullYear(), bound.getMonth(), 1) : new Date(year, month, 1);
}
