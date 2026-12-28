import { listSeparator } from "@simplix-react/i18n";
import { useLocale } from "@simplix-react/i18n/react";

import type { CommonDetailFieldProps } from "../../crud/shared/types";
import { useFlatUIComponents } from "../../provider";
import { slotAttributes } from "../../design/slot-style";
import { detailFallback } from "../shared/detail-fallback";
import { DetailFieldWrapper } from "../shared/detail-field-wrapper";
import { detailListFieldBadgesStyle, detailListFieldBulletsStyle } from "./list-field.style";

/** Display mode for the {@link DetailListField} component. */
export type ListDisplayMode = "badges" | "comma" | "bullet";

/** Props for the {@link DetailListField} component. */
export interface DetailListFieldProps extends CommonDetailFieldProps {
  /** Array of string values to display. */
  value: string[] | null | undefined;
  /** Display mode. Defaults to `"badges"`. */
  mode?: ListDisplayMode;
  /** Fallback text when value is null, undefined, or empty array. Defaults to the shared no-value badge. */
  fallback?: string;
}

/**
 * Read-only list display field. Renders string arrays as badges, comma-separated text, or a bullet list.
 *
 * @example
 * ```tsx
 * <DetailListField label="Tags" value={["react", "typescript"]} />
 * <DetailListField label="Skills" value={skills} mode="comma" />
 * <DetailListField label="Steps" value={steps} mode="bullet" />
 * ```
 */
export function DetailListField({
  value,
  mode = "badges",
  fallback,
  label,
  labelKey,
  layout,
  size,
  className,
}: DetailListFieldProps) {
  const { Badge } = useFlatUIComponents();
  const locale = useLocale();

  if (value == null || value.length === 0) {
    return (
      <DetailFieldWrapper
        label={label}
        labelKey={labelKey}
        layout={layout}
        size={size}
        className={className}
      >
        {detailFallback(fallback)}
      </DetailFieldWrapper>
    );
  }

  return (
    <DetailFieldWrapper
      label={label}
      labelKey={labelKey}
      layout={layout}
      size={size}
      className={className}
    >
      {mode === "badges" && (
        <span className="flex flex-wrap" {...slotAttributes(detailListFieldBadgesStyle, {})}>
          {value.map((item) => (
            <Badge key={item} variant="secondary">
              {item}
            </Badge>
          ))}
        </span>
      )}
      {mode === "comma" && <span>{value.join(listSeparator(locale))}</span>}
      {mode === "bullet" && (
        <ul className="list-inside list-disc" {...slotAttributes(detailListFieldBulletsStyle, {})}>
          {value.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </DetailFieldWrapper>
  );
}
