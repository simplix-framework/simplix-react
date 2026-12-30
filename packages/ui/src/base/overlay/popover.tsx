import * as PopoverPrimitive from "@radix-ui/react-popover";
import { type ComponentPropsWithRef, forwardRef } from "react";

import { slotAttributes } from "../../design/slot-style";
import { focusTaken } from "../../hooks/focus-moves";
import { cn } from "../../utils/cn";
import { popoverContentStyle } from "./popover.style";

// Root - pass through
export const Popover = PopoverPrimitive.Root;

// Trigger - pass through
export const PopoverTrigger = PopoverPrimitive.Trigger;

// Anchor - pass through
export const PopoverAnchor = PopoverPrimitive.Anchor;

// Entry and exit motion comes from the tw-animate-css utilities. They are not part of this
// package's stylesheet, so they stay on the element: the generated design stylesheet cannot
// @apply a utility that is not defined where it is compiled.
const CONTENT_MOTION =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1 data-[state=closed]:data-[side=bottom]:slide-out-to-top-1 data-[state=closed]:data-[side=top]:slide-out-to-bottom-1 data-[state=closed]:data-[side=left]:slide-out-to-right-1 data-[state=closed]:data-[side=right]:slide-out-to-left-1";

// Content
export type PopoverContentProps = ComponentPropsWithRef<
  typeof PopoverPrimitive.Content
> & {
  /** Drops the panel padding, for a body that draws its own. */
  flush?: boolean;
};

/**
 * The panel of a popover. It is never taller than the room the window has left on its side, less a
 * small gap, and scrolls inside from there on: a long list used to run past the edge of the window,
 * where nothing scrolls. A body that keeps a part of itself in view (a foot under a list) states its
 * own column (`flex flex-col overflow-hidden`) and scrolls the list alone.
 */
export const PopoverContent = forwardRef<HTMLDivElement, PopoverContentProps>(
  ({ className, align = "center", sideOffset = 4, collisionPadding = 8, flush = false, onCloseAutoFocus, ...rest }, ref) => (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn("z-50 max-h-(--radix-popover-content-available-height) w-72 overflow-y-auto", CONTENT_MOTION, className)}
        // A press in the panel that took the reader somewhere, as to the record it opened, leaves them there.
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          if (!event.defaultPrevented && focusTaken(event.currentTarget)) event.preventDefault();
        }}
        {...rest}
        {...slotAttributes(popoverContentStyle, { flush })}
      />
    </PopoverPrimitive.Portal>
  ),
);

PopoverContent.displayName = "PopoverContent";
