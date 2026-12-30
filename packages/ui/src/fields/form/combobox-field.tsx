import { useTranslation } from "@simplix-react/i18n/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import type { OptionsUnread } from "../../crud/entity/options-read";
import type { CommonFieldProps } from "../../crud/shared/types";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { Stack } from "../../primitives";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import { fieldClearButtonStyle, fieldOptionHintStyle } from "../shared/field-parts.style";
import {
  comboboxCheckStyle,
  comboboxLabelStyle,
  comboboxOptionStyle,
  comboboxOptionTextStyle,
  comboboxPanelStyle,
  comboboxSearchStyle,
  comboboxSpinnerArcStyle,
  comboboxSpinnerStyle,
  comboboxSpinnerTrackStyle,
  comboboxStatusStyle,
} from "./combobox-field.style";

import { FieldWrapper } from "../shared/field-wrapper";
import { OptionsFailure } from "./options-failure";
import { SelectFieldTrigger } from "../shared/select-field-trigger";
import { SearchedListStatus } from "../../base/inputs/searched-list-status";
import { describedByIds } from "../../utils/described-by";
import { usePointerMoved } from "../../utils/use-pointer-moved";


/** Props for the {@link ComboboxField} form component. */
export interface ComboboxFieldProps<T extends string = string>
  extends CommonFieldProps {
  value: T | null;
  onChange: (value: T | null) => void;
  /**
   * The values a field that collects several has picked. Given, a pick leaves the list open and
   * what was typed in place, so the next value is picked from the same list: a picked row is
   * marked, and pressing it again reports it again through `onChange` (the caller decides what a
   * second press means, usually taking the value back). Escape, a press outside and the field's
   * own toggle close the list. Omitted, the field holds one value and closes when it is picked.
   */
  picked?: readonly T[];
  /**
   * The ids of what the caller draws of the field beside it, read as its description ahead of its error and its help: the
   * names of the values `picked`, which the closed field does not say.
   */
  describedBy?: string;
  /** The choices. `description` is a sentence under the label in the open list, for choices a name alone does not tell apart. */
  options: Array<{ label: string; value: T; icon?: React.ReactNode; description?: string }>;
  onSearch?: (query: string) => void;
  loading?: boolean;
  placeholder?: string;
  emptyMessage?: string;
  /**
   * Why the options could not be read (`EntitySearch.unread`). `denied` closes the picker and says
   * under the field that this account may not read the list; `failed` says so in the open list, with
   * a retry where `onRetry` is given. Neither is drawn as "no results".
   */
  unread?: OptionsUnread;
  onRetry?: () => void;
  /** When true, options are rendered as-is from the server — local filtering is skipped. */
  serverSearch?: boolean;
  /** When set, an expand button renders in the trigger (e.g. to open a full search dialog). */
  onExpand?: () => void;
  /** Rendered below the option list (e.g. a "more results" hint). */
  footer?: React.ReactNode;
  /**
   * The suffix control only reads (it opens the chosen record), so it stays enabled while the field
   * is disabled: the field then disables its own control and leaves the group around it enabled.
   */
  suffixReads?: boolean;
}

/**
 * Searchable dropdown field with popover-based filtering.
 * Trigger displays selected value as text; search input is inside the popover.
 *
 * @example
 * ```tsx
 * <ComboboxField
 *   label="Country"
 *   value={country}
 *   onChange={setCountry}
 *   options={countries}
 *   onSearch={searchCountries}
 *   loading={isSearching}
 * />
 * ```
 */
export function ComboboxField<T extends string = string>({
  value,
  onChange,
  picked,
  describedBy: describedByCaller,
  options,
  onSearch,
  loading = false,
  placeholder,
  emptyMessage,
  unread,
  onRetry,
  serverSearch,
  onExpand,
  footer,
  suffixReads,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  warning,
  className,
  ...variantProps
}: ComboboxFieldProps<T>) {
  const { Input, Popover, PopoverContent } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  // A list this account may not read opens nothing: there is no search to offer.
  const closed = disabled || unread === "denied";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Nothing was searched for where the list itself is empty: "no results" there reads as a search that failed.
  const noResultsMessage = emptyMessage ?? t(options.length === 0 && query.trim() === "" ? "filter.noOptions" : "field.noResults");
  const [highlighted, setHighlighted] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();

  const selectPlaceholder = placeholder ?? t("field.selectOption");
  const searchPlaceholder = t("field.searchOption");
  // The open panel lies outside the field, so it says itself whose list it is.
  const listName = label || t("field.optionList");
  const pointerMoved = usePointerMoved();

  const listedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value],
  );
  // A caller that searches hands the rows of the query alone, and the chosen value is seldom among
  // them: its option is kept by its value, so the trigger goes on naming it. The list's own words
  // come first, and a value that went, or became another, takes the kept option with it.
  const [keptOption, setKeptOption] = useState(listedOption);
  const selectedOption = listedOption ?? (keptOption?.value === value ? keptOption : undefined);
  if (selectedOption?.value !== keptOption?.value || selectedOption?.label !== keptOption?.label) setKeptOption(selectedOption);

  const filtered = useMemo(() => {
    if (serverSearch) return options;
    if (!query) return options;
    const lower = query.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(lower));
  }, [options, query, serverSearch]);

  // The rows a caller's search has not answered yet: those that stood when the last key was typed.
  // They go on standing until the caller hands others or says that it is loading. `of` is what they
  // answered: a search typed back to it is asked for nothing new, and no answer comes.
  const [awaited, setAwaited] = useState<{ readonly rows: typeof options; readonly of: string } | null>(null);
  if (awaited !== null && (loading || awaited.rows !== options)) setAwaited(null);
  const unanswered = loading || unread !== undefined || awaited?.rows === options;
  // Enter pressed ahead of the answer, which decides what it picks.
  const [entered, setEntered] = useState(false);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const q = e.target.value;
      setQuery(q);
      setEntered(false);
      if (serverSearch) {
        const of = awaited?.of ?? query;
        setAwaited(q.trim() === of.trim() ? null : { rows: options, of });
      }
      onSearch?.(q);
    },
    [onSearch, serverSearch, options, awaited, query],
  );

  function emptySearch() {
    setQuery("");
    setAwaited(null);
    setEntered(false);
  }

  // A field that collects several values keeps its list open: the reader came to pick more than one.
  const collects = picked !== undefined;
  const isPicked = (optValue: T) => (picked ? picked.includes(optValue) : optValue === value);

  function handleSelect(optValue: T) {
    onChange(optValue);
    if (collects) return;
    // The search box stands empty the next time the list opens, so the rows go back to an empty search.
    if (serverSearch && query !== "") onSearch?.("");
    emptySearch();
    setOpen(false);
  }

  // Keep the keyboard highlight on a real row as the visible set changes
  // (typing, async server results, reopening). The set is compared by its values: a caller that
  // hands a new array of the same options on every render moves nothing, so the cursor stays on
  // the row just picked.
  const visibleKey = useMemo(() => filtered.map((option) => option.value).join("\u0000"), [filtered]);
  useEffect(() => {
    setHighlighted(0);
  }, [query, visibleKey, open]);

  // The rows that stood when Enter was pressed answered an earlier search, so none of them is what the
  // reader named. The answer picks for them where it is one row; of several the reader chooses.
  useEffect(() => {
    if (!entered || unanswered) return;
    setEntered(false);
    const [only, ...others] = filtered;
    if (only && others.length === 0 && !(collects && isPicked(only.value))) handleSelect(only.value);
  });

  // Keep the highlighted row visible while arrowing through a long list.
  useEffect(() => {
    listRef.current
      ?.querySelector('[data-highlighted="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [highlighted]);

  // Not memoised: it calls the caller's `onChange` of this render. A field that collects several
  // values is picked from more than once while open, and a kept copy would report against the
  // list as it stood at an earlier pick.
  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setEntered(false);
      if (filtered.length === 0) return;
      const delta = e.key === "ArrowDown" ? 1 : -1;
      setHighlighted((prev) => (prev + delta + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      // Always swallow Enter — the field lives inside forms and must never submit them.
      e.preventDefault();
      if (unanswered) {
        setEntered(unread === undefined && query.trim() !== "");
        return;
      }
      const option = filtered[highlighted];
      if (option) handleSelect(option.value);
    }
  }

  function handleClear() {
    onChange(null);
    emptySearch();
    if (serverSearch) onSearch?.("");
  }

  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      error={error}
      warning={unread === "denied" ? t("field.optionsDenied") : warning}
      description={description}
      required={required}
      // A disabled group disables everything in it, a suffix that only reads included.
      disabled={suffixReads ? undefined : disabled}
      className={className}
      {...variantProps}
    >
      {({ id, labelId, describedBy }) => (
        // Modal, so the search box holds its own focus scope: a non-modal popover portalled out of a
        // dialog leaves focus to the dialog's trap, which pulls it back to the trigger on every press
        // and closes the list, so a picker inside a dialog could never be searched.
        <Popover
          modal
          open={open}
          onOpenChange={(v) => {
            if (closed) return;
            setOpen(v);
            if (!v) {
              emptySearch();
              // Server-search callers hold the query externally — reset it too so a
              // re-open starts from the default result set, matching the empty input.
              if (serverSearch) onSearch?.("");
            }
          }}
        >
          <SelectFieldTrigger
            id={id}
            labelId={labelId}
            describedBy={describedByIds(describedByCaller, describedBy)}
            open={open}
            disabled={closed}
            error={error}
            clearAction={
              value && !disabled ? (
                <button
                  type="button"
                  onClick={handleClear}
                  className="flex h-5 w-5 shrink-0 items-center justify-center"
                  {...slotAttributes(fieldClearButtonStyle, {})}
                  aria-label={label ? t("filter.clearField", { label }) : t("field.clearSelection")}
                >
                  <svg
                    width="15"
                    height="15"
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
              ) : undefined
            }
            expandAction={
              onExpand && !disabled ? (
                <button
                  type="button"
                  onClick={onExpand}
                  className="flex h-5 w-5 shrink-0 items-center justify-center"
                  {...slotAttributes(fieldClearButtonStyle, {})}
                  aria-label={t("field.expandSearch")}
                  title={t("field.expandSearch")}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 15 15"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-3 w-3"
                  >
                    <path
                      d="M2 2.5C2 2.22386 2.22386 2 2.5 2H5.5C5.77614 2 6 2.22386 6 2.5C6 2.77614 5.77614 3 5.5 3H3V5.5C3 5.77614 2.77614 6 2.5 6C2.22386 6 2 5.77614 2 5.5V2.5ZM9 2.5C9 2.22386 9.22386 2 9.5 2H12.5C12.7761 2 13 2.22386 13 2.5V5.5C13 5.77614 12.7761 6 12.5 6C12.2239 6 12 5.77614 12 5.5V3H9.5C9.22386 3 9 2.77614 9 2.5ZM2.5 9C2.77614 9 3 9.22386 3 9.5V12H5.5C5.77614 12 6 12.2239 6 12.5C6 12.7761 5.77614 13 5.5 13H2.5C2.22386 13 2 12.7761 2 12.5V9.5C2 9.22386 2.22386 9 2.5 9ZM12.5 9C12.7761 9 13 9.22386 13 9.5V12.5C13 12.7761 12.7761 13 12.5 13H9.5C9.22386 13 9 12.7761 9 12.5C9 12.2239 9.22386 12 9.5 12H12V9.5C12 9.22386 12.2239 9 12.5 9Z"
                      fill="currentColor"
                      fillRule="evenodd"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              ) : undefined
            }
          >
            <span
              className="flex min-w-0 flex-1 items-center"
              {...slotAttributes(comboboxLabelStyle, { empty: !value })}
            >
              {selectedOption?.icon}
              {/* The text in its own box: a bare text node of a flex row cannot draw an ellipsis. */}
              <span className="truncate">{value ? selectedOption?.label ?? "" : selectPlaceholder}</span>
            </span>
          </SelectFieldTrigger>
          <PopoverContent
            flush
            className="w-[var(--radix-popover-trigger-width)]"
            align="start"
            aria-label={listName}
            // Opening puts the reader in the search box, so typing straight after the press narrows
            // the list instead of landing on the trigger.
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              (e.currentTarget as HTMLElement | null)?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
            }}
          >
            <Stack gap="none" {...partAttributes(comboboxPanelStyle, {})}>
              <Input
                type="search"
                role="combobox"
                aria-label={label ? t("field.searchIn", { label }) : searchPlaceholder}
                aria-expanded
                aria-autocomplete="list"
                value={query}
                onChange={handleInputChange}
                onKeyDown={handleInputKeyDown}
                placeholder={searchPlaceholder}
                {...partAttributes(comboboxSearchStyle, {})}
                autoFocus
                aria-controls={listboxId}
                aria-activedescendant={!loading && filtered.length > 0 ? `${listboxId}-${highlighted}` : undefined}
              />
              <ul className="max-h-60 overflow-y-auto" role="listbox" aria-label={listName} id={listboxId} ref={listRef} aria-multiselectable={collects || undefined}>
                {loading && (
                  <li
                    className="flex items-center justify-center"
                    {...slotAttributes(comboboxStatusStyle, { kind: "loading" })}
                  >
                    <svg
                      className="h-4 w-4"
                      {...slotAttributes(comboboxSpinnerStyle, {})}
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        {...slotAttributes(comboboxSpinnerTrackStyle, {})}
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        {...slotAttributes(comboboxSpinnerArcStyle, {})}
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                      />
                    </svg>
                    {t("common.loading")}
                  </li>
                )}
                {!loading && unread === undefined && filtered.length === 0 && (
                  <li {...slotAttributes(comboboxStatusStyle, { kind: "empty" })}>
                    {noResultsMessage}
                  </li>
                )}
                {!loading &&
                  filtered.map((opt, index) => (
                    <li
                      key={opt.value}
                      id={`${listboxId}-${index}`}
                      role="option"
                      aria-selected={isPicked(opt.value)}
                      data-highlighted={index === highlighted || undefined}
                      className="relative flex cursor-pointer select-none items-center"
                      {...slotAttributes(comboboxOptionStyle, {
                        cursor: index === highlighted,
                        chosen: isPicked(opt.value),
                      })}
                      // While the list stays open the focus stays in the search box, so the reader
                      // types the next search without pressing the box again.
                      onMouseDown={collects ? (e) => e.preventDefault() : undefined}
                      onClick={() => handleSelect(opt.value)}
                      onMouseMove={(e) => {
                        if (pointerMoved(e)) setHighlighted(index);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          handleSelect(opt.value);
                        }
                      }}
                    >
                      <span
                        className="flex min-w-0 flex-1 items-center"
                        {...slotAttributes(comboboxLabelStyle, {})}
                      >
                        {opt.icon}
                        <span {...slotAttributes(comboboxOptionTextStyle, {})}>
                          {opt.label}
                          {opt.description ? (
                            <span className="block" {...slotAttributes(fieldOptionHintStyle, {})}>
                              {opt.description}
                            </span>
                          ) : null}
                        </span>
                      </span>
                      {/* Trailing check keeps every row's icon/label aligned to the same left edge. */}
                      {isPicked(opt.value) && (
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 15 15"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 shrink-0"
                          {...slotAttributes(comboboxCheckStyle, {})}
                        >
                          <path
                            d="M11.4669 3.72684C11.7558 3.91574 11.8369 4.30308 11.648 4.59198L7.39799 11.092C7.29783 11.2452 7.13556 11.3467 6.95402 11.3699C6.77247 11.3931 6.58989 11.3354 6.45446 11.2124L3.70446 8.71241C3.44905 8.48022 3.43023 8.08494 3.66242 7.82953C3.89461 7.57412 4.28989 7.5553 4.5453 7.78749L6.75292 9.79441L10.6018 3.90792C10.7907 3.61902 11.178 3.53795 11.4669 3.72684Z"
                            fill="currentColor"
                            fillRule="evenodd"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </li>
                  ))}
              </ul>
              <SearchedListStatus query={query} count={filtered.length} none={noResultsMessage} unanswered={unanswered} />
              {!loading && unread === "failed" && <OptionsFailure onRetry={onRetry} />}
              {footer}
            </Stack>
          </PopoverContent>
        </Popover>
      )}
    </FieldWrapper>
  );
}
