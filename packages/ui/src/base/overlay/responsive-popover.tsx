import type { ReactNode } from "react";

import { useHeldMediaQuery } from "../../hooks/use-held-media-query";
import { cn } from "../../utils/cn";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./dialog";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

/**
 * Viewport width at or below which overlays center as a modal dialog instead of
 * anchoring as a popover. Matches Tailwind's `sm` breakpoint boundary.
 */
export const MOBILE_MEDIA_QUERY = "(max-width: 640px)";

/**
 * Where an overlay opens as a dialog: a phone, and a window too low for what hangs under a field. A phone
 * on its side is wider than {@link MOBILE_MEDIA_QUERY}, and half of a calendar stood under its edge there.
 */
const DIALOG_MEDIA_QUERY = `${MOBILE_MEDIA_QUERY}, (max-height: 500px)`;

/** Props for the {@link ResponsivePopover} component. */
export interface ResponsivePopoverProps {
  /** Whether the overlay is open. */
  open: boolean;
  /** Called when the open state should change. */
  onOpenChange: (open: boolean) => void;
  /** The trigger element; rendered via `asChild`. */
  trigger: ReactNode;
  /** Accessible title for the mobile dialog (visually hidden). */
  title: ReactNode;
  /** Overlay body. */
  children: ReactNode;
  /** Popover alignment on desktop. @defaultValue "start" */
  align?: "start" | "center" | "end";
  /** Extra class name applied to the overlay content wrapper. */
  contentClassName?: string;
  /**
   * Opens as a popover under the trigger on a phone too, where it otherwise opens as a dialog. For
   * a picker that already stands inside a popover of its own, which a dialog would cover.
   */
  popoverOnPhone?: boolean;
  /** Decides where the focus goes as the overlay opens; left out, it goes to the first control of the body. */
  onOpenAutoFocus?: (event: Event) => void;
}

/**
 * Anchored popover on desktop, centered modal dialog on mobile.
 *
 * On viewports at or below {@link MOBILE_MEDIA_QUERY}, and in a window at most 500px
 * high, the body renders inside a centered, scrollable dialog so it can never be clipped
 * by the viewport edge the way an anchored popover can; elsewhere it renders as a normal
 * popover.
 */
export function ResponsivePopover({
  open,
  onOpenChange,
  trigger,
  title,
  children,
  align = "start",
  contentClassName,
  popoverOnPhone = false,
  onOpenAutoFocus,
}: ResponsivePopoverProps) {
  // An open picker stays what it was opened as when the window changes its width: the other overlay
  // would mount it anew, without the focus or an hour half typed.
  const { held: isMobile } = useHeldMediaQuery(DIALOG_MEDIA_QUERY, open ? "open" : undefined);

  if (isMobile && !popoverOnPhone) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <DialogContent
          showCloseButton={false}
          aria-describedby={undefined}
          flush
          // Centred and as tall as the picker: the phone's full-height frame is for a page.
          fillPhone={false}
          onOpenAutoFocus={onOpenAutoFocus}
          className={cn("w-auto max-w-[calc(100%-2rem)] max-h-[85vh] overflow-y-auto [@media(max-height:500px)]:max-h-[calc(100dvh-1rem)]", contentClassName)}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          {children}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    // modal: inside a Dialog, the dialog's scroll lock blocks wheel events on
    // body-portaled popovers; a modal popover registers its own scroll-lock
    // layer so wheel scrolling works in the calendar's option lists.
    <Popover open={open} onOpenChange={onOpenChange} modal>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        flush
        className={cn("w-auto", contentClassName)}
        align={align}
        onOpenAutoFocus={onOpenAutoFocus}
        // A panel pushed against the viewport keeps a gap from its edge instead of touching it.
        collisionPadding={8}
        style={{ maxHeight: "var(--radix-popover-content-available-height)", overflowY: "auto" }}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
