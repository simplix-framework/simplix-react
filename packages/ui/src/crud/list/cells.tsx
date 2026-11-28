import { useMemo } from "react";

import { slotAttributes } from "../../design/slot-style";
import { cellFlagRowStyle, cellFlagStyle } from "./cells.style";
import { useCountryOptions } from "../../utils/use-country-options";
import { useLibphonenumber } from "../../utils/use-libphonenumber";
import { usePhoneText } from "../../utils/use-phone-text";

/**
 * Country cell — flag plus localized country name. Backs
 * `CrudList.Column display="country"` (ISO 3166-1 alpha-2 value).
 */
export function CountryCell({ value }: { value: string }) {
  const options = useCountryOptions();
  const option = useMemo(
    () => (value ? options.find((o) => o.code === value) : undefined),
    [options, value],
  );

  if (!value) return null;
  return option ? (
    <span className="inline-flex items-center" {...slotAttributes(cellFlagRowStyle, {})}>
      <span className="inline-flex shrink-0" {...slotAttributes(cellFlagStyle, {})}>
        <option.Flag className="h-3 w-4.5 shrink-0" />
      </span>
      <span>{option.localName}</span>
    </span>
  ) : (
    <span>{value}</span>
  );
}

/**
 * Phone cell — flag plus the E.164 number formatted in its national convention
 * (international when the country is unknown). Backs
 * `CrudList.Column display="phone"`.
 */
export function PhoneCell({ value }: { value: string }) {
  const options = useCountryOptions();
  const lib = useLibphonenumber();
  // The number's words are the ones a line of text writes it in (usePhoneText).
  const text = usePhoneText();
  const parsed = useMemo(
    () => (value && lib ? lib.parsePhoneNumberFromString(value) : undefined),
    [value, lib],
  );
  const option = useMemo(
    () => (parsed?.country ? options.find((o) => o.code === parsed.country) : undefined),
    [options, parsed],
  );

  if (!value) return null;
  return parsed ? (
    <span className="inline-flex items-center" {...slotAttributes(cellFlagRowStyle, {})}>
      {option && (
        <span className="inline-flex shrink-0" {...slotAttributes(cellFlagStyle, {})}>
          <option.Flag className="h-3 w-4.5 shrink-0" />
        </span>
      )}
      <span className="tabular-nums">{text(value)}</span>
    </span>
  ) : (
    <span>{value}</span>
  );
}
