/**
 * Writes the full-width digits of a text (U+FF10 to U+FF19, what a Japanese input method types) as
 * the ASCII digits they stand for. Every other character is left as it is.
 *
 * @param text - What was typed or pasted.
 * @returns The text with ASCII digits.
 *
 * @example
 * ```ts
 * import { asciiDigits } from "@simplix-react/ui";
 *
 * asciiDigits("１２３"); // "123"
 * ```
 */
export function asciiDigits(text: string): string {
  return text.replace(/[\uFF10-\uFF19]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0));
}
