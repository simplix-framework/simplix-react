import { cn } from "../../utils/cn";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

/** Props for the {@link MonthYearSelect} component. */
export interface MonthYearSelectProps {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  /**
   * What the box picks, in the reader's language: its text is the value alone, so without a name a
   * screen reader says "2026, combo box".
   */
  label: string;
  className?: string;
}

/** The year or the month box over a calendar. */
export function MonthYearSelect({ value, options, onChange, label, className }: MonthYearSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger compact aria-label={label} className={cn("h-8", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
