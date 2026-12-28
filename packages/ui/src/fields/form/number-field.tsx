import { useTranslation } from "@simplix-react/i18n/react";

import { NumberInput } from "../../base/inputs/number-input";
import type { CommonFieldProps } from "../../crud/shared/types";
import { describedByIds } from "../../utils/described-by";
import { FieldWrapper } from "../shared/field-wrapper";

/** Props for the {@link NumberField} form component. */
export interface NumberFieldProps extends CommonFieldProps {
  /** Current numeric value, or `null` when empty. */
  value: number | null;
  /** Called when the value changes. Receives `null` when input is cleared. */
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  /** Unit suffix displayed inside the input (e.g. "sec", "px", "kg"). */
  suffix?: string;
  /**
   * How many characters the longest value takes, overriding what the bounds imply.
   *
   * <p>For a field whose range says nothing about how long the value reads — an unbounded count
   * that is nevertheless always four digits, an identifier-shaped number.
   */
  digits?: number;
  /**
   * What becomes of a typed value outside `min` and `max`.
   *
   * - `keep` (the default): the value stays as typed and the field states the limit as its error
   *   ({@link numberRangeError}), as every other field states what is wrong with its value. An
   *   `error` the caller gives is shown in its place, and a disabled field says nothing.
   * - `clamp`: the value is brought back inside the bounds without a word, the upper bound on each
   *   keystroke and the lower one when the typing is over.
   */
  outOfRange?: "clamp" | "keep";
  /** Additional props forwarded to the underlying input element. */
  inputProps?: Omit<React.ComponentProps<"input">, "type" | "onChange" | "value">;
}

/**
 * The width a bounded field with nothing to bound it takes.
 *
 * <p>Wide enough for eight digits, which covers what an operator types into a form, and far
 * narrower than the sentence-width box a text field draws. A field that knows its bounds says
 * so and gets an exact measure instead.
 */
const UNBOUNDED_DIGITS = 8;

/**
 * @param min the lowest value the field accepts, when it has one
 * @param max the highest value the field accepts, when it has one
 * @param step how far one press of the spinner moves, which is where the decimals are declared
 * @returns how many characters the longest value takes
 */
function measureDigits(min?: number, max?: number, step?: number): number {
  const whole = (value: number) => String(Math.floor(Math.abs(value))).length;
  // Only the UPPER bound says how long the value can read. `min={0}` is the commonest bound in a
  // form and says nothing at all about the length — read as one digit it draws a box too narrow
  // for the two-digit value the field exists to take.
  const integers = max === undefined
    ? UNBOUNDED_DIGITS
    : Math.max(whole(max), min === undefined ? 1 : whole(min));
  // A negative bound spends a character on the sign, and it is only ever the lower one.
  const sign = min !== undefined && min < 0 ? 1 : 0;
  // The decimal places come from the step: a field stepping by 0.25 accepts two of them, and the
  // point itself takes a character. An integer step declares none.
  const stepText = step === undefined ? "" : String(step);
  const point = stepText.indexOf(".");
  const decimals = point === -1 ? 0 : stepText.length - point;
  return integers + sign + decimals;
}

/** The limit a number outside its bounds is told: the message key and the bounds it names. */
export interface NumberRangeError {
  key: "field.numberOutOfRange" | "field.numberBelowMin" | "field.numberAboveMax";
  values: { min?: number; max?: number };
}

/**
 * What a number field says of a value outside its bounds.
 *
 * @param value the field's value; an empty field is left to `required`
 * @param min the lowest value the field accepts, when it has one
 * @param max the highest value the field accepts, when it has one
 * @returns the message to show, naming both bounds where the field has both, or `null` for a
 *   value inside the bounds
 */
export function numberRangeError(value: number | null, min?: number, max?: number): NumberRangeError | null {
  if (value === null || Number.isNaN(value)) return null;
  const below = min !== undefined && value < min;
  const above = max !== undefined && value > max;
  if (!below && !above) return null;
  if (min !== undefined && max !== undefined) return { key: "field.numberOutOfRange", values: { min, max } };
  return below ? { key: "field.numberBelowMin", values: { min } } : { key: "field.numberAboveMax", values: { max } };
}

/**
 * Numeric input field with null handling for empty values and
 * always-visible spinner buttons.
 *
 * <p><b>Its width follows the value, not the row.</b> A box stretched to the width of the text
 * field above it asks for a sentence, and a two-digit field spanning half the panel stops saying
 * what goes in it. The measure is worked out from `min`, `max` and `step` — the same bounds the
 * field already validates against — so a screen states its range once and gets the width with it.
 *
 * <p><b>A typed value is never changed.</b> A value outside `min` and `max` stays in the box and
 * reaches `onChange` as typed, and the field says the limit as its error until the value is inside
 * the bounds again. A field that silently turned 501 into 500 let a reader believe 501 was saved.
 * The form that holds the field decides whether such a value may be saved: the browser's own
 * constraint check refuses it in a form that leaves that check on, and a form that validates for
 * itself reads the same bounds. `outOfRange="clamp"` brings the old behaviour back.
 *
 * @example
 * ```tsx
 * <NumberField label="Age" value={age} onChange={setAge} min={0} max={150} />
 * ```
 */
export function NumberField({
  value,
  onChange,
  min,
  max,
  step,
  placeholder,
  suffix,
  digits,
  outOfRange = "keep",
  inputProps,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: NumberFieldProps) {
  const { t } = useTranslation("simplix/ui");
  // The limit is said only by a field that keeps what was typed, only while the caller says nothing
  // else, and never of a value the reader cannot change.
  const range = outOfRange === "keep" && !disabled ? numberRangeError(value, min, max) : null;
  const shownError = error ?? (range ? t(range.key, range.values) : undefined);
  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      error={shownError}
      description={description}
      required={required}
      disabled={disabled}
      className={className}
      {...variantProps}
    >
      {({ id, describedBy }) => (
        <NumberInput
          id={id}
          value={value === null ? "" : String(value)}
          onChange={onChange}
          // The NumberInput change handler ignores empty input (nothing to
          // parse); catch it here so clearing the field propagates null.
          onChangeCapture={(e) => {
            if ((e.target as HTMLInputElement).value === "") onChange(null);
          }}
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          suffix={suffix}
          digits={digits ?? measureDigits(min, max, step)}
          outOfRange={outOfRange}
          aria-invalid={!!shownError}
          aria-label={variantProps.layout === "hidden" ? label : undefined}
          {...inputProps}
          aria-describedby={describedByIds(describedBy, inputProps?.["aria-describedby"])}
          // No height of its own: `Input`, `SelectTrigger` and this control are one row of
          // fields and read as one only if they are the same height. `h-9` here made the
          // number box four pixels taller than the select beside it — enough to see and not
          // enough to name, so it reads as the screen being slightly wrong rather than as a
          // control being wrong.
          className={inputProps?.className}
        />
      )}
    </FieldWrapper>
  );
}
