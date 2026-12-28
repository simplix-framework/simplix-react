import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocale } from "@simplix-react/i18n/react";
import { MagnifyingGlassIcon, XIcon } from "../../crud/shared/icons";
import { Input } from "./input";
import { SearchedListStatus } from "./searched-list-status";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../overlay/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../overlay/tooltip";
import { Skeleton } from "../display/skeleton";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import {
  iconPickerBodyStyle,
  iconPickerCategoriesStyle,
  iconPickerCategoryStyle,
  iconPickerCategoryCountStyle,
  iconPickerCategoryListStyle,
  iconPickerClearStyle,
  iconPickerEmptyStyle,
  iconPickerFooterStyle,
  iconPickerGridStyle,
  iconPickerIconStyle,
  iconPickerSkeletonStyle,
  iconPickerSkeletonGridStyle,
  iconPickerStatusStyle,
  iconPickerTooltipNameStyle,
  iconPickerTriggerStyle,
  iconPickerPopoverStyle,
  iconPickerSearchStyle,
  iconPickerSearchIconStyle,
  iconPickerSearchInputStyle,
} from "./icon-picker.style";
import type { LucideProps, LucideIcon } from "lucide-react";
// Type-only imports on purpose: the dynamic icon registry and the icon catalog
// are heavy payloads, so their runtime values are loaded lazily (see
// DynamicIconLazy and useIconsData) and must never be statically imported here.
import type { IconName } from "lucide-react/dynamic";
import { DynamicIconLazy } from "../display/dynamic-icon-lazy";
import type { IconData } from "./icon-picker/icons-data";
import {
  getIconPickerLocale,
  getCategoryName,
  interpolate,
  type IconPickerLocale,
} from "./icon-picker/locales";

export type { IconData };

/** Props for the {@link Icon} sub-component. */
export interface IconProps extends Omit<LucideProps, "ref"> {
  /** Lucide icon name in kebab-case (e.g. "folder", "user-circle"). */
  name: IconName;
}

/** Props for the {@link IconPicker} component. */
export interface IconPickerProps
  extends Omit<
    ComponentPropsWithoutRef<typeof PopoverTrigger>,
    "onSelect" | "onOpenChange" | "onChange"
  > {
  /**
   * Currently selected icon name (kebab-case). When provided the component
   * is fully controlled; omit for uncontrolled use.
   */
  value?: IconName;

  /** Called when the user selects or clears an icon. Clear emits `""`. */
  onChange?: (value: string) => void;

  /** Control the open state of the popover externally. */
  open?: boolean;

  /** Initial open state (Radix pass-through). */
  defaultOpen?: boolean;

  /** Called when the open state changes. */
  onOpenChange?: (open: boolean) => void;

  /** Placeholder text shown in the default trigger when no icon is selected. */
  triggerPlaceholder?: string;

  /**
   * Custom icon list to display, with its own categories. When omitted the built-in icons-data is
   * used. Each entry must conform to `IconData`.
   */
  iconsList?: IconData[];

  /**
   * Show the category sidebar. The window opens at the category of the chosen icon, with the icon
   * marked and in view, and at the first category where none is chosen. Without the sidebar the grid
   * opens with the first hundred icons, the chosen one ahead of them.
   * @defaultValue true
   */
  categorized?: boolean;

  /** Open the popover in a modal (Radix Popover `modal` prop). */
  modal?: boolean;

  /**
   * BCP-47 language code for the picker UI (e.g. `"ko"`, `"en"`, `"ja"`).
   * When omitted, follows the active i18n locale from {@link useLocale} (re-renders
   * on locale change). Bundled languages: ko/en/ja — unknown codes fall back to English.
   */
  lang?: string;
}

const IconRenderer = memo(({ name }: { name: IconName }) => {
  return <Icon name={name} />;
});
IconRenderer.displayName = "IconRenderer";

/** How many icons the grid opens with where no category narrows them. */
const UNCATEGORIZED_COUNT = 100;

/**
 * Stands in a column of the window and, once as the column opens, scrolls it so that its chosen button
 * is in the middle. A later render moves nothing: the reader may have scrolled on. The page around the
 * window is left where it is, which `scrollIntoView` would move too.
 */
function ChosenInView() {
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const column = mark.current?.closest<HTMLElement>("[data-icon-picker-column]");
    const chosen = column?.querySelector('[aria-pressed="true"]');
    if (!column || !chosen) return;
    const at = chosen.getBoundingClientRect();
    const frame = column.getBoundingClientRect();
    if (at.top >= frame.top && at.bottom <= frame.bottom) return;
    column.scrollTop += at.top - frame.top - (frame.height - at.height) / 2;
  }, []);
  return <span ref={mark} hidden />;
}

/**
 * The icons a search finds, those named by the term first, then those tagged with it, then those of a
 * category whose name in the reader's language holds it: names and tags are English alone.
 */
function searchIcons(icons: readonly IconData[], term: string, categoryName: (category: string) => string): IconData[] {
  const named: IconData[] = [];
  const tagged: IconData[] = [];
  const kindred: IconData[] = [];
  const categories = new Map<string, boolean>();
  const matches = (category: string) => {
    const known = categories.get(category);
    if (known !== undefined) return known;
    const found = categoryName(category).toLowerCase().includes(term);
    categories.set(category, found);
    return found;
  };
  for (const icon of icons) {
    if (icon.name.includes(term)) named.push(icon);
    else if (icon.tags.some((tag) => tag.toLowerCase().includes(term))) tagged.push(icon);
    else if (icon.categories.some(matches)) kindred.push(icon);
  }
  return [...named, ...tagged, ...kindred];
}

const IconsColumnSkeleton = () => {
  return (
    <div
      className="flex w-full flex-col"
      {...slotAttributes(iconPickerSkeletonStyle, {})}
    >
      <Skeleton className="h-4 w-1/2" />
      <div
        className="grid w-full grid-cols-6"
        {...slotAttributes(iconPickerSkeletonGridStyle, {})}
      >
        {Array.from({ length: 30 }).map((_, i) => (
          <Skeleton key={i} className="size-9" />
        ))}
      </div>
    </div>
  );
};

const useIconsData = () => {
  const [icons, setIcons] = useState<IconData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadIcons = async () => {
      setIsLoading(true);

      const [{ iconsData }, { dynamicIconImports }] = await Promise.all([
        import("./icon-picker/icons-data"),
        import("lucide-react/dynamic"),
      ]);
      if (isMounted) {
        setIcons(
          iconsData.filter((icon: IconData) => {
            return icon.name in dynamicIconImports;
          })
        );
        setIsLoading(false);
      }
    };

    loadIcons();

    return () => {
      isMounted = false;
    };
  }, []);

  return { icons, isLoading };
};

const IconPicker = forwardRef<
  ComponentRef<typeof PopoverTrigger>,
  IconPickerProps
>(
  (
    {
      value,
      onChange,
      open,
      defaultOpen,
      onOpenChange,
      children,
      triggerPlaceholder,
      iconsList,
      categorized = true,
      modal = false,
      lang,
      ...props
    },
    ref
  ) => {
    const activeLocale = useLocale();
    const locale = useMemo<IconPickerLocale>(() => {
      return getIconPickerLocale(lang ?? activeLocale);
    }, [lang, activeLocale]);

    const [selectedIcon, setSelectedIcon] = useState<IconName | undefined>(
      undefined
    );
    const [isOpen, setIsOpen] = useState(defaultOpen || false);
    const chosenIcon = value || selectedIcon;
    // The category the reader pressed since the window opened; until then it is the chosen icon's.
    const [pressedCategory, setPressedCategory] = useState<string | null>(
      null
    );
    const { icons, isLoading } = useIconsData();
    const isLoadingIcons = isLoading && !iconsList;

    const iconsToUse = useMemo(() => iconsList || icons, [iconsList, icons]);

    const { categories, categoryCounts } = useMemo(() => {
      const counts: Record<string, number> = {};
      iconsToUse.forEach((icon) => {
        icon.categories.forEach((cat) => {
          counts[cat] = (counts[cat] || 0) + 1;
        });
      });
      return { categories: Object.keys(counts).sort(), categoryCounts: counts };
    }, [iconsToUse]);

    const chosenData = useMemo(
      () => iconsToUse.find((icon) => icon.name === chosenIcon),
      [iconsToUse, chosenIcon]
    );
    const shownCategory = categorized
      ? (pressedCategory ?? chosenData?.categories[0] ?? categories[0] ?? null)
      : null;

    const [search, setSearch] = useState("");
    const searchTerm = search.trim().toLowerCase();

    // A search looks through every icon, whichever category is open.
    const filteredIcons = useMemo(() => {
      if (searchTerm) return searchIcons(iconsToUse, searchTerm, (category) => getCategoryName(locale, category));
      if (shownCategory) return iconsToUse.filter((icon) => icon.categories.includes(shownCategory));
      const rest = chosenData ? iconsToUse.filter((icon) => icon !== chosenData) : iconsToUse;
      return [...(chosenData ? [chosenData] : []), ...rest].slice(0, UNCATEGORIZED_COUNT);
    }, [shownCategory, searchTerm, iconsToUse, chosenData, locale]);

    const handleValueChange = useCallback(
      (icon: IconName) => {
        if (value === undefined) {
          setSelectedIcon(icon);
        }
        onChange?.(icon);
      },
      [value, onChange]
    );

    const handleOpenChange = useCallback(
      (newOpen: boolean) => {
        setPressedCategory(null);
        setSearch("");
        if (open === undefined) {
          setIsOpen(newOpen);
        }
        onOpenChange?.(newOpen);
      },
      [open, onOpenChange]
    );

    const handleIconClick = useCallback(
      (iconName: IconName) => {
        handleValueChange(iconName);
        setIsOpen(false);
        setPressedCategory(null);
        setSearch("");
      },
      [handleValueChange]
    );

    const handleCategoryClick = useCallback((category: string) => {
      setPressedCategory(category);
      setSearch("");
    }, []);

    const handleClear = useCallback(() => {
      if (value === undefined) {
        setSelectedIcon(undefined);
      }
      // The window stays at the category it shows: it was the taken icon that had opened it.
      setPressedCategory(shownCategory);
      onChange?.("");
    }, [value, onChange, shownCategory]);

    const handleWheel = useCallback((e: React.WheelEvent) => {
      e.stopPropagation();
      const target = e.currentTarget as HTMLElement;
      target.scrollTop += e.deltaY;
    }, []);

    const statusText = useMemo(() => {
      if (searchTerm) return interpolate(locale.iconsCount, { count: filteredIcons.length });
      if (!shownCategory) return locale.selectCategory;
      return interpolate(locale.iconsInCategory, {
        count: filteredIcons.length,
        category: getCategoryName(locale, shownCategory),
      });
    }, [filteredIcons.length, searchTerm, shownCategory, locale]);

    return (
      <Popover
        open={open ?? isOpen}
        onOpenChange={handleOpenChange}
        modal={modal}
      >
        <PopoverTrigger ref={ref} asChild {...props}>
          {children || (
            <button
              type="button"
              className="flex h-9 items-center disabled:cursor-not-allowed"
              {...slotAttributes(iconPickerTriggerStyle, {})}
            >
              {chosenIcon ? (
                <>
                  <Icon name={chosenIcon} />
                  {chosenIcon}
                </>
              ) : (
                triggerPlaceholder || locale.triggerPlaceholder
              )}
            </button>
          )}
        </PopoverTrigger>
        <PopoverContent
          className="w-140 max-w-[calc(100vw-32px)]"
          aria-label={triggerPlaceholder || locale.triggerPlaceholder}
          {...partAttributes(iconPickerPopoverStyle, {})}
        >
          <div className="relative" {...slotAttributes(iconPickerSearchStyle, {})}>
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2"
              {...slotAttributes(iconPickerSearchIconStyle, {})}
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale.searchPlaceholder}
              // A placeholder disappears as the reader types; the label names the box throughout.
              aria-label={locale.searchPlaceholder}
              {...partAttributes(iconPickerSearchInputStyle, {})}
            />
          </div>
          <div className="flex" {...slotAttributes(iconPickerBodyStyle, {})}>
            {/* Category List - Left Side */}
            {categorized && (
              <div
                className="h-80 w-36 shrink-0 overflow-y-auto overflow-x-hidden"
                data-icon-picker-column=""
                onWheel={handleWheel}
                {...slotAttributes(iconPickerCategoriesStyle, {})}
              >
                <div {...slotAttributes(iconPickerCategoryListStyle, {})}>
                  {categories.length > 0 ? <ChosenInView /> : null}
                  {categories.map((category) => {
                    // A search looks through every icon, so no category is what the grid shows then.
                    const shown = shownCategory === category && !searchTerm;
                    return (
                      <button
                        key={category}
                        type="button"
                        aria-pressed={shown}
                        className="flex w-full items-center justify-between"
                        {...slotAttributes(iconPickerCategoryStyle, { selected: shown })}
                        onClick={() => handleCategoryClick(category)}
                        title={getCategoryName(locale, category)}
                      >
                        <span className="truncate">
                          {getCategoryName(locale, category)}
                        </span>
                        <span
                          className="flex h-5 min-w-5 shrink-0 items-center justify-center"
                          {...slotAttributes(iconPickerCategoryCountStyle, { spaced: true })}
                        >
                          {categoryCounts[category] || 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Icons Grid - Right Side */}
            <div
              // Another category, or a search, is read from its first row.
              key={searchTerm ? "search" : `category-${shownCategory}`}
              className="h-80 flex-1 overflow-y-auto overflow-x-hidden"
              data-icon-picker-column=""
              onWheel={handleWheel}
            >
              {isLoadingIcons ? (
                <IconsColumnSkeleton />
              ) : filteredIcons.length === 0 ? (
                <div
                  className="flex h-full items-center justify-center"
                  {...slotAttributes(iconPickerEmptyStyle, {})}
                >
                  {locale.noIconsFound}
                </div>
              ) : (
                <TooltipProvider delayDuration={300}>
                  <ChosenInView />
                  <div className="grid grid-cols-6" {...slotAttributes(iconPickerGridStyle, {})}>
                    {filteredIcons.map((icon) => (
                      <Tooltip key={icon.name}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label={icon.name}
                            aria-pressed={chosenIcon === icon.name}
                            className="flex size-9 items-center justify-center"
                            {...slotAttributes(iconPickerIconStyle, {
                              selected: chosenIcon === icon.name,
                            })}
                            onClick={() =>
                              handleIconClick(icon.name as IconName)
                            }
                          >
                            <IconRenderer name={icon.name as IconName} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          <p {...slotAttributes(iconPickerTooltipNameStyle, {})}>{icon.name}</p>
                        </TooltipContent>
                      </Tooltip>
                    ))}
                  </div>
                </TooltipProvider>
              )}
            </div>
          </div>
          <SearchedListStatus query={search} count={filteredIcons.length} none={locale.noIconsFound} unanswered={isLoadingIcons} />
          {/* Footer */}
          <div
          className="flex items-center justify-between"
          {...slotAttributes(iconPickerFooterStyle, {})}
        >
          <span {...slotAttributes(iconPickerStatusStyle, {})}>
              {statusText}
            </span>
            {chosenIcon && (
              <button
                type="button"
                className="inline-flex h-7 items-center"
                {...slotAttributes(iconPickerClearStyle, {})}
                onClick={handleClear}
              >
                <XIcon className="size-3" />
                {locale.clear}
              </button>
            )}
          </div>
        </PopoverContent>
      </Popover>
    );
  }
);
IconPicker.displayName = "IconPicker";

const Icon = forwardRef<ComponentRef<LucideIcon>, IconProps>(
  ({ name, ...props }, ref) => {
    return <DynamicIconLazy name={name} {...props} ref={ref} />;
  }
);
Icon.displayName = "Icon";

export { IconPicker, Icon };
export type { IconName };
