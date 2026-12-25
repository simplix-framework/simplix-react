/**
 * The part of a phone library the reading needs. `libphonenumber-js` is loaded and handed over by the
 * caller, since its metadata is too large to stand in a package every application loads.
 */
export interface PhoneNumberReader<TNumber extends { isValid(): boolean }> {
  parsePhoneNumberFromString: (text: string) => TNumber | undefined;
}

/** A phone number a person wrote with its calling code. */
export interface NumberWithCallingCode<TNumber> {
  /** What was written, as a plus and the digits after it. */
  typed: string;
  /** The number, once what was written is a whole number; undefined until then, and before the library has loaded. */
  whole: TNumber | undefined;
}

/**
 * The part of a text after its plus, or undefined for a text written without a calling code. A plus
 * counts where no digit stands before it (`Tel. +1 415 …`, `(+1) 415 …`), and `00` stands for it, as it
 * does on a phone in most countries.
 */
function afterPlus(text: string): string | undefined {
  // A Japanese input method types a full-width plus and full-width digits.
  return /^\D*?(?:\+|00)(.*)$/s.exec(text.normalize("NFKC"))?.[1];
}

/**
 * Reads a phone number that was typed or pasted with its calling code (`+1 415 555 0132`, `001 415 …`).
 *
 * @remarks
 * Every phone field asks this before it writes a text under the country it shows: the calling code of
 * another country read as digits of the shown one is a different number, and one that can pass as a
 * whole number of it. While `whole` is undefined, a field keeps the text as it is written and hands on
 * `typed`.
 *
 * @param text - What stands in the field.
 * @param reader - The phone library, or null while it has not loaded.
 * @returns The number as far as it is written, or null for a text written without a calling code.
 *
 * @example
 * ```ts
 * import { readCallingCode } from "@simplix-react/headless";
 * import * as lib from "libphonenumber-js";
 *
 * readCallingCode("010-1234-5678", lib); // null
 * readCallingCode("+1 415", lib); // { typed: "+1415", whole: undefined }
 * readCallingCode("+1 (415) 555-0132", lib)?.whole?.country; // "US"
 * ```
 */
export function readCallingCode<TNumber extends { isValid(): boolean }>(
  text: string,
  reader: PhoneNumberReader<TNumber> | null,
): NumberWithCallingCode<TNumber> | null {
  const written = afterPlus(text);
  if (written === undefined) return null;
  const parsed = reader?.parsePhoneNumberFromString(`+${written}`);
  return { typed: `+${written.replace(/\D/g, "")}`, whole: parsed?.isValid() ? parsed : undefined };
}

/**
 * The digits of a text as a number of the country with `callingCode`. A calling code written in front of
 * the number is dropped where it is that country's own.
 *
 * @param text - What stands in the field.
 * @param callingCode - The calling code of the country picked, without its plus (`"82"`).
 * @returns The digits, without the country's own calling code.
 *
 * @example
 * ```ts
 * import { nationalDigits } from "@simplix-react/headless";
 *
 * nationalDigits("+81 90-1234-5678", "81"); // "9012345678"
 * nationalDigits("090-1234-5678", "81"); // "09012345678"
 * ```
 */
export function nationalDigits(text: string, callingCode: string): string {
  const written = afterPlus(text)?.replace(/\D/g, "");
  return written?.startsWith(callingCode) ? written.slice(callingCode.length) : text.normalize("NFKC").replace(/\D/g, "");
}
