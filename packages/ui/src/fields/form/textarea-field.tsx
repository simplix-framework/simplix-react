import type { CommonFieldProps } from "../../crud/shared/types";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { cn } from "../../utils/cn";
import { describedByIds } from "../../utils/described-by";
import { FieldWrapper } from "../shared/field-wrapper";
import { resizeClasses } from "../shared/textarea-utils";

/** Props for the {@link TextareaField} form component. */
export interface TextareaFieldProps extends CommonFieldProps {
  /** Current textarea value. */
  value: string;
  /** Called when the value changes. */
  onChange: (value: string) => void;
  placeholder?: string;
  /** Number of visible text rows. */
  rows?: number;
  maxLength?: number;
  /** Resize behavior. Defaults to `"vertical"`. */
  resize?: "none" | "vertical" | "both";
  /** Additional props forwarded to the underlying textarea element. */
  textareaProps?: React.ComponentProps<"textarea">;
}

/**
 * Multi-line text input field with label, error, and description support.
 *
 * @example
 * ```tsx
 * <TextareaField label="Bio" value={bio} onChange={setBio} rows={4} maxLength={500} />
 * ```
 */
export function TextareaField({
  value,
  onChange,
  placeholder,
  rows,
  maxLength,
  resize = "vertical",
  textareaProps,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: TextareaFieldProps) {
  const { Textarea } = useFlatUIComponents();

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
        <Textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          maxLength={maxLength}
          disabled={disabled}
          required={required}
          aria-invalid={!!error}
          aria-label={variantProps.layout === "hidden" ? label : undefined}
          {...textareaProps}
          aria-describedby={describedByIds(describedBy, textareaProps?.["aria-describedby"])}
          className={cn(resizeClasses[resize], textareaProps?.className)}
        />
      )}
    </FieldWrapper>
  );
}
