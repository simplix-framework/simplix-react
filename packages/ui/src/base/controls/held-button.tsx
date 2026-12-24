import { type ComponentPropsWithoutRef, type MouseEvent, forwardRef, useState } from "react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../overlay/tooltip";

/** Props for {@link HeldButton}. */
export interface HeldButtonProps extends ComponentPropsWithoutRef<"button"> {
  /** Why the button cannot be pressed now. */
  readonly reason: string;
}

/**
 * A button that cannot be pressed now and says why to every reader.
 *
 * <p>A `disabled` button takes no focus and hears no press, so a reason hung on it is read by a
 * mouse alone: a keyboard passes over it and a touch screen has nothing to hover. This one is
 * `aria-disabled` instead. It stands in the tab order, does nothing when pressed, and shows its
 * reason on a hover, on the focus and on a press.
 *
 * <p>Whatever a trigger around it would do on a press (open a menu, a popover) is dropped with its
 * own handler, a form it would submit is not submitted, and the press goes no further up, as a
 * press on a disabled button never did: the row it stands on does not open.
 */
export const HeldButton = forwardRef<HTMLButtonElement, HeldButtonProps>(
  (
    {
      reason,
      children,
      title: _title,
      onClick: _onClick,
      onDoubleClick: _onDoubleClick,
      onPointerDown: _onPointerDown,
      onPointerUp: _onPointerUp,
      onMouseDown: _onMouseDown,
      onMouseUp: _onMouseUp,
      onKeyDown: _onKeyDown,
      onKeyUp: _onKeyUp,
      ...rest
    },
    ref,
  ) => {
    const [open, setOpen] = useState(false);
    // The tooltip closes on a press of its trigger. A prevented press is left to this handler.
    const say = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      setOpen(true);
    };
    return (
      <TooltipProvider>
        <Tooltip open={open} onOpenChange={setOpen}>
          <TooltipTrigger asChild onClick={say}>
            <button ref={ref} type="button" aria-description={reason} {...rest} aria-disabled="true">
              {children}
            </button>
          </TooltipTrigger>
          <TooltipContent>{reason}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  },
);

HeldButton.displayName = "HeldButton";
