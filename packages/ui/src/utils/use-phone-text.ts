import { useCallback } from "react";

import { useCountryOptions } from "./use-country-options";
import { useLibphonenumber } from "./use-libphonenumber";

/**
 * The reading form of a stored phone number, as text: what the phone cell of a list writes, for a
 * place that takes a string (the description of an option, a line built from several values).
 *
 * A number of a country the app lists is written in that country's national convention, any other
 * number in the international one. A value the phone library cannot read, and every value while the
 * library is still loading, comes back as it stands.
 *
 * @returns the function that writes one stored number
 */
export function usePhoneText(): (value: string | null | undefined) => string {
  const options = useCountryOptions();
  const lib = useLibphonenumber();
  return useCallback(
    (value) => {
      if (!value) return "";
      const parsed = lib ? lib.parsePhoneNumberFromString(value) : undefined;
      if (!parsed) return value;
      const listed = parsed.country ? options.some((option) => option.code === parsed.country) : false;
      return listed ? parsed.formatNational() : parsed.formatInternational();
    },
    [lib, options],
  );
}
