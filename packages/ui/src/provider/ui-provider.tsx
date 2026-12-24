import { type ReactNode, useContext, useLayoutEffect, useMemo } from "react";

import { StatusToneContext, type StatusToneOverrides } from "../base/status-tone-context";
import type { Design } from "../design/design";
import { baseComponents } from "./base-components";
import type { UIComponents } from "./types";
import { UIComponentContext } from "./ui-component-context";
import { UIDefaultsContext, type UIDefaults } from "./ui-defaults-context";

/**
 * Detects a compound component group from the DEFAULT's shape.
 *
 * A compound group is a plain object whose values are components. A leaf is a
 * single component — a function, or a `forwardRef`/`memo` exotic which is an
 * object carrying a `$$typeof` symbol. We therefore treat as compound any
 * non-null object that does NOT carry `$$typeof`. Detecting from the default
 * (not the override) lets a partial compound override be a plain object while a
 * leaf override stays a component, with no ambiguity.
 */
function isCompound(value: unknown): boolean {
  return (
    value != null &&
    typeof value === "object" &&
    !("$$typeof" in (value as object))
  );
}

/** Props for the {@link UIProvider} component. */
export interface UIProviderProps {
  /** Partial overrides for default base and primitive components. */
  overrides?: Partial<UIComponents>;
  /**
   * Per-tone, per-slot class overrides for the status/severity palette
   * (success/warning/danger/…). Status tones are palette-literal, so this is
   * the channel for globally retoning status colors without forking components.
   */
  statusTones?: StatusToneOverrides;
  /**
   * Prop defaults for this whole console — see {@link UIDefaults}.
   *
   * <p>Set here rather than on every screen: a default written per screen is one a new screen
   * forgets, and the screens then disagree about something the product decided once.
   */
  defaults?: Partial<UIDefaults>;
  /**
   * The design every slot is drawn in; see {@link Design}. Set it on the root provider only:
   * the provider writes `data-design` on the document element, so dialogs, popovers and toasts
   * rendered into `document.body` are drawn in it too. The design's own defaults sit under
   * {@link UIProviderProps.defaults}, which still win.
   */
  design?: Design;
  children: ReactNode;
}

/**
 * Puts a design's stylesheet on the page after the page's own stylesheets, wherever those stand.
 *
 * A page may name its stylesheet in the body, so that its start state paints before the styles
 * arrive. A style appended to the head would then come before the application's rules: it would
 * declare its cascade layers first, which reorders them for the whole page, and lose every tie
 * with a rule of equal weight that it wins when it follows. So the stylesheet follows the last
 * stylesheet link of the body, and the head's end only when the body names none.
 *
 * @param el the design's style element
 * @param previous the design stylesheet placed before this one, which this one follows
 */
function placeDesignStylesheet(el: HTMLStyleElement, previous: HTMLStyleElement | null): void {
  if (previous) {
    previous.after(el);
    return;
  }
  const inBody = document.body?.querySelectorAll('link[rel~="stylesheet"]');
  const last = inBody && inBody.length > 0 ? inBody[inBody.length - 1] : undefined;
  if (last) last.after(el);
  else document.head.appendChild(el);
}

/**
 * Provides overridable base component implementations to the component tree.
 * Supports nesting for scoped overrides.
 *
 * @example
 * ```tsx
 * <UIProvider overrides={{ Button: MyButton }} statusTones={{ success: { badge: "bg-teal-100 text-teal-800" } }}>
 *   <App />
 * </UIProvider>
 * ```
 */
export function UIProvider({ overrides, statusTones, defaults, design, children }: UIProviderProps) {
  const parent = useContext(UIComponentContext);
  const parentTones = useContext(StatusToneContext);
  const parentDefaults = useContext(UIDefaultsContext);

  const merged = useMemo(
    () => ({ ...parent, ...overrides }),
    [parent, overrides],
  );

  const mergedTones = useMemo(
    () => (statusTones ? { ...parentTones, ...statusTones } : parentTones),
    [parentTones, statusTones],
  );

  const mergedDefaults = useMemo(
    () => (defaults || design?.defaults ? { ...parentDefaults, ...design?.defaults, ...defaults } : parentDefaults),
    [parentDefaults, defaults, design],
  );

  const designId = design?.id;
  const loadDesign = design?.load;
  // The design is written on the document element so dialogs, popovers and toasts rendered into
  // document.body take it too. A design's own stylesheets go on the page only while it is the
  // design in force: rules of a design nobody is looking at still cost every rendering update
  // (Safari re-checks each scoped rule), so they are added on selection and removed on change.
  // The attribute moves only once they are in, so the page never shows a design without its rules.
  // They go after the page's own stylesheets (placeDesignStylesheet), wherever those stand.
  useLayoutEffect(() => {
    if (!designId) return;
    const root = document.documentElement;
    const previous = root.getAttribute("data-design");
    const elements: HTMLStyleElement[] = [];
    let cancelled = false;
    const apply = () => root.setAttribute("data-design", designId);
    if (!loadDesign) apply();
    else
      loadDesign().then(
        (sheets) => {
          if (cancelled) return;
          for (const text of sheets) {
            const el = document.createElement("style");
            el.dataset.designStylesheet = designId;
            el.textContent = text;
            placeDesignStylesheet(el, elements[elements.length - 1] ?? null);
            elements.push(el);
          }
          apply();
        },
        (error: unknown) => {
          // The page stays in the design it had; say why rather than leave it silently unchanged.
          console.error(`design "${designId}" failed to load its stylesheets`, error);
        },
      );
    return () => {
      cancelled = true;
      for (const el of elements) el.remove();
      if (previous === null) root.removeAttribute("data-design");
      else root.setAttribute("data-design", previous);
    };
  }, [designId, loadDesign]);

  return (
    <UIComponentContext.Provider value={merged}>
      <StatusToneContext.Provider value={mergedTones}>
        <UIDefaultsContext.Provider value={mergedDefaults}>
          {children}
        </UIDefaultsContext.Provider>
      </StatusToneContext.Provider>
    </UIComponentContext.Provider>
  );
}

/**
 * Returns the resolved set of UI base components, merging defaults with
 * any overrides provided by ancestor {@link UIProvider} instances.
 *
 * Leaf overrides replace the default outright; partial compound overrides are
 * deep-merged so sibling sub-components are preserved.
 */
export function useUIComponents(): UIComponents {
  const overrides = useContext(UIComponentContext);

  return useMemo(() => {
    // Shallow merge resolves every leaf (override wins when present).
    const result = { ...baseComponents, ...overrides } as UIComponents;

    // Re-merge compound groups deeply so a partial override keeps its siblings.
    for (const key of Object.keys(baseComponents) as (keyof UIComponents)[]) {
      const base = baseComponents[key];
      if (!isCompound(base)) continue;
      const override = overrides[key];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- compound groups are merged by shape
      (result as any)[key] = override ? { ...(base as any), ...(override as any) } : base;
    }

    return result;
  }, [overrides]);
}

/**
 * Flat-destructuring variant of {@link useUIComponents}.
 *
 * Returns all overridable components — including compound sub-components —
 * with the same names used in direct base imports (e.g. `Table`, `TableRow`).
 *
 * @example
 * ```tsx
 * function MyList() {
 *   const { Button, Table, TableHeader, TableRow, TableCell } = useFlatUIComponents();
 *   return <Table>...</Table>;
 * }
 * ```
 */
export function useFlatUIComponents() {
  const ui = useUIComponents();

  return useMemo(() => ({
    // Simple base
    Input: ui.Input,
    Textarea: ui.Textarea,
    Label: ui.Label,
    Switch: ui.Switch,
    Checkbox: ui.Checkbox,
    Badge: ui.Badge,
    Calendar: ui.Calendar,
    Button: ui.Button,
    Skeleton: ui.Skeleton,
    // Select
    Select: ui.Select.Root,
    SelectTrigger: ui.Select.Trigger,
    SelectValue: ui.Select.Value,
    SelectContent: ui.Select.Content,
    SelectItem: ui.Select.Item,
    // RadioGroup
    RadioGroup: ui.RadioGroup.Root,
    RadioGroupItem: ui.RadioGroup.Item,
    // Dialog
    Dialog: ui.Dialog.Root,
    DialogTrigger: ui.Dialog.Trigger,
    DialogContent: ui.Dialog.Content,
    DialogHeader: ui.Dialog.Header,
    DialogFooter: ui.Dialog.Footer,
    DialogTitle: ui.Dialog.Title,
    DialogDescription: ui.Dialog.Description,
    DialogOverlay: ui.Dialog.Overlay,
    DialogClose: ui.Dialog.Close,
    // Sheet
    Sheet: ui.Sheet.Root,
    SheetTrigger: ui.Sheet.Trigger,
    SheetContent: ui.Sheet.Content,
    SheetHeader: ui.Sheet.Header,
    SheetFooter: ui.Sheet.Footer,
    SheetTitle: ui.Sheet.Title,
    SheetDescription: ui.Sheet.Description,
    SheetClose: ui.Sheet.Close,
    // Popover
    Popover: ui.Popover.Root,
    PopoverTrigger: ui.Popover.Trigger,
    PopoverAnchor: ui.Popover.Anchor,
    PopoverContent: ui.Popover.Content,
    // Tooltip
    TooltipProvider: ui.Tooltip.Provider,
    Tooltip: ui.Tooltip.Root,
    TooltipTrigger: ui.Tooltip.Trigger,
    TooltipContent: ui.Tooltip.Content,
    // DropdownMenu
    DropdownMenu: ui.DropdownMenu.Root,
    DropdownMenuTrigger: ui.DropdownMenu.Trigger,
    DropdownMenuContent: ui.DropdownMenu.Content,
    DropdownMenuItem: ui.DropdownMenu.Item,
    DropdownMenuCheckboxItem: ui.DropdownMenu.CheckboxItem,
    DropdownMenuRadioItem: ui.DropdownMenu.RadioItem,
    DropdownMenuLabel: ui.DropdownMenu.Label,
    DropdownMenuSeparator: ui.DropdownMenu.Separator,
    DropdownMenuGroup: ui.DropdownMenu.Group,
    DropdownMenuRadioGroup: ui.DropdownMenu.RadioGroup,
    DropdownMenuSub: ui.DropdownMenu.Sub,
    DropdownMenuSubTrigger: ui.DropdownMenu.SubTrigger,
    DropdownMenuSubContent: ui.DropdownMenu.SubContent,
    // Tabs
    Tabs: ui.Tabs.Root,
    TabsList: ui.Tabs.List,
    TabsTrigger: ui.Tabs.Trigger,
    TabsContent: ui.Tabs.Content,
    // Command
    Command: ui.Command.Root,
    CommandInput: ui.Command.Input,
    CommandList: ui.Command.List,
    CommandEmpty: ui.Command.Empty,
    CommandGroup: ui.Command.Group,
    CommandItem: ui.Command.Item,
    CommandSeparator: ui.Command.Separator,
    // Table
    Table: ui.Table.Root,
    TableHeader: ui.Table.Header,
    TableBody: ui.Table.Body,
    TableRow: ui.Table.Row,
    TableHead: ui.Table.Head,
    TableCell: ui.Table.Cell,
    // Primitives
    Stack: ui.Stack,
    Flex: ui.Flex,
    Grid: ui.Grid,
    Heading: ui.Heading,
    Text: ui.Text,
    Card: ui.Card,
    // CRUD building blocks
    SectionShell: ui.SectionShell,
    QueryFallback: ui.QueryFallback,
    CrudDelete: ui.CrudDelete,
    FieldWrapper: ui.FieldWrapper,
    DetailFieldWrapper: ui.DetailFieldWrapper,
  }), [ui]);
}

/**
 * Creates a type-safe override map, optionally wrapping/extending defaults.
 *
 * The factory receives the raw `*Base` implementations, so
 * `withOverride(defaults.Button, …)` wraps the non-resolving base and never
 * re-enters the resolver.
 *
 * @example
 * ```tsx
 * const overrides = createOverrides((defaults) => ({
 *   Button: withOverride(defaults.Button, { className: "rounded-full" }),
 *   Dialog: { Content: MyDialogContent },
 * }));
 *
 * <UIProvider overrides={overrides}><App /></UIProvider>
 * ```
 */
export function createOverrides(
  factory: (defaults: UIComponents) => Partial<UIComponents>,
): Partial<UIComponents> {
  return factory(baseComponents);
}
