import { type ChangeEvent, type ClipboardEvent, type ComponentPropsWithoutRef, type KeyboardEvent, useLayoutEffect, useRef } from "react";

import { useTranslation } from "@simplix-react/i18n/react";

import { slotAttributes } from "../../design/slot-style";
import { codeBackspace, codeFocusable, codeKey, codePaste, codeType, type CodeCharacters, type CodeEdit } from "./code-input-model";
import { codeInputCellStyle, codeInputStyle } from "./code-input.style";

/** Props for {@link CodeInput}. */
export interface CodeInputProps extends Omit<ComponentPropsWithoutRef<"div">, "onChange" | "children" | "defaultValue"> {
  /** The characters typed so far, from the first cell. */
  value: string;
  /** Called with the next characters after every edit. */
  onValueChange: (value: string) => void;
  /** Called once with the code when the last cell is filled. */
  onComplete?: (code: string) => void;
  /** The code's name, read for the group of cells ("Verification code"). */
  label: string;
  /**
   * How many characters the code has.
   * @defaultValue 6
   */
  length?: number;
  /**
   * Which characters the code takes. With `"alphanumeric"` a letter is read from the key pressed, so
   * the code can be typed while an input method such as Korean is on.
   * @defaultValue "digits"
   */
  characters?: CodeCharacters;
  /** The code was refused: every cell draws the error border and reports `aria-invalid`. */
  invalid?: boolean;
  disabled?: boolean;
  /**
   * The accessible name of one cell. Defaults to the package catalogue's "Digit 1 of 6", or
   * "Character 1 of 4" for a code of letters and digits, in the current language.
   */
  cellLabel?: (position: number, length: number) => string;
  /**
   * Attributes every cell carries besides its own slot, such as a design kit's part marks
   * (`partAttributes`), so a kit can draw the cells without reaching into this component.
   */
  cellAttributes?: Record<string, string>;
}

/**
 * Renders a one-time code entered one character per square cell.
 *
 * @remarks
 * Typing a character fills the cell and moves on; Backspace on an empty cell moves back and clears
 * that cell; the arrow keys move between cells; a pasted or autofilled code fills every cell. The
 * focus never lands past the first empty cell, so the code stays contiguous. The first cell of a code
 * of digits asks the browser for `one-time-code` autofill. The cells shrink evenly in a narrow
 * container.
 *
 * With `characters="alphanumeric"` the code takes A to Z and 0 to 9 and shows letters in upper case.
 * While an input method is on, the letter comes from the place of the key on the keyboard, and what
 * the composition writes into a cell is dropped. A Korean on-screen keyboard names no key, so letters
 * need its English layout there. An input method that hides the name of a key over a layout other than
 * QWERTY gives the letter at the QWERTY position.
 *
 * @example
 * ```tsx
 * import { useState } from "react";
 * import { CodeInput } from "@simplix-react/ui";
 *
 * export function VerifyStep({ onVerify }: { onVerify: (code: string) => void }) {
 *   const [code, setCode] = useState("");
 *   return <CodeInput label="Verification code" value={code} onValueChange={setCode} onComplete={onVerify} />;
 * }
 * ```
 *
 * @see {@link codeType}, {@link codeBackspace}, {@link codePaste} for the editing rules it applies.
 */
export function CodeInput({
  value,
  onValueChange,
  onComplete,
  label,
  length = 6,
  characters = "digits",
  invalid = false,
  disabled = false,
  cellLabel,
  cellAttributes,
  ...rest
}: CodeInputProps) {
  const { t } = useTranslation("simplix/ui");
  const cells = useRef<(HTMLInputElement | null)[]>([]);
  // Every edit and every focus decision reads the latest value, never the one this render closed
  // over: digits typed or a focus moved before the parent redraws would otherwise be computed
  // against a value that is already behind, and the earlier digits are lost.
  const latest = useRef(value);
  // The values handed to onValueChange that the parent has not drawn yet, oldest first.
  const pending = useRef<string[]>([]);
  // The key an input method has hold of, by its `code`, while it is down; "" when the keyboard is on
  // the screen and names no key. Only a code of letters reads it.
  const heldKey = useRef<string | null>(null);
  useLayoutEffect(() => {
    const echoed = pending.current.indexOf(value);
    if (echoed >= 0) {
      // The parent caught up with one of this input's own edits; later ones are still on their way.
      pending.current = pending.current.slice(echoed + 1);
      if (pending.current.length === 0) latest.current = value;
      return;
    }
    // A value the parent set on its own (a cleared refused code, a reset) is where editing resumes.
    pending.current = [];
    latest.current = value;
  }, [value]);
  const focus = (index: number) => cells.current[index]?.focus();
  const apply = (edit: CodeEdit) => {
    const before = latest.current;
    if (edit.value !== before) {
      latest.current = edit.value;
      pending.current.push(edit.value);
      onValueChange(edit.value);
      if (edit.value.length === length && before.length < length) onComplete?.(edit.value);
    }
    focus(edit.focus);
  };
  const letters = characters === "alphanumeric";
  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    const key = letters ? codeKey(event) : event.key;
    const held = letters && (event.keyCode === 229 || event.key === "Process");
    // A key that ends a composition comes twice in one press: held by the input method, then as itself.
    const again = letters && !held && event.code !== "" && event.code === heldKey.current;
    heldKey.current = held ? event.code : null;
    if ((letters ? /^[A-Za-z\d]$/ : /^\d$/).test(key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      // A typed character replaces the cell's; onChange is left to autofill and IME input.
      event.preventDefault();
      if (!again) apply(codeType(latest.current, index, key, length, characters));
    } else if (key === "Backspace") {
      event.preventDefault();
      if (!again) apply(codeBackspace(latest.current, index, length));
    } else if (held) {
      // An arrow that ends the composition is acted on when it comes as itself.
      return;
    } else if (key === "ArrowLeft") {
      event.preventDefault();
      focus(codeFocusable(latest.current, index - 1, length));
    } else if (key === "ArrowRight") {
      event.preventDefault();
      focus(codeFocusable(latest.current, index + 1, length));
    }
  };
  const onKeyUp = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.code !== "" && event.code === heldKey.current) heldKey.current = null;
  };
  const onChange = (index: number, event: ChangeEvent<HTMLInputElement>) => {
    if (letters) {
      const { isComposing, inputType } = event.nativeEvent as InputEvent;
      const composed = isComposing || inputType?.includes("Composition");
      // The keydown has given the character, or gives it next (Safari), so the text the input method
      // writes for it is dropped: the cell draws `value` again. Only an on-screen keyboard, whose
      // keydown names no key, is read from its text.
      if (composed ? heldKey.current !== "" : heldKey.current) return;
    }
    apply(codeType(latest.current, index, event.target.value, length, characters));
  };
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const edit = codePaste(event.clipboardData.getData("text"), length, characters);
    if (edit === null) return;
    event.preventDefault();
    apply(edit);
  };
  const nameOf = cellLabel ?? ((position: number, total: number) => t(letters ? "codeInput.character" : "codeInput.digit", { position, length: total }));
  return (
    <div role="group" aria-label={label} aria-disabled={disabled || undefined} {...rest} {...slotAttributes(codeInputStyle, {})}>
      {Array.from({ length }, (_, index) => (
        <input
          // The cells are fixed positions: the index is their identity.
          key={`cell-${index + 1}`}
          ref={(element) => {
            cells.current[index] = element;
          }}
          type="text"
          inputMode={letters ? "text" : "numeric"}
          pattern={letters ? undefined : "[0-9]*"}
          autoCapitalize={letters ? "characters" : undefined}
          autoComplete={index === 0 && !letters ? "one-time-code" : "off"}
          value={value[index] ?? ""}
          aria-label={nameOf(index + 1, length)}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          onFocus={(event) => {
            // The key held when the focus left was released elsewhere.
            if (!cells.current.includes(event.relatedTarget as HTMLInputElement | null)) heldKey.current = null;
            const at = codeFocusable(latest.current, index, length);
            if (at !== index) focus(at);
            else event.target.select();
          }}
          onChange={(event) => onChange(index, event)}
          onKeyDown={(event) => onKeyDown(index, event)}
          onKeyUp={onKeyUp}
          onPaste={onPaste}
          {...cellAttributes}
          {...slotAttributes(codeInputCellStyle, { invalid })}
        />
      ))}
    </div>
  );
}
