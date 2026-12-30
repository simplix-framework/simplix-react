import { Slot } from "@radix-ui/react-slot";
import type { VariantProps } from "class-variance-authority";
import { ChevronDown } from "lucide-react";
import { type ComponentPropsWithRef, type ReactNode, forwardRef, useCallback } from "react";

import { slotAttributes, slotClassNames } from "../../design/slot-style";
import { buttonCaretStyle, buttonSpinnerStyle, buttonStyle } from "./button.style";
import { HeldButton } from "./held-button";
import { assignRefs } from "../../utils/compose-refs";
import { useKeptFocus } from "./use-kept-focus";
import { createSelfResolving } from "../../provider/self-resolving";

// `disabled:pointer-events-none` is deliberately absent. A disabled button is exactly the one a
// reader needs an explanation for. `disabledReason` gives it one that every reader can reach
// (`HeldButton`); a caller that hangs a `title` or a tooltip of its own on a disabled button still
// needs the hover, and taken out of hit-testing the button never reports one.
// Nothing is lost by allowing the hover: `disabled` on a real `<button>` already suppresses
// activation, and the pointer never reached the button before either — the click fell through to
// whatever is under it, and still does. `disabled:cursor-not-allowed` keeps the pointer saying so.
const buttonVariants = slotClassNames(buttonStyle);

export type ButtonVariants = VariantProps<typeof buttonVariants>;

export interface ButtonProps
  extends ComponentPropsWithRef<"button">,
    ButtonVariants {
  /**
   * Show loading spinner and disable button. A button that holds the focus when it goes off, by
   * this or by `disabled`, is `aria-disabled` until the focus leaves it, so a keyboard reader keeps
   * their place while the work runs.
   */
  loading?: boolean;
  /** Text to show while loading. Replaces children if provided. */
  loadingText?: ReactNode;
  /**
   * Why the button cannot be pressed now. Read only while `disabled` is set and the button is not
   * loading. The button is then `aria-disabled` in place of `disabled`: it takes the focus, does
   * nothing when pressed, and shows the reason in a tooltip on a hover, on the focus and on a press.
   * Without a reason a disabled button stays `disabled`. Not honoured with `asChild`.
   */
  disabledReason?: string;
  /**
   * Append a trailing chevron-down caret so the button reads as a menu/dropdown
   * trigger. Use on a `DropdownMenuTrigger` button. Suppressed while loading and
   * in `asChild` mode.
   */
  dropdown?: boolean;
  /**
   * Render the single child element instead of a `<button>`, merging the
   * button styling and behavior onto it (e.g. wrap a router `<Link>`). The
   * loading spinner is not composed in this mode.
   */
  asChild?: boolean;
}

export const ButtonBase = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, loadingText, disabledReason, dropdown, disabled, asChild, children, ...rest }, ref) => {
    // tone, justify and fill are not passed through: they take their declared defaults, as the
    // class-string form of this button always drew them.
    const slot = slotAttributes(buttonStyle, { variant, size });
    const [off, heldBy] = useKeptFocus(Boolean(loading || disabled), rest);
    const composedRef = useCallback((node: HTMLButtonElement | null) => assignRefs(node, heldBy, ref), [heldBy, ref]);

    // Composition mode: render the consumer's element with button styling.
    // Slot accepts a single child, so the loading spinner is not composed here.
    if (asChild) {
      return (
        <Slot ref={ref} className={className} aria-busy={loading || undefined} {...rest} {...slot}>
          {children}
        </Slot>
      );
    }

    const isIconOnly = typeof size === "string" && size.startsWith("icon");

    const spinner = loading ? (
      <span {...slotAttributes(buttonSpinnerStyle, { size })} aria-hidden="true" />
    ) : null;

    const content = loading ? (
      isIconOnly ? spinner : (
        <>
          {spinner}
          {loadingText ?? children}
        </>
      )
    ) : dropdown ? (
      <>
        {children}
        <span {...slotAttributes(buttonCaretStyle, {})}>
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </span>
      </>
    ) : (
      children
    );

    if (disabled && disabledReason && !loading) {
      return (
        <HeldButton ref={ref} className={className} reason={disabledReason} {...rest} {...slot}>
          {content}
        </HeldButton>
      );
    }

    return (
      <button
        ref={composedRef}
        // Default to type="button": an untyped <button> inside a <form> is an implicit
        // submit button per the HTML spec. An explicit `type` in rest overrides this.
        type="button"
        className={className}
        aria-busy={loading || undefined}
        {...rest}
        {...off}
        {...slot}
      >
        {content}
      </button>
    );
  },
);

ButtonBase.displayName = "Button";

export const Button = createSelfResolving("Button", ButtonBase);

export { buttonVariants };
