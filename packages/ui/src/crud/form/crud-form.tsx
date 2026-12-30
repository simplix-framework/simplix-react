import {
  type FormEvent,
  type ReactNode,
  useCallback,
} from "react";

import { Flex } from "../../primitives/flex";
import { Grid } from "../../primitives/grid";
import { Stack } from "../../primitives/stack";
import { slotAttributes, partAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import {
  crudFormActionsStyle,
  crudFormBodyStyle,
  crudFormContentStyle,
  crudFormFooterStyle,
  crudFormHeaderStyle,
} from "./crud-form.style";
import { useTranslation } from "@simplix-react/i18n/react";

import { useFlatUIComponents } from "../../provider/ui-provider";
import { XIcon } from "../shared/icons";
import { QueryFallbackPaneProvider } from "../shared/query-fallback-pane";
import type { SectionShellProps } from "../shared/section-shell";
import { type FieldVariant, FieldVariantContext } from "../shared/types";
import { useBeforeUnload } from "./use-before-unload";
import { useScrollEdges } from "./use-scroll-edges";

// ── Form Root ──

/**
 * Props for the {@link CrudForm} compound component root.
 *
 * ```
 * ┌─────────────────────────────────────┐
 * │  header                       [X]   │
 * ├─────────────────────────────────────┤
 * │  Section: "Basic Info"              │
 * │  ┌───────────┐ ┌───────────┐       │
 * │  │ [Name...] │ │ [Email..] │       │
 * │  └───────────┘ └───────────┘       │
 * │  Section: "Settings"               │
 * │  ┌───────────────────────┐         │
 * │  │ [Timezone ▼]          │         │
 * │  └───────────────────────┘         │
 * ├─────────────────────────────────────┤
 * │  footer: [Cancel]  [Save]          │
 * └─────────────────────────────────────┘
 * ```
 */
export interface CrudFormProps {
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  /** Renders a close button (panel-right-close icon) at the right side of the header toolbar. */
  onClose?: () => void;
  /** Content rendered at the left side of the header toolbar (e.g. breadcrumb, back button, label). */
  header?: ReactNode;
  /** Fixed footer rendered below the scrollable content (e.g. action buttons). */
  footer?: ReactNode;
  /** When true, indicates form is being submitted. Propagated via `data-submitting` attribute. */
  isSubmitting?: boolean;
  /**
   * Layout context. `"panel"` (default) fills its host, scrolls its own body,
   * and pads header/body/footer edges for the panel scrollbar. `"page"` flows
   * with the document — the page owns the scroll and no horizontal inset is
   * added, so sections align with surrounding page content.
   */
  variant?: "panel" | "page";
  fieldVariant?: FieldVariant;
  warnOnUnsavedChanges?: boolean;
  /**
   * Turns off the browser's own constraint check (`noValidate`) for a form that validates its
   * values itself. Without it the browser stops the submit on a `required` field with its own
   * bubble, in the browser's language and style, before the form's handler can mark the field.
   */
  noValidate?: boolean;
  className?: string;
  children?: ReactNode;
}

function FormRoot({
  onSubmit,
  onClose,
  header,
  footer,
  isSubmitting,
  variant = "panel",
  fieldVariant,
  warnOnUnsavedChanges,
  noValidate,
  className,
  children,
}: CrudFormProps) {
  const { Button } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  useBeforeUnload(!!warnOnUnsavedChanges);
  const isPage = variant === "page";
  // Panel variant only: the page variant does not scroll its own body.
  const { ref: bodyRef, edges } = useScrollEdges<HTMLDivElement>(!isPage);

  const handleSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      // A CrudForm is its own submit boundary. React propagates events along the
      // React tree rather than the DOM tree, so a form embedded in a portal (a
      // child-entity panel in a dialog) would otherwise submit the host form too.
      // Stopping before onSubmit keeps the boundary closed even when the handler
      // aborts.
      e.stopPropagation();
      onSubmit(e);
    },
    [onSubmit],
  );

  const content = (
    <form onSubmit={handleSubmit} noValidate={noValidate} className={cn("flex flex-col w-full", !isPage && "flex-1 min-h-0", className)} data-testid="crud-form" data-submitting={isSubmitting || undefined}>
      {(onClose || header) && (
        <Flex data-crud-slot="header" justify={header ? "between" : "end"} align="start" className="shrink-0" {...partAttributes(crudFormHeaderStyle, { page: isPage, scrolled: edges.above })}>
          {header}
          {onClose && (
            // Icon-only: without this the button has no accessible name at all, and a screen
            // reader announces the one way out of the panel as an unlabelled button. It sits on
            // the head's first line, where a detail draws it.
            <Button type="button" variant="ghost" size="icon-xs" aria-label={t("common.close")} onClick={onClose} data-crud-slot="close">
              <XIcon className="h-3 w-3" aria-hidden />
            </Button>
          )}
        </Flex>
      )}
      {/* Panel variant: horizontal padding keeps a visible gap between fields
          and the body scrollbar; header/body/footer share it so their edges
          stay aligned. The scrollbar takes its room only while the body
          scrolls, so a body that fits keeps equal left and right margins.
          Page variant: the document owns the scroll, so the body neither
          scrolls nor insets. */}
      <div ref={bodyRef} data-crud-slot="body" className={cn(!isPage && "flex-1 min-h-0 overflow-auto")} {...slotAttributes(crudFormBodyStyle, { page: isPage })}>
        <QueryFallbackPaneProvider value={undefined}>
          <Stack gap="sm" className="relative" {...partAttributes(crudFormContentStyle, {})}>
            {children}
          </Stack>
        </QueryFallbackPaneProvider>
      </div>
      {footer && (
        <div data-crud-slot="footer" className="shrink-0" {...slotAttributes(crudFormFooterStyle, { page: isPage, overflow: edges.below })}>{footer}</div>
      )}
    </form>
  );

  if (fieldVariant) {
    return (
      <FieldVariantContext.Provider value={fieldVariant}>
        {content}
      </FieldVariantContext.Provider>
    );
  }

  return content;
}

// ── Form.Section ──

const layoutClasses = {
  "single-column": 1,
  "two-column": 2,
  "three-column": 3,
} as const;

/**
 * Section sub-component for CrudForm.
 *
 * @example Icon in title
 * ```tsx
 * <CrudForm.Section title={<><UserIcon className="size-4" /> Account</>} variant="flat">
 *   ...
 * </CrudForm.Section>
 * ```
 *
 * @example Trailing content
 * ```tsx
 * <CrudForm.Section title="Settings" trailing={<Badge variant="outline">Optional</Badge>}>
 *   ...
 * </CrudForm.Section>
 * ```
 */
export interface CrudFormSectionProps extends SectionShellProps {
  layout?: keyof typeof layoutClasses;
}

function FormSection({
  layout = "single-column",
  ...props
}: CrudFormSectionProps) {
  const { SectionShell } = useFlatUIComponents();
  const columns = layoutClasses[layout];

  return (
    <SectionShell {...props}>
      <Grid columns={columns} gap="sm">
        {props.children}
      </Grid>
    </SectionShell>
  );
}

// ── Form.Actions ──

/** Props for the CrudForm.Actions sub-component. */
export interface CrudFormActionsProps {
  /** When true, uses justify-between (e.g. back button on left, save on right). Defaults to justify-end. */
  spread?: boolean;
  className?: string;
  children?: ReactNode;
}

function FormActions({ spread, className, children }: CrudFormActionsProps) {
  return (
    <Flex
      gap="sm"
      justify={spread ? "start" : "end"}
      className={className}
      {...partAttributes(crudFormActionsStyle, { spread: !!spread })}
    >
      {children}
    </Flex>
  );
}

// ── Compound component assembly ──

/**
 * Compound component for building CRUD create/edit form layouts.
 *
 * ```
 * ┌─────────────────────────────────────┐
 * │  header                       [X]   │
 * ├─────────────────────────────────────┤
 * │  <CrudForm.Section>                 │
 * │    form fields (Grid layout)        │
 * │  </CrudForm.Section>               │
 * ├─────────────────────────────────────┤
 * │  <CrudForm.Actions>                 │
 * │              [Cancel]  [Save]       │
 * └─────────────────────────────────────┘
 * ```
 *
 * Sub-components: Section (with layout variants), Actions.
 */
export const CrudForm = Object.assign(FormRoot, {
  Section: FormSection,
  Actions: FormActions,
});
