import { useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "../../utils/cn";
import { describedByIds } from "../../utils/described-by";

import { useTranslation } from "@simplix-react/i18n/react";

import type { CommonFieldProps } from "../../crud/shared/types";
import { FieldChevron } from "../../base/inputs/field-chevron";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import { comboboxOptionTextStyle, comboboxStatusStyle } from "./combobox-field.style";
import {
  multiSelectBoxStyle,
  multiSelectCheckStyle,
  multiSelectChipStyle,
  multiSelectChipsStyle,
  multiSelectInputStyle,
  multiSelectListStyle,
  multiSelectOptionStyle,
  multiSelectRemoveStyle,
} from "./multi-select-field.style";

import { fieldOptionHintStyle } from "../shared/field-parts.style";
import { FieldWrapper } from "../shared/field-wrapper";
import { SearchedListStatus } from "../../base/inputs/searched-list-status";
import { usePointerMoved } from "../../utils/use-pointer-moved";


/** Props for the {@link MultiSelectField} form component. */
export interface MultiSelectFieldProps<T extends string = string>
  extends CommonFieldProps {
  /** Currently selected values. */
  value: T[];
  /** Called when the selection changes. */
  onChange: (value: T[]) => void;
  /**
   * Available options with label/value pairs. `description` says what choosing it means, on a line of its own under
   * the label in the open list; a chip carries the label alone, and a search reads the label alone.
   */
  options: Array<{ label: string; value: T; description?: string }>;
  /** Prompt shown while nothing is selected. Defaults to the translated "Select…". */
  placeholder?: string;
  /** Line shown when the typed text matches no option. Defaults to the translated one. */
  emptyMessage?: string;
  /** Maximum number of selections allowed. */
  maxCount?: number;
}

/**
 * Multi-select dropdown field with badge chips and search filtering.
 *
 * @example
 * ```tsx
 * <MultiSelectField
 *   label="Tags"
 *   value={tags}
 *   onChange={setTags}
 *   options={[
 *     { label: "React", value: "react" },
 *     { label: "Vue", value: "vue" },
 *     { label: "Angular", value: "angular" },
 *   ]}
 * />
 * ```
 */
export function MultiSelectField<T extends string = string>({
  value,
  onChange,
  options,
  placeholder,
  emptyMessage,
  maxCount,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: MultiSelectFieldProps<T>) {
  const { Badge, Popover, PopoverAnchor, PopoverContent } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  const selectPlaceholder = placeholder ?? t("field.selectOption");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Nothing was searched for where the list itself is empty: "no results" there reads as a search that failed.
  const noResultsMessage = emptyMessage ?? t(options.length === 0 && query.trim() === "" ? "filter.noOptions" : "field.noResults");
  const [highlighted, setHighlighted] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const listboxId = useId();
  const pointerMoved = usePointerMoved();
  // The open panel lies outside the field, so it says itself whose list it is.
  const listName = label || t("field.optionList");

  const filtered = useMemo(() => {
    if (!query) return options;
    const lower = query.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(lower));
  }, [options, query]);

  const selectedLabels = useMemo(() => {
    const valueSet = new Set(value);
    return options.filter((o) => valueSet.has(o.value));
  }, [options, value]);

  // The typed text finds an option and is no part of the value: left in the box beside the chips it read as one more
  // chosen value, and the next search was typed onto its end.
  function endSearch() {
    if (query) setQuery("");
  }

  function closeList() {
    setOpen(false);
    setHighlighted(-1);
    endSearch();
  }

  function toggleOption(optValue: T) {
    if (query) {
      endSearch();
      // The whole list is back, and the keys go on from the option just pressed.
      setHighlighted(options.findIndex((o) => o.value === optValue));
    }
    if (value.includes(optValue)) {
      onChange(value.filter((v) => v !== optValue));
    } else {
      if (maxCount != null && value.length >= maxCount) return;
      onChange([...value, optValue]);
    }
  }

  useEffect(() => {
    listRef.current?.querySelector('[data-highlighted="true"]')?.scrollIntoView({ block: "nearest" });
  }, [highlighted]);

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (!filtered.length) return;
      const delta = e.key === "ArrowDown" ? 1 : -1;
      setHighlighted((previous) => previous < 0
        ? (delta > 0 ? 0 : filtered.length - 1)
        : (previous + delta + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      // Selection stays inside the field; Enter must never submit its enclosing form.
      e.preventDefault();
      if (open && filtered[highlighted]) toggleOption(filtered[highlighted].value);
      else setOpen(true);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      closeList();
    }
  }

  function removeOption(optValue: T) {
    onChange(value.filter((v) => v !== optValue));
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
        <Popover open={open} onOpenChange={(v) => { if (disabled) return; if (v) setOpen(true); else closeList(); }}>
          {/* The box holds controls of its own — a chip's remove button, the search
              input — so it anchors the popover instead of triggering it. A trigger
              here would nest a control inside a control, and the keyboard and
              assistive technology would have to guess which of the two a press
              belongs to. */}
          <PopoverAnchor asChild>
            <span
              ref={boxRef}
              className="flex min-h-8 w-full items-center py-1"
              {...slotAttributes(multiSelectBoxStyle, { disabled: !!disabled, invalid: !!error })}
              onMouseDown={(e) => {
                // A press on the box's own surface belongs to the search input.
                if (disabled || (e.target as HTMLElement).closest("button, input")) return;
                e.preventDefault();
                inputRef.current?.focus();
                setOpen(true);
              }}
            >
              <span
                className="flex min-w-0 flex-1 flex-wrap items-center"
                {...slotAttributes(multiSelectChipsStyle, {})}
              >
              {selectedLabels.map((opt, index) => (
                <Badge
                  key={opt.value}
                  variant="secondary"
                  className="shrink-0 h-5"
                  {...partAttributes(multiSelectChipStyle, {})}
                >
                  <span id={`${id}-chosen-${index}`}>{opt.label}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => removeOption(opt.value)}
                      {...slotAttributes(multiSelectRemoveStyle, {})}
                      aria-label={t("field.removeOption", { label: opt.label })}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 15 15"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-3 w-3"
                      >
                        <path
                          d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
                          fill="currentColor"
                          fillRule="evenodd"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  )}
                </Badge>
              ))}
              <input
                ref={inputRef}
                id={id}
                role="combobox"
                aria-expanded={open}
                aria-controls={open ? listboxId : undefined}
                aria-autocomplete="list"
                aria-activedescendant={open && filtered[highlighted] ? `${listboxId}-${highlighted}` : undefined}
                aria-labelledby={labelId}
                // The chips stand beside the control, so what was chosen is its description.
                aria-describedby={describedByIds(...selectedLabels.map((_, index) => `${id}-chosen-${index}`), describedBy)}
                aria-label={variantProps.layout === "hidden" ? label : undefined}
                aria-invalid={error ? true : undefined}
                value={query}
                // A press, an arrow key, Enter or typing opens the list, and the focus alone does not: a
                // form focuses a refused field, and the list would cover the sentence that says why.
                onChange={(e) => { setQuery(e.target.value); setHighlighted(-1); setOpen(true); }}
                onKeyDown={handleInputKeyDown}
                onClick={() => setOpen(true)}
                // Tabbing on closes the list. An open popover holds a focus scope that pauses the
                // enclosing dialog's trap, so leaving it open let Tab walk out of the dialog.
                onBlur={(e) => {
                  const next = e.relatedTarget as Node | null;
                  if (next && (boxRef.current?.contains(next) || document.getElementById(listboxId)?.contains(next))) return;
                  closeList();
                }}
                placeholder={value.length === 0 ? selectPlaceholder : ""}
                disabled={disabled}
                className="min-w-15 flex-1"
                {...slotAttributes(multiSelectInputStyle, {})}
              />
              </span>
              <FieldChevron />
            </span>
          </PopoverAnchor>
          <PopoverContent
            flush
            className="w-[var(--radix-popover-trigger-width)]"
            align="start"
            aria-label={listName}
            onOpenAutoFocus={(e) => e.preventDefault()}
            // The box is the anchor, not the trigger, so Radix reads a press on a
            // chip or on the input as an outside press. Keep those from dismissing.
            onInteractOutside={(e) => {
              if (boxRef.current?.contains(e.target as Node)) e.preventDefault();
            }}
          >
            <ul
              className="max-h-60 overflow-y-auto"
              role="listbox"
              ref={listRef}
              aria-multiselectable="true"
              aria-label={listName}
              id={listboxId}
              {...slotAttributes(multiSelectListStyle, {})}
            >
              {filtered.length === 0 && (
                <li {...slotAttributes(comboboxStatusStyle, { kind: "empty" })}>
                  {noResultsMessage}
                </li>
              )}
              {filtered.map((opt, index) => {
                const selected = value.includes(opt.value);
                return (
                  <li
                    key={opt.value}
                    id={`${listboxId}-${index}`}
                    data-highlighted={index === highlighted || undefined}
                    onMouseMove={(e) => {
                      if (pointerMoved(e)) setHighlighted(index);
                    }}
                    role="option"
                    aria-selected={selected}
                    className="relative flex cursor-pointer select-none items-center"
                    {...slotAttributes(multiSelectOptionStyle, { selected })}
                    // Keep focus on the input so its blur handler cannot close the list
                    // between pointer selections, before the next option receives a click.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => toggleOption(opt.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleOption(opt.value);
                      }
                    }}
                  >
                    <span
                      className={cn("flex h-4 w-4 shrink-0 items-center justify-center", index === highlighted && "ring-2 ring-ring ring-offset-2")}
                      {...slotAttributes(multiSelectCheckStyle, { selected })}
                    >
                      {selected && (
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 15 15"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-3 w-3"
                        >
                          <path
                            d="M11.4669 3.72684C11.7558 3.91574 11.8369 4.30308 11.648 4.59198L7.39799 11.092C7.29783 11.2452 7.13556 11.3467 6.95402 11.3699C6.77247 11.3931 6.58989 11.3354 6.45446 11.2124L3.70446 8.71241C3.44905 8.48022 3.43023 8.08494 3.66242 7.82953C3.89461 7.57412 4.28989 7.5553 4.5453 7.78749L6.75292 9.79441L10.6018 3.90792C10.7907 3.61902 11.178 3.53795 11.4669 3.72684Z"
                            fill="currentColor"
                            fillRule="evenodd"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </span>
                    {opt.description ? (
                      <span {...slotAttributes(comboboxOptionTextStyle, {})}>
                        {opt.label}
                        <span className="block" {...slotAttributes(fieldOptionHintStyle, {})}>
                          {opt.description}
                        </span>
                      </span>
                    ) : opt.label}
                  </li>
                );
              })}
            </ul>
            <SearchedListStatus query={query} count={filtered.length} none={noResultsMessage} />
          </PopoverContent>
        </Popover>
      )}
    </FieldWrapper>
  );
}
