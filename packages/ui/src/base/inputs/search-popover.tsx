import { useTranslation } from "@simplix-react/i18n/react";
import { useState } from "react";

import { Button } from "../controls";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../overlay";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "./command";

// ── Icons ──

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

// ── Types ──

/** A group of items with a label header. */
export interface SearchPopoverGroup<T> {
  /** Display label for the group header. */
  label: string;
  /** Items within this group. */
  items: T[];
}

/** Props for the {@link SearchPopover} component. */
export interface SearchPopoverProps<T> {
  /** Text displayed on the trigger button. */
  triggerText: string;
  /** Flat list of items (mutually exclusive with `groups`). */
  items?: T[];
  /** Grouped list of items (mutually exclusive with `items`). */
  groups?: SearchPopoverGroup<T>[];
  /** Extract display label from an item. */
  getLabel: (item: T) => string;
  /** Extract unique key from an item. */
  getKey: (item: T) => string;
  /** Called when an item is selected. */
  onSelect: (item: T) => void;
  /** Whether the trigger button is disabled. */
  disabled?: boolean;
  /** Tooltip text when disabled (e.g. max items reached). */
  disabledReason?: string;
  /** Search input placeholder. Defaults to i18n `field.searchOption`. */
  placeholder?: string;
  /** Message when no items match the search. Defaults to i18n `field.noResults`. */
  emptyMessage?: string;
  /** Popover alignment. Defaults to `"end"`. */
  align?: "start" | "center" | "end";
  /**
   * Controlled open state. When omitted the popover owns its open state internally and the
   * parent has no way to read it — pass this (with `onOpenChange`) when something outside the
   * popover depends on whether it is open, such as gating a query on the list being visible.
   */
  open?: boolean;
  /**
   * Called whenever the open state changes, in both modes. Required to drive `open`, since a
   * controlled popover no longer closes itself.
   */
  onOpenChange?: (open: boolean) => void;
}

/**
 * Searchable popover for selecting items from a flat or grouped list.
 * Uses a unified trigger button design with PlusIcon.
 *
 * @remarks
 * The open state is internal unless `open` is passed: with no `open` prop the popover opens and
 * closes itself and nothing outside it can observe that. Passing `open` makes it controlled —
 * the parent then owns every transition, including the close after a selection — and
 * `onOpenChange` fires in both modes.
 *
 * @example
 * ```tsx
 * // Flat list
 * <SearchPopover
 *   triggerText="Assign Level"
 *   items={availableLevels}
 *   getLabel={(l) => l.name}
 *   getKey={(l) => l.id}
 *   onSelect={(l) => handleAssign(l.id)}
 * />
 *
 * // Grouped list
 * <SearchPopover
 *   triggerText="Assign Door"
 *   groups={[
 *     { label: "Controller A", items: doorsA },
 *     { label: "Controller B", items: doorsB },
 *   ]}
 *   getLabel={(d) => d.name}
 *   getKey={(d) => d.id}
 *   onSelect={(d) => handleAdd(d.id)}
 * />
 * ```
 */
export function SearchPopover<T>({
  triggerText,
  items,
  groups,
  getLabel,
  getKey,
  onSelect,
  disabled = false,
  disabledReason,
  placeholder,
  emptyMessage,
  align = "end",
  open: controlledOpen,
  onOpenChange,
}: SearchPopoverProps<T>) {
  const { t } = useTranslation("simplix/ui");
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);

  const open = controlledOpen ?? uncontrolledOpen;

  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const searchPlaceholder = placeholder ?? t("field.searchOption");
  const noResultsMessage = emptyMessage ?? t("field.noResults");

  const handleSelect = (item: T) => {
    onSelect(item);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          disabledReason={disabledReason}
        >
          <PlusIcon />
          {triggerText}
        </Button>
      </PopoverTrigger>
      <PopoverContent flush className="w-60" align={align} aria-label={triggerText}>
        <Command label={searchPlaceholder}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList label={triggerText}>
            <CommandEmpty>{noResultsMessage}</CommandEmpty>
            {items ? (
              <CommandGroup>
                {items.map((item) => (
                  <CommandItem
                    key={getKey(item)}
                    value={getLabel(item)}
                    onSelect={() => handleSelect(item)}
                  >
                    {getLabel(item)}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : groups ? (
              groups.map((group, i) => (
                <CommandGroup key={group.label} heading={group.label}>
                  {i > 0 && <CommandSeparator />}
                  {group.items.map((item) => (
                    <CommandItem
                      key={getKey(item)}
                      value={getLabel(item)}
                      onSelect={() => handleSelect(item)}
                    >
                      {getLabel(item)}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
