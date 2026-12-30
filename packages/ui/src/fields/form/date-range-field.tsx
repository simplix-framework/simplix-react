import { useTranslation } from "@simplix-react/i18n/react";
import type { CommonFieldProps } from "../../crud/shared/types";
import { DateRangePicker, type DateRangePickerProps } from "../../base/inputs/date-range-picker";
import type { DateRange } from "../../base/controls/calendar";
import { FieldWrapper } from "../shared/field-wrapper";

/** Props for the {@link DateRangeField} form component. */
export interface DateRangeFieldProps extends CommonFieldProps {
  /** Currently selected date range. */
  value: DateRange;
  /** Called when the range changes. */
  onChange: (range: DateRange) => void;
  /** Short locale code (e.g. `"ko"`, `"en"`, `"ja"`). */
  locale?: string;
  /** Placeholder text when no range is selected. */
  placeholder?: string;
  /** Number of calendar months to display. @defaultValue 2 */
  numberOfMonths?: 1 | 2;
  /** The days that cannot be picked and the days to mark, each with its reason (see `dayState` of `Calendar`). */
  dayState?: DateRangePickerProps["dayState"];
}

/**
 * Date range picker field with calendar popover, preset ranges, and i18n support.
 *
 * @example
 * ```tsx
 * <DateRangeField
 *   label="Period"
 *   value={range}
 *   onChange={setRange}
 *   locale="ko"
 * />
 * ```
 */
export function DateRangeField({
  value,
  onChange,
  locale,
  placeholder,
  numberOfMonths,
  dayState,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: DateRangeFieldProps) {
  const { t } = useTranslation("simplix/ui");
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
        <DateRangePicker
          id={id}
          aria-describedby={describedBy}
          aria-invalid={!!error}
          clearLabel={label ? t("filter.clearField", { label }) : undefined}
          value={value}
          onChange={onChange}
          locale={locale}
          placeholder={placeholder}
          numberOfMonths={numberOfMonths}
          dayState={dayState}
          disabled={disabled}
        />
      )}
    </FieldWrapper>
  );
}
