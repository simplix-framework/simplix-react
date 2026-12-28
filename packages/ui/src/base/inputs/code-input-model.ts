import { asciiDigits } from "../../utils/ascii-digits";

/** Which characters a code takes. `"alphanumeric"` takes A to Z and 0 to 9 and turns lower case into upper case. */
export type CodeCharacters = "digits" | "alphanumeric";

/**
 * The next state of a code entered one character per cell: the code typed so far and the cell that
 * takes the focus.
 *
 * @remarks
 * The value is contiguous from the first cell: cell `i` shows `value[i]`, and the first empty cell
 * is `value.length`. Every editing rule below returns one of these.
 */
export interface CodeEdit {
  /** The characters typed so far, from the first cell. */
  value: string;
  /** The cell that takes the focus after the edit. */
  focus: number;
}

function charactersOf(raw: string, characters: CodeCharacters): string {
  // Dropped before the upper case, which would turn letters outside A to Z into some of A to Z ("ß" into "SS").
  const typed = asciiDigits(raw);
  return characters === "digits" ? typed.replace(/\D/g, "") : typed.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

/** The parts of a keydown event {@link codeKey} reads. */
interface PressedKey {
  key: string;
  code: string;
  shiftKey: boolean;
}

/**
 * Returns the key a keydown stands for in a code of letters: the one it names, or, while an input
 * method or another script hides the name, the letter, the digit or Backspace at its place on the
 * keyboard.
 *
 * @remarks
 * A hidden name is `Process`, `Unidentified`, or a letter or digit of another script, such as the
 * jamo of a Korean layout. Every other name stands, so a layout that puts another Latin letter at
 * the place (AZERTY) is read by its letter, and Shift with a digit key is no digit.
 *
 * @param pressed - The keydown event.
 * @returns A name as `KeyboardEvent.key` gives it.
 */
export function codeKey({ key, code, shiftKey }: PressedKey): string {
  const hidden = key === "Process" || key === "Unidentified" || (/^[\p{L}\p{N}]$/u.test(key) && !/[\p{Script=Latin}0-9]/u.test(key));
  if (!hidden) return key;
  if (code === "Backspace") return code;
  const [, letter, digit, padDigit] = /^(?:Key([A-Z])|Digit(\d)|Numpad(\d))$/.exec(code) ?? [];
  return letter ?? padDigit ?? (shiftKey ? undefined : digit) ?? key;
}

/**
 * Returns the cell a focus at `index` lands on: never past the first empty cell or the last cell.
 *
 * @param value - The characters typed so far.
 * @param index - The cell the focus was asked to move to.
 * @param length - How many cells the code has.
 * @returns The cell index that may take the focus.
 *
 * @example
 * ```ts
 * import { codeFocusable } from "@simplix-react/ui";
 *
 * codeFocusable("12", 5, 6); // 2: the first empty cell
 * ```
 */
export function codeFocusable(value: string, index: number, length: number): number {
  return Math.max(0, Math.min(index, value.length, length - 1));
}

/**
 * Applies characters typed into cell `index`.
 *
 * @remarks
 * A run of characters (a one-time-code autofill into one cell) fills forward from that cell, and the
 * focus moves to the cell after the last one filled. A full-width digit is read as the digit it
 * stands for, and what the code does not take is dropped.
 *
 * @param value - The characters typed so far.
 * @param index - The cell typed into.
 * @param raw - What was typed or autofilled.
 * @param length - How many cells the code has.
 * @param characters - Which characters the code takes; digits by default.
 * @returns The next value and the cell to focus.
 *
 * @example
 * ```ts
 * import { codeType } from "@simplix-react/ui";
 *
 * codeType("12", 2, "3", 6); // { value: "123", focus: 3 }
 * codeType("CB", 2, "x", 4, "alphanumeric"); // { value: "CBX", focus: 3 }
 * ```
 */
export function codeType(value: string, index: number, raw: string, length: number, characters: CodeCharacters = "digits"): CodeEdit {
  const typed = charactersOf(raw, characters);
  const at = codeFocusable(value, index, length);
  if (typed === "") return { value, focus: at };
  const next = (value.slice(0, at) + typed + value.slice(at + typed.length)).slice(0, length);
  return { value: next, focus: Math.min(at + typed.length, length - 1) };
}

/**
 * Applies Backspace in cell `index`.
 *
 * @remarks
 * A filled cell loses its character and the later ones close up; an empty cell moves the focus back
 * one and clears that cell.
 *
 * @param value - The characters typed so far.
 * @param index - The cell Backspace was pressed in.
 * @param length - How many cells the code has.
 * @returns The next value and the cell to focus.
 *
 * @example
 * ```ts
 * import { codeBackspace } from "@simplix-react/ui";
 *
 * codeBackspace("123", 3, 6); // { value: "12", focus: 2 }
 * ```
 */
export function codeBackspace(value: string, index: number, length: number): CodeEdit {
  const at = codeFocusable(value, index, length);
  if (at < value.length) return { value: value.slice(0, at) + value.slice(at + 1), focus: at };
  if (at === 0) return { value, focus: 0 };
  return { value: value.slice(0, at - 1), focus: at - 1 };
}

/**
 * Applies pasted text: the characters of it that the code takes replace the whole code, so a pasted
 * full code fills every cell.
 *
 * @remarks
 * With `"alphanumeric"` the text must be the code alone, since the letters of a sentence around it
 * are taken for the code: `Your code: CBX8` gives `YOUR` in four cells.
 *
 * @param raw - The pasted text.
 * @param length - How many cells the code has.
 * @param characters - Which characters the code takes; digits by default.
 * @returns The next value and the cell to focus, or `null` when the text holds no such character.
 *
 * @example
 * ```ts
 * import { codePaste } from "@simplix-react/ui";
 *
 * codePaste("Your code: 482 913", 6); // { value: "482913", focus: 5 }
 * codePaste(" cbx8 ", 4, "alphanumeric"); // { value: "CBX8", focus: 3 }
 * ```
 */
export function codePaste(raw: string, length: number, characters: CodeCharacters = "digits"): CodeEdit | null {
  const pasted = charactersOf(raw, characters).slice(0, length);
  if (pasted === "") return null;
  return { value: pasted, focus: Math.min(pasted.length, length - 1) };
}
