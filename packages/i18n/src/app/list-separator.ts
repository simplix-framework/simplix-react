/** The languages that write the members of a list apart with an ideographic comma. */
const IDEOGRAPHIC_COMMA = new Set(["ja", "zh"]);

/**
 * What stands between the members of a list written in one line, in the given language: "\u3001" in
 * Japanese and Chinese, a comma and a space elsewhere.
 *
 * @remarks
 * Hand it to `join` for names, labels and values a person reads. `Intl.ListFormat` writes the last
 * member with a word of its own ("A, B, and C"), which a cell, a chip or a badge has no room for. A
 * text a program takes apart again keeps a separator that does not follow the language.
 *
 * @param locale - The reader's language as a BCP 47 tag; left out, the comma and the space.
 *
 * @example
 * ```ts
 * ["Kim", "Lee"].join(listSeparator(locale));
 * ```
 */
export function listSeparator(locale?: string): string {
  return IDEOGRAPHIC_COMMA.has((locale ?? "").toLowerCase().split(/[-_]/)[0]!) ? "\u3001" : ", ";
}
