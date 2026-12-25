import { type ComponentPropsWithRef, type RefObject, forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { Command as CommandPrimitive, useCommandState } from "cmdk";
import { useTranslation } from "@simplix-react/i18n/react";

import { cn } from "../../utils/cn";
import { assignRefs } from "../../utils/compose-refs";
import { slotAttributes } from "../../design/slot-style";
import {
  commandEmptyStyle,
  commandGroupStyle,
  commandInputIconStyle,
  commandInputStyle,
  commandInputWrapperStyle,
  commandItemStyle,
  commandSeparatorStyle,
  commandStyle,
} from "./command.style";
import { MagnifyingGlassIcon } from "../../crud/shared/icons";
import { SearchedListStatus } from "./searched-list-status";

const Command = forwardRef<HTMLDivElement, ComponentPropsWithRef<typeof CommandPrimitive>>(
  ({ className, ...props }, ref) => (
    <CommandPrimitive
      ref={ref}
      className={cn("flex h-full w-full flex-col overflow-hidden", className)}
      {...props}
      {...slotAttributes(commandStyle, {})}
    />
  ),
);
Command.displayName = "Command";

const CommandInput = forwardRef<HTMLInputElement, ComponentPropsWithRef<typeof CommandPrimitive.Input>>(
  ({ className, ...props }, ref) => (
    <div
      className="flex items-center"
      cmdk-input-wrapper=""
      {...slotAttributes(commandInputWrapperStyle, {})}
    >
      <MagnifyingGlassIcon
        className="h-4 w-4 shrink-0"
        {...slotAttributes(commandInputIconStyle, {})}
      />
      <CommandPrimitive.Input
        ref={ref}
        className={cn("flex w-full disabled:cursor-not-allowed", className)}
        {...props}
        {...slotAttributes(commandInputStyle, {})}
      />
    </div>
  ),
);
CommandInput.displayName = "CommandInput";

/**
 * Tells what a typed search left in the list, which cmdk draws and does not say. It is read off the
 * list as it stands: a row that stands in for others (loading, a word too short) is a row to cmdk.
 */
function CommandListStatus({ list, busy }: { list: RefObject<HTMLDivElement | null>; busy: boolean }) {
  const query = useCommandState((state) => state.search);
  // Renders this again as the rows change; the rows themselves are counted below.
  useCommandState((state) => state.filtered.count);
  const [drawn, setDrawn] = useState({ count: 0, none: "" });
  useEffect(() => {
    const count = list.current?.querySelectorAll('[cmdk-item]:not([aria-disabled="true"])').length ?? 0;
    const none = list.current?.querySelector("[cmdk-empty]")?.textContent ?? "";
    setDrawn((before) => (before.count === count && before.none === none ? before : { count, none }));
  });
  return (
    <span className="relative">
      <SearchedListStatus query={query} count={drawn.count} none={drawn.none} unanswered={busy || query.trim() === ""} />
    </span>
  );
}

/** The rows of a {@link Command}. `aria-busy` marks rows that do not answer the typed text yet: they are not told as its answer. */
const CommandList = forwardRef<HTMLDivElement, ComponentPropsWithRef<typeof CommandPrimitive.List>>(
  ({ className, label, ...props }, ref) => {
    const { t } = useTranslation("simplix/ui");
    const list = useRef<HTMLDivElement>(null);
    const listRef = useCallback((node: HTMLDivElement | null) => assignRefs(node, list, ref), [ref]);
    const busy = props["aria-busy"];
    return (
      <>
        <CommandPrimitive.List
          ref={listRef}
          className={cn("max-h-75 overflow-y-auto overflow-x-hidden", className)}
          // cmdk names the listbox "Suggestions" in English when no label is given; a screen with a
          // more specific name passes its own.
          label={label ?? t("field.optionList")}
          {...props}
        />
        <CommandListStatus list={list} busy={busy === true || busy === "true"} />
      </>
    );
  },
);
CommandList.displayName = "CommandList";

const CommandEmpty = forwardRef<HTMLDivElement, ComponentPropsWithRef<typeof CommandPrimitive.Empty>>(
  (props, ref) => (
    <CommandPrimitive.Empty
      ref={ref}
      {...props}
      {...slotAttributes(commandEmptyStyle, {})}
    />
  ),
);
CommandEmpty.displayName = "CommandEmpty";

const CommandGroup = forwardRef<HTMLDivElement, ComponentPropsWithRef<typeof CommandPrimitive.Group>>(
  ({ className, ...props }, ref) => (
    <CommandPrimitive.Group
      ref={ref}
      className={cn("overflow-hidden", className)}
      {...props}
      {...slotAttributes(commandGroupStyle, {})}
    />
  ),
);
CommandGroup.displayName = "CommandGroup";

const CommandSeparator = forwardRef<HTMLDivElement, ComponentPropsWithRef<typeof CommandPrimitive.Separator>>(
  ({ className, ...props }, ref) => (
    <CommandPrimitive.Separator
      ref={ref}
      className={cn("h-px", className)}
      {...props}
      {...slotAttributes(commandSeparatorStyle, {})}
    />
  ),
);
CommandSeparator.displayName = "CommandSeparator";

const CommandItem = forwardRef<HTMLDivElement, ComponentPropsWithRef<typeof CommandPrimitive.Item>>(
  ({ className, ...props }, ref) => (
    <CommandPrimitive.Item
      ref={ref}
      className={cn(
        "relative flex cursor-default select-none items-center data-[disabled=true]:pointer-events-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
      {...slotAttributes(commandItemStyle, {})}
    />
  ),
);
CommandItem.displayName = "CommandItem";

export {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
};
