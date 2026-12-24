import { to24Hour } from "./time-select";

/**
 * What a typed hour means: the hour it names in 24-hour form, `"partial"` for a `0` whose second
 * digit may still come, or `"unreadable"` for a number no clock shows.
 */
export type TypedHour = number | "partial" | "unreadable";

/**
 * Reads the digits typed into an hour box.
 *
 * <p>In a 12-hour box a reader who thinks in 24 hours types 14 for two in the afternoon: 13 to 23
 * name that hour whatever half of the day stands beside the box, and 0 is midnight. 12 is midnight
 * or noon by the half that stands there, and noon while nobody has chosen one, since a visit or a
 * meeting set to 12 is at noon. Nothing is rounded to the nearest hour the box has: 14 read as 12
 * would hand back a time nobody typed.
 *
 * @param digits the one or two digits typed
 * @param clock whether the box is on a 12-hour clock, the half of the day beside it, and whether
 *   anybody chose that half
 */
export function readTypedHour(digits: string, clock: { readonly hour12: boolean; readonly pm: boolean; readonly halfChosen: boolean }): TypedHour {
  const typed = Number.parseInt(digits, 10);
  if (Number.isNaN(typed) || typed > 23) return "unreadable";
  if (!clock.hour12) return typed;
  if (digits === "0") return "partial";
  if (typed === 0 || typed > 12) return typed;
  return to24Hour(typed, typed === 12 && !clock.halfChosen ? true : clock.pm);
}
