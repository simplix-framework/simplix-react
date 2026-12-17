import { defineSlotStyle } from "../../design/slot-style";

/** The icon picker's default trigger button. Drawn by `theme/designs/classic.css`; see {@link defineSlotStyle}. */
export const iconPickerTriggerStyle = defineSlotStyle({
  slot: "icon-picker-trigger",
  base: "gap-2 rounded-md border px-3 text-sm transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50 focus-visible:outline-none focus-visible:shadow-[var(--focus-halo)]",
  variants: {},
  defaultVariants: {},
});

/** The box around the search input and its magnifier, above the category list and the grid. */
export const iconPickerSearchStyle = defineSlotStyle({
  slot: "icon-picker-search",
  base: "mb-2",
  variants: {},
  defaultVariants: {},
});

/** The magnifier inside the search box. */
export const iconPickerSearchIconStyle = defineSlotStyle({
  slot: "icon-picker-search-icon",
  base: "text-muted-foreground",
  variants: {},
  defaultVariants: {},
});

/** The search input, padded on the left for the magnifier: a part on the input, which carries its own slot. */
export const iconPickerSearchInputStyle = defineSlotStyle({
  slot: "icon-picker-search-input",
  as: "part",
  base: "pl-8",
  variants: {},
  defaultVariants: {},
});

/** The category list and icon grid side by side. */
export const iconPickerBodyStyle = defineSlotStyle({
  slot: "icon-picker-body",
  base: "gap-3",
  variants: {},
  defaultVariants: {},
});

/** The scrolling category column. */
export const iconPickerCategoriesStyle = defineSlotStyle({
  slot: "icon-picker-categories",
  base: "border-r pr-2",
  variants: {},
  defaultVariants: {},
});

/** The stack of category buttons. */
export const iconPickerCategoryListStyle = defineSlotStyle({
  slot: "icon-picker-category-list",
  base: "space-y-0.5",
  variants: {},
  defaultVariants: {},
});

/** One category button. */
export const iconPickerCategoryStyle = defineSlotStyle({
  slot: "icon-picker-category",
  base: "rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-accent hover:text-accent-foreground",
  variants: {
    selected: {
      true: "bg-primary/10 font-medium text-primary",
      false: "text-muted-foreground",
    },
  },
  defaultVariants: { selected: false },
});

/** The icon count pill in a category button. */
export const iconPickerCategoryCountStyle = defineSlotStyle({
  slot: "icon-picker-category-count",
  base: "rounded-full bg-muted px-1.5 text-(length:--fs-2xs) leading-(--lh-2xs)",
  variants: {
    spaced: { true: "ml-1", false: "" },
  },
  defaultVariants: { spaced: false },
});

/** The message shown when no icon matches. */
export const iconPickerEmptyStyle = defineSlotStyle({
  slot: "icon-picker-empty",
  base: "text-sm text-muted-foreground",
  variants: {},
  defaultVariants: {},
});

/** The grid of icon buttons. */
export const iconPickerGridStyle = defineSlotStyle({
  slot: "icon-picker-grid",
  base: "gap-1",
  variants: {},
  defaultVariants: {},
});

/** One icon button. */
export const iconPickerIconStyle = defineSlotStyle({
  slot: "icon-picker-icon",
  base: "rounded-md border transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:shadow-[var(--focus-halo)]",
  variants: {
    selected: {
      true: "border-primary bg-primary/10",
      false: "",
    },
  },
  defaultVariants: { selected: false },
});

/** The icon name inside an icon button's tooltip. */
export const iconPickerTooltipNameStyle = defineSlotStyle({
  slot: "icon-picker-tooltip-name",
  base: "text-xs",
  variants: {},
  defaultVariants: {},
});

/** The footer row under the picker. */
export const iconPickerFooterStyle = defineSlotStyle({
  slot: "icon-picker-footer",
  base: "mt-2 text-xs",
  variants: {},
  defaultVariants: {},
});

/** The status line in the footer. */
export const iconPickerStatusStyle = defineSlotStyle({
  slot: "icon-picker-status",
  base: "text-muted-foreground",
  variants: {},
  defaultVariants: {},
});

/** The footer's clear button. */
export const iconPickerClearStyle = defineSlotStyle({
  slot: "icon-picker-clear",
  base: "rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground [&>svg]:mr-1",
  variants: {},
  defaultVariants: {},
});

/** The loading placeholder column. */
export const iconPickerSkeletonStyle = defineSlotStyle({
  slot: "icon-picker-skeleton",
  base: "gap-2",
  variants: {},
  defaultVariants: {},
});

/** The loading placeholder grid. */
export const iconPickerSkeletonGridStyle = defineSlotStyle({
  slot: "icon-picker-skeleton-grid",
  base: "gap-2",
  variants: {},
  defaultVariants: {},
});

/** The icon picker's popover panel: a part on the popover content, which carries its own slot. */
export const iconPickerPopoverStyle = defineSlotStyle({
  slot: "icon-picker-popover",
  as: "part",
  base: "p-3",
  variants: {},
  defaultVariants: {},
});
