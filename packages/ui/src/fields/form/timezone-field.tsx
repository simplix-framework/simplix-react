import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "@simplix-react/i18n/react";

import type { CommonFieldProps } from "../../crud/shared/types";
import { MapPinIcon } from "../../crud/shared/icons";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { Flex } from "../../primitives/flex";
import { slotAttributes } from "../../design/slot-style";
import {
  fieldClearButtonStyle,
  fieldDetectButtonStyle,
  fieldOptionCheckStyle,
  fieldOptionHintStyle,
  fieldOptionLabelStyle,
} from "../shared/field-parts.style";

import { useTimezoneOptions } from "../../utils/use-timezone-options";
import { FieldWrapper } from "../shared/field-wrapper";
import { SelectFieldTrigger } from "../shared/select-field-trigger";


/** Props for the {@link TimezoneField} form component. */
export interface TimezoneFieldProps extends CommonFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/**
 * Timezone selector field with region grouping and localized names.
 * Supports search by IANA ID, offset label, and localized name.
 */
export function TimezoneField({
  value,
  onChange,
  placeholder,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: TimezoneFieldProps) {
  const { Popover, PopoverContent, Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  const { groups } = useTimezoneOptions();
  const [open, setOpen] = useState(false);

  const allOptions = useMemo(() => {
    const all: Array<{ value: string; label: string; localizedName: string; region: string }> = [];
    for (const [, opts] of groups) {
      all.push(...opts);
    }
    return all;
  }, [groups]);

  const selectedOption = useMemo(
    () => allOptions.find((o) => o.value === value),
    [allOptions, value],
  );

  const filterFn = useCallback(
    (itemValue: string, search: string): number => {
      const lower = search.toLowerCase();
      const option = allOptions.find((o) => o.value === itemValue);
      if (!option) return 0;
      if (option.value.toLowerCase().includes(lower)) return 1;
      if (option.label.toLowerCase().includes(lower)) return 1;
      if (option.localizedName.toLowerCase().includes(lower)) return 1;
      return 0;
    },
    [allOptions],
  );

  // A press on the chosen row confirms it: the button beside the value is what empties the field.
  function handleSelect(tz: string) {
    if (tz !== value) onChange(tz);
    setOpen(false);
  }

  function handleClear() {
    onChange("");
    setOpen(false);
  }

  function handleDetect() {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        onChange(detected);
      }
    } catch {
      // detection not supported
    }
  }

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
      {({ id, labelId, describedBy }) => (
        <Flex gap="xs" align="center">
          <Popover open={open} onOpenChange={(v) => { if (disabled) return; setOpen(v); }}>
            <SelectFieldTrigger
              id={id}
              labelId={labelId}
              describedBy={describedBy}
              open={open}
              disabled={disabled}
              error={error}
              className="flex-1"
              empty={!value}
              clearAction={
                value && !disabled ? (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="flex h-5 w-5 shrink-0 items-center justify-center"
{...slotAttributes(fieldClearButtonStyle, {})}
                    aria-label={label ? t("filter.clearField", { label }) : t("field.clear")}
                  >
                    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-3 w-3">
                      <path d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
                    </svg>
                  </button>
                ) : undefined
              }
            >
              <span className="flex-1 truncate">
                {selectedOption ? selectedOption.label : (placeholder ?? t("field.selectTimezone"))}
              </span>
            </SelectFieldTrigger>
            <PopoverContent
              flush
            className="w-[var(--radix-popover-trigger-width)]"
              align="start"
              aria-label={label || t("field.optionList")}
            >
              <Command filter={filterFn} label={label ? t("field.searchIn", { label }) : t("field.searchTimezone")}>
                <CommandInput placeholder={placeholder ?? t("field.searchTimezone")} className="h-8" />
                <CommandList className="max-h-50" label={label || undefined}>
                  <CommandEmpty>{t("filter.noResultsFound")}</CommandEmpty>
                  {[...groups.entries()].map(([region, opts]) => (
                    <CommandGroup key={region} heading={region}>
                      {opts.map((option) => {
                        const showLocal = option.localizedName && option.localizedName !== option.value;
                        return (
                          <CommandItem
                            key={option.value}
                            value={option.value}
                            onSelect={() => handleSelect(option.value)}
                          >
                            <svg
                              width="15"
                              height="15"
                              viewBox="0 0 15 15"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-4 w-4 shrink-0"
                              {...slotAttributes(fieldOptionCheckStyle, { selected: value === option.value })}
                            >
                              <path d="M11.4669 3.72684C11.7558 3.91574 11.8369 4.30308 11.648 4.59198L7.39799 11.092C7.29783 11.2452 7.13556 11.3467 6.95402 11.3699C6.77247 11.3931 6.58989 11.3354 6.45446 11.2124L3.70446 8.71241C3.44905 8.48022 3.43023 8.08494 3.66242 7.82953C3.89461 7.57412 4.28989 7.5553 4.5453 7.78749L6.75292 9.79441L10.6018 3.90792C10.7907 3.61902 11.178 3.53795 11.4669 3.72684Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
                            </svg>
                            <span className="flex flex-col">
                              <span {...slotAttributes(fieldOptionLabelStyle, {})}>{option.label}</span>
                              {showLocal && <span {...slotAttributes(fieldOptionHintStyle, {})}>{option.localizedName}</span>}
                            </span>
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          {!disabled && (
            <button
              type="button"
              onClick={handleDetect}
              className="flex h-8 w-8 shrink-0 items-center justify-center"
              {...slotAttributes(fieldDetectButtonStyle, {})}
              aria-label={t("field.detectTimezone")}
            >
              <MapPinIcon className="h-4 w-4" />
            </button>
          )}
        </Flex>
      )}
    </FieldWrapper>
  );
}
