import { useMemo, useRef, useState } from "react";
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
}

/** The state of a phone number being written: its country, its national text and the ways to change them. */
export interface PhoneNumberState {
  /** The countries a number can be written under, each with its calling code. */
  options: PhoneCountryOption[];
  /** The country the number is written under, or undefined before one is known. */
  country: string | undefined;
  /** The option of {@link country}, or undefined. */
  selected: PhoneCountryOption | undefined;
  /** The number as it is written in the country's own convention. */
  national: string;
  /**
   * The number as it is written across countries, for reading (`+82 10 1234 5678`): the calling
   * code, then the national number without its trunk prefix. It is the value as it stands while the
   * phone library has not loaded or cannot read the value.
   */
  international: string;
  /** Takes the text of the national field after an edit. */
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

/** Formats an E.164 value for display in its national convention. */
function toNational(lib: LibphonenumberModule | null, value: string, country: CountryCode | undefined): string {
  const parsed = lib?.parsePhoneNumberFromString(value, country);
  if (parsed) return parsed.formatNational();
  return value.replace(/^\+\d*/, "");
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
export function usePhoneNumber({ value, onChange, defaultCountry }: UsePhoneNumberOptions): PhoneNumberState {
  const lib = useLibphonenumber();
  const countryOptions = useCountryOptions();

  const options = useMemo<PhoneCountryOption[]>(
    () =>
      countryOptions.flatMap((option) => {
        const callingCode = callingCodeOf(lib, option.code);
        return callingCode ? [{ ...option, callingCode }] : [];
      }),
    [countryOptions, lib],
  );

  const deriveCountry = (l: LibphonenumberModule | null): CountryCode | undefined => {
    const parsed = value && l ? l.parsePhoneNumberFromString(value) : undefined;
    if (parsed?.country) return parsed.country;
    if (defaultCountry && callingCodeOf(l, defaultCountry)) return defaultCountry as CountryCode;
    return undefined;
  };
  const [country, setCountryState] = useState<CountryCode | undefined>(() => deriveCountry(lib));
  const [national, setNationalState] = useState(() => (value ? toNational(lib, value, deriveCountry(lib)) : ""));
  const lastEmitted = useRef(value);
  const lastLib = useRef(lib);

  if (value !== lastEmitted.current) {
    lastEmitted.current = value;
    const nextCountry = value ? (lib?.parsePhoneNumberFromString(value)?.country ?? country) : country;
    setCountryState(nextCountry);
    setNationalState(value ? toNational(lib, value, nextCountry) : "");
  } else if (lib !== lastLib.current) {
    lastLib.current = lib;
    const nextCountry = deriveCountry(lib) ?? country;
    setCountryState(nextCountry);
    setNationalState(value ? toNational(lib, value, nextCountry) : national);
  }

  const emit = (next: string) => {
    lastEmitted.current = next;
    onChange(next);
  };

  const setNational = (typed: string) => {
    // A Japanese input method types full-width digits, which the number is not written in.
    const text = asciiDigits(typed);
    if (!country || !lib) {
      setNationalState(text);
      emit(text.replace(/[^\d+]/g, ""));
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

  const setCountry = (code: string) => {
    const nextCountry = code as CountryCode;
    setCountryState(nextCountry);
    const digits = national.replace(/[^\d]/g, "");
    if (!digits || !lib) return;
    const formatter = new lib.AsYouType(nextCountry);
    const formatted = formatter.input(digits);
    setNationalState(formatted);
    emit(formatter.getNumber()?.number ?? `+${lib.getCountryCallingCode(nextCountry)}${digits}`);
  };

  const selected = country ? options.find((option) => option.code === country) : undefined;
  const international = (value && lib ? lib.parsePhoneNumberFromString(value)?.formatInternational() : undefined) ?? value;
  return { options, country, selected, national, international, setNational, setCountry };
}
