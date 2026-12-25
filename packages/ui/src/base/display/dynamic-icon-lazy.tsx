import { type ComponentRef, type ReactElement, forwardRef } from "react";
import type { LucideIcon, LucideProps } from "lucide-react";
import type { IconName } from "lucide-react/dynamic";

import { latePart, LatePartSlot } from "./late-part";

/** Props for the {@link DynamicIconLazy} component. */
export interface DynamicIconLazyProps extends Omit<LucideProps, "ref"> {
  /** Lucide icon name in kebab-case (e.g. "folder", "user-circle"). */
  name: IconName;
  /** Rendered while the glyph loads or when the name cannot be resolved (lucide pass-through). */
  fallback?: () => ReactElement | null;
}

const innerIcon = latePart(() => import("lucide-react/dynamic").then((m) => m.DynamicIcon));

/**
 * Name-based lucide icon that defers the dynamic icon registry.
 *
 * `lucide-react/dynamic` ships a full-catalog import map, so a static import
 * anywhere in an eagerly-loaded module drags the whole registry into the
 * initial bundle. Every name-based icon render in the framework goes through
 * this wrapper instead — the registry (and the glyph) loads on first mount. A registry that could not
 * be fetched leaves the glyph out, and the screen around it stands.
 */
export const DynamicIconLazy = forwardRef<ComponentRef<LucideIcon>, DynamicIconLazyProps>(
  ({ name, ...props }, ref) => (
    <LatePartSlot part={innerIcon} pending={null} failed={() => props.fallback?.() ?? null}>
      {(Inner) => <Inner name={name} {...props} ref={ref} />}
    </LatePartSlot>
  ),
);
DynamicIconLazy.displayName = "DynamicIconLazy";

export type { IconName };
