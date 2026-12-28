import type { ComponentProps } from "react";

import type { CommonFieldProps } from "../../crud/shared/types";
import type { Switch as SwitchBase } from "../../base/inputs/switch";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { describedByIds } from "../../utils/described-by";
import { FieldWrapper } from "../shared/field-wrapper";

/** Props for the {@link SwitchField} form component. */
export interface SwitchFieldProps extends CommonFieldProps {
  /** Current toggle state. */
  value: boolean;
  /** Called when the toggle state changes. */
  onChange: (value: boolean) => void;
  /** Additional props forwarded to the underlying Switch element. */
  switchProps?: ComponentProps<typeof SwitchBase>;
}

/**
 * Toggle switch field. Defaults to `layout="trailing"` — the switch is
 * right-aligned with a dashed leader line from the label, so a column of
 * toggles reads as a settings list; the description starts below at the
 * label's left edge.
 *
 * @example
 * ```tsx
 * <SwitchField label="Notifications" value={enabled} onChange={setEnabled} />
 * ```
 */
export function SwitchField({
  value,
  onChange,
  switchProps,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  className,
  layout = "trailing",
  ...variantProps
}: SwitchFieldProps) {
  const { Switch } = useFlatUIComponents();

  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      error={error}
      description={description}
      required={required}
      disabled={disabled}
      className={className}
      layout={layout}
      {...variantProps}
    >
      {({ id, describedBy }) => (
        <Switch
          id={id}
          checked={value}
          onCheckedChange={onChange}
          disabled={disabled}
          aria-invalid={!!error}
          aria-label={layout === "hidden" ? label : undefined}
          size={"sm"}
          {...switchProps}
          aria-describedby={describedByIds(describedBy, switchProps?.["aria-describedby"])}
        />
      )}
    </FieldWrapper>
  );
}
