import type { CommonFieldProps } from "../../crud/shared/types";
import { slotAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import { sliderFieldRowStyle, sliderFieldValueStyle } from "./slider-field.style";
import { describedByIds } from "../../utils/described-by";
import { FieldWrapper } from "../shared/field-wrapper";

/** Props for the {@link SliderField} form component. */
export interface SliderFieldProps extends CommonFieldProps {
  /** Current slider value. */
  value: number;
  /** Called when the value changes. */
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Whether to display the current value next to the slider. */
  showValue?: boolean;
  /** Additional props forwarded to the underlying input element. */
  inputProps?: React.ComponentProps<"input">;
}

/**
 * Range slider field using native HTML range input.
 *
 * @example
 * ```tsx
 * <SliderField label="Volume" value={volume} onChange={setVolume} min={0} max={100} showValue />
 * ```
 */
export function SliderField({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  showValue = false,
  inputProps,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: SliderFieldProps) {
  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      error={error}
      description={description}
      required={required}
      disabled={disabled}
      className={className}
      {...variantProps}
    >
      {({ id, describedBy }) => (
        <span className="flex items-center" {...slotAttributes(sliderFieldRowStyle, {})}>
          <input
            id={id}
            type="range"
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            aria-invalid={!!error}
            aria-label={
              variantProps.layout === "hidden" ? label : undefined
            }
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            {...inputProps}
            aria-describedby={describedByIds(describedBy, inputProps?.["aria-describedby"])}
            className={cn("w-full", inputProps?.className)}
          />
          {showValue && (
            <span className="min-w-[3ch]" {...slotAttributes(sliderFieldValueStyle, {})}>
              {value}
            </span>
          )}
        </span>
      )}
    </FieldWrapper>
  );
}
