import { useEffect, useMemo, useRef, useState } from "react";
import { nationalDigits, readCallingCode } from "@simplix-react/headless";
import type { CountryCode } from "libphonenumber-js";

import { asciiDigits } from "./ascii-digits";
import { useCountryOptions } from "./use-country-options";
import type { CountryOption } from "./use-country-options";
import { useLibphonenumber, type LibphonenumberModule } from "./use-libphonenumber";

/** A country a phone number can be written under: the country with its calling code. */
export interface PhoneCountryOption extends CountryOption {
  /** The calling code without its plus sign, e.g. `"82"`. */
  callingCode: string;
}

/** What {@link usePhoneNumber} edits. */
export interface UsePhoneNumberOptions {
  /** E.164 phone number (e.g. `"+821012345678"`), or an empty string. */
  value: string;
  /** Receives the E.164 number for the current input, or `""` when cleared. */
  onChange: (value: string) => void;
  /** ISO 3166-1 alpha-2 country preselected when the value carries no country. */
  defaultCountry?: string;
  /**
   * ISO 3166-1 alpha-2 countries a number can be written under; every country when left out. A
   * number of another country is kept as it was written, with its calling code, for the form to refuse.
   */
  countries?: readonly string[];
}

/** The state of a phone number being written: its country, its national text and the ways to change them. */
export interface PhoneNumberState {
  /** The countries a number can be written under, each with its calling code. */
  options: PhoneCountryOption[];
  /** The country the number is written under, or undefined before one is known. */
  country: string | undefined;
  /** The option of {@link country}, or undefined. */
  selected: PhoneCountryOption | undefined;
  /**
   * The number as it is written in the country's own convention; with its calling code while no
   * country the number can be written under is read from it.
   */
  national: string;
  /**
   * The number as it is written across countries, for reading (`+82 10 1234 5678`): the calling
   * code, then the national number without its trunk prefix. It is the value as it stands while the
   * phone library has not loaded or cannot read the value.
   */
  international: string;
  /**
   * Takes the text of the national field after an edit. A text written with a calling code
   * (`+1 415 555 0132`, `001 415 …`) takes the country it names once it is a whole number of it.
   */
  setNational: (text: string) => void;
  /** Takes the country picked, and writes the digits held under it. */
  setCountry: (code: string) => void;
}

function callingCodeOf(lib: LibphonenumberModule | null, code: string): string | undefined {
  if (!lib) return undefined;
  try {
    return lib.getCountryCallingCode(code as CountryCode);
  } catch {
    return undefined;
  }
}

/**
 * Formats an E.164 value for display: in its national convention, and with its calling code where the
 * value names no country it can be written under, since the national part alone would read as a number
 * of the country the field shows.
 */
function toWritten(
  lib: LibphonenumberModule | null,
  value: string,
  country: CountryCode | undefined,
  offers: (code: string) => boolean,
): string {
  if (!lib) return value.replace(/^\+\d*/, "");
  const parsed = lib.parsePhoneNumberFromString(value, country);
  if (!parsed) return value;
  if (value.startsWith("+") && !(parsed.country && offers(parsed.country))) return parsed.formatInternational();
  return parsed.formatNational();
}

/**
 * A phone number written as a country and a national number, kept as one E.164 value.
 *
 * @remarks
 * The country and the national text are derived from the incoming value once, then owned while
 * the reader types; a value changed from outside (a form reset, a refreshed record) derives both
 * again. The phone library loads lazily, so the derivation also runs once when it arrives. What
 * is emitted is always E.164 (`+<code><number>`), so it round-trips a server's phone column
 * unambiguously. The hook draws nothing: a field of any design reads this state.
 *
 * @param options the value, where an edit goes and the country to start from
 * @returns the country, the national text and the ways to change them
 */
export function usePhoneNumber({ value, onChange, defaultCountry, countries }: UsePhoneNumberOptions): PhoneNumberState {
  const lib = useLibphonenumber();
  const countryOptions = useCountryOptions();

  const options = useMemo<PhoneCountryOption[]>(
    () =>
      countryOptions.flatMap((option) => {
        const callingCode = !countries || countries.includes(option.code) ? callingCodeOf(lib, option.code) : undefined;
        return callingCode ? [{ ...option, callingCode }] : [];
      }),
    [countryOptions, countries, lib],
  );
  const offers = (code: string) => !countries || countries.includes(code);

  const deriveCountry = (l: LibphonenumberModule | null): CountryCode | undefined => {
    const parsed = value && l ? l.parsePhoneNumberFromString(value) : undefined;
    if (parsed?.country && offers(parsed.country)) return parsed.country;
    if (defaultCountry && callingCodeOf(l, defaultCountry)) return defaultCountry as CountryCode;
    return undefined;
  };
  const [picked, setPicked] = useState<CountryCode | undefined>(() => deriveCountry(lib));
  const [national, setNationalState] = useState(() => (value ? toWritten(lib, value, deriveCountry(lib), offers) : ""));
  // What the state above was derived from. Kept as state and not in a ref: a render React throws
  // away takes its state updates with it, and a ref it wrote would say that the derivation was done.
  const [seenValue, setSeenValue] = useState(value);
  const [seenLib, setSeenLib] = useState(lib);
  // The text as it was typed before the country could be told, which no country is written into yet.
  const [unplaced, setUnplaced] = useState<string | null>(null);

  if (value !== seenValue) {
    setSeenValue(value);
    const named = value ? lib?.parsePhoneNumberFromString(value)?.country : undefined;
    const nextCountry = named && offers(named) ? named : picked;
    setPicked(nextCountry);
    setNationalState(value ? toWritten(lib, value, nextCountry, offers) : "");
  } else if (lib !== seenLib) {
    setSeenLib(lib);
    const nextCountry = deriveCountry(lib) ?? picked;
    setPicked(nextCountry);
    setNationalState(value ? toWritten(lib, value, nextCountry, offers) : national);
  }
  const country = picked ?? deriveCountry(lib);

  const emit = (next: string) => {
    setSeenValue(next);
    setUnplaced(null);
    onChange(next);
  };

  const setNational = (typed: string) => {
    // A Japanese input method types full-width digits, which the number is not written in.
    const text = asciiDigits(typed);
    const international = readCallingCode(text, lib);
    if (international && lib) {
      const parsed = international.whole;
      if (parsed?.country && offers(parsed.country)) {
        setPicked(parsed.country);
        setNationalState(toWritten(lib, parsed.number, parsed.country, offers));
        emit(parsed.number);
        return;
      }
      // Not a number of a country yet, or of none the field takes: the text stays as it is typed, so
      // nothing moves under the caret, and what is sent keeps the calling code that was typed.
      setNationalState(text);
      emit(international.typed);
      return;
    }
    if (!country || !lib) {
      setNationalState(text);
      const raw = international ? international.typed : text.replace(/[^\d+]/g, "");
      emit(raw);
      setUnplaced(raw || null);
      return;
    }
    const digits = text.replace(/[^\d]/g, "");
    if (!digits) {
      setNationalState("");
      emit("");
      return;
    }
    const formatter = new lib.AsYouType(country);
    const formatted = formatter.input(digits);
    setNationalState(formatted);
    emit(formatter.getNumber()?.number ?? `+${lib.getCountryCallingCode(country)}${digits}`);
  };

  const setCountry = (picking: string) => {
    const nextCountry = picking as CountryCode;
    setPicked(nextCountry);
    if (!lib) return;
    // The calling code of a number held with one is the country's own, and no digit of the number.
    const callingCode = lib.getCountryCallingCode(nextCountry);
    const digits = nationalDigits(national, callingCode);
    if (!digits) return;
    const formatter = new lib.AsYouType(nextCountry);
    const formatted = formatter.input(digits);
    setNationalState(formatted);
    emit(formatter.getNumber()?.number ?? `+${callingCode}${digits}`);
  };

  // A number typed before the library arrived holds no country, and a server refuses it: it is
  // written under the country the field shows as soon as one is known.
  const latestSetNational = useRef(setNational);
  useEffect(() => {
    latestSetNational.current = setNational;
  });
  const placeable = unplaced !== null && unplaced === value && !!lib && !!country;
  useEffect(() => {
    if (placeable && unplaced !== null) latestSetNational.current(unplaced);
  }, [placeable, unplaced]);

  const selected = country ? options.find((option) => option.code === country) : undefined;
  const international = (value && lib ? lib.parsePhoneNumberFromString(value)?.formatInternational() : undefined) ?? value;
  return { options, country, selected, national, international, setNational, setCountry };
}
