import type { ReactNode } from "react";
import { cn } from "../../utils/cn";
import { slotAttributes } from "../../design/slot-style";
import { useTableCardFrame } from "./table-card-frame";
import {
  emptyStateActionStyle,
  emptyStateDescriptionStyle,
  emptyStateFooterStyle,
  emptyStateIconStyle,
  emptyStateSpacerStyle,
  emptyStateStyle,
  emptyStateTitleStyle,
} from "./empty-state.style";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  /**
   * Vertical weight. `"default"` fills an empty page or table body; `"sm"` is for
   * a panel section, where a full-height placeholder pushes the real content
   * off-screen for a state that carries no information.
   */
  size?: "default" | "sm";
  /**
   * The tint the icon's badge is painted with, where the KIND of state has a colour.
   *
   * <p>A caller wanting one used to wrap the icon in a badge of its own, which landed inside the
   * badge this already draws — two nested circles, the inner one an inline element that a
   * `rounded-full` stretches into an oval. The tint belongs to the badge that exists rather than
   * to a second one.
   */
  iconClassName?: string;
  /**
   * Attributes for the icon's badge beside {@link iconClassName}, such as the `data-part` marks a
   * caller's design declaration draws the tint with (`partAttributes`).
   */
  iconAttributes?: Readonly<Record<string, string>>;
  /**
   * A quiet line under the actions — a status number, a correlation id, whatever support reads and
   * the operator does not act on.
   */
  footer?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  size = "default",
  iconClassName,
  iconAttributes,
  footer,
  className,
}: EmptyStateProps) {
  const compact = size === "sm";
  // The table card owns its frame, including when a custom list empty slot draws this state.
  const bordered = !useTableCardFrame()?.framed;
  return (
    // The state takes what its container leaves (`flex-1`, `self-stretch`) and stands in the middle
    // of it both ways. `min-h-0` lets a short container size it below its full weight: the spacers
    // give up their room first, and where even the statement does not fit, `justify-center-safe`
    // keeps its top in view and the rest runs downward into the container's scroll, never above it.
    // A container that is not a flex box sizes it by what it holds, spacers included. What it says
    // never shrinks (`shrink-0` on each part): squeezed, the badge would draw an oval.
    <div
      className={cn("flex min-h-0 flex-1 flex-col items-center justify-center-safe self-stretch", className)}
      {...slotAttributes(emptyStateStyle, { size, bordered })}
    >
      {/* `order-first` / `order-last`: whatever a design draws inside the state as generated content
          (a badge for a state with no icon) stays between the two. */}
      <div aria-hidden className="order-first" {...slotAttributes(emptyStateSpacerStyle, { size })} />
      {icon && (
        <div
          className={cn(
            // `inline-flex` with the glyph centred, so the badge is a circle whatever is put in
            // it. As a plain block with padding it took the icon's own line box, and an icon of a
            // different aspect drew an oval.
            "inline-flex shrink-0 items-center justify-center",
            compact ? "size-9 [&_svg]:size-5" : "size-16 [&_svg]:size-8",
            iconClassName,
          )}
          {...iconAttributes}
          {...slotAttributes(emptyStateIconStyle, { size })}
        >
          {icon}
        </div>
      )}
      {/* `break-keep`: a centred sentence that wraps inside a Korean word reads as two words, and
          the narrow widths where it wraps at all are where it happens. A word wider than the box
          (a long address, a clause of a language without spaces) breaks rather than leaving it. */}
      <p className="max-w-full shrink-0 break-keep [overflow-wrap:anywhere]" {...slotAttributes(emptyStateTitleStyle, { size })}>{title}</p>
      {description && (
        <p className="w-full shrink-0 break-keep [overflow-wrap:anywhere]" {...slotAttributes(emptyStateDescriptionStyle, { size })}>{description}</p>
      )}
      {action && <div className="shrink-0" {...slotAttributes(emptyStateActionStyle, { size })}>{action}</div>}
      {footer && (
        <p className="shrink-0" {...slotAttributes(emptyStateFooterStyle, { size })}>
          {footer}
        </p>
      )}
      <div aria-hidden className="order-last" {...slotAttributes(emptyStateSpacerStyle, { size })} />
    </div>
  );
}
