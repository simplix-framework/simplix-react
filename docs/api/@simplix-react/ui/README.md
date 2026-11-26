[**Documentation**](../../README.md)

***

[Documentation](../../README.md) / @simplix-react/ui

# @simplix-react/ui

**English** | [한국어](../../_media/README.ko-16.md)

CRUD scaffolding UI components with explicit field components and compound patterns.

## Overview

`@simplix-react/ui` provides a headless-friendly, Tailwind CSS-based component library for building CRUD interfaces. Every component follows the **No Magic** principle: explicit `value`/`onChange` props, no hidden state, and full control at every level.

## Quick Start

```tsx
import {
  UIProvider,
  CrudForm,
  FormFields,
  CrudDetail,
  DetailFields,
  CrudList,
  useCrudList,
} from "@simplix-react/ui";

function App() {
  return (
    <UIProvider>
      {/* Your CRUD pages */}
    </UIProvider>
  );
}
```

## Styles & Theme

Component CSS ships values only as `var(--*)` references. Import the
stylesheet plus the official token theme from your app's CSS entry:

```css
@import "tailwindcss";
@import "@simplix-react/ui/styles.css";   /* component styles */
@import "@simplix-react/ui/theme.css";    /* official design tokens (opt-in) */

@source "../node_modules/@simplix-react/ui/dist/**/*.js";
```

`theme.css` defines the design tokens (light/dark, color variants, radius,
typography, status indicator animations) consumed by the components. Apps may override any token by
redefining it after the import. Projects scaffolded via `simplix-react init`
wire this up automatically.

Every component draws its look from slot declarations, so one app can switch between designs
(`classic`, `clarity`) at run time while behaviour stays the same. See
[Choose and add a design](../../_media/designs.md).

## App Architecture (FSD)

simplix-react apps follow **Feature-Sliced Design (FSD)** - UI code lives in **modules**, not in domain packages:

```text
my-app/
├── packages/                     Domain packages (generated) - NO UI code
│   ├── user/
│   │   ├── schemas.ts                Zod schemas
│   │   ├── contract.ts               API contracts
│   │   ├── hooks.ts                  React Query hooks
│   │   └── form-hooks.ts             TanStack Form hooks
│   └── product/
│       └── ...
│
├── modules/                      FSD modules - compose domain packages + @simplix-react/ui
│   └── myapp-admin/
│       └── src/
│           ├── manifest.ts           Module manifest (navigation, capabilities)
│           ├── index.ts              Root exports
│           ├── features/             Feature layer - CRUD screens
│           │   ├── user/                 uses @myapp/user hooks
│           │   │   ├── user-list.tsx
│           │   │   ├── user-form.tsx
│           │   │   ├── user-detail.tsx
│           │   │   └── index.ts
│           │   └── product/              uses @myapp/product hooks
│           │       └── ...
│           ├── widgets/              Widget layer - compose multiple features
│           │   └── dashboard/
│           ├── shared/               Shared layer
│           │   ├── ui/
│           │   ├── lib/
│           │   └── config/
│           └── locales/              i18n (optional)
│
└── app/                          Final app - composes modules only
    └── src/
        ├── features/
        ├── widgets/
        └── shared/
```

### FSD Layer Rules

| Layer | Can import from | Cannot import from |
| --- | --- | --- |
| `shared/` | external packages only | `features/`, `widgets/` |
| `features/` | `shared/`, domain packages | `widgets/` |
| `widgets/` | `shared/`, `features/`, domain packages | - |

### Module can compose multiple domain packages

A single module can contain CRUD features from **different** domain packages:

```tsx
// modules/myapp-admin/src/features/user/user-list.tsx
import { useUserHooks } from "@myapp/user";   // domain package A

// modules/myapp-admin/src/features/product/product-list.tsx
import { useProductHooks } from "@myapp/product"; // domain package B
```

### CLI Scaffold

```bash
# Generate CRUD feature into a module's features/ layer
simplix-react scaffold user --module myapp-admin

# Output: modules/myapp-admin/src/features/user/
#   user-list.tsx, user-form.tsx, user-detail.tsx, index.ts
```

## Design Principles

### No Magic

Every field component requires explicit `value` and `onChange` props. There is no hidden form state, no automatic binding, and no implicit context dependencies.

```tsx
// Explicit value/onChange - always
<FormFields.TextField
  label="Name"
  value={name}
  onChange={setName}
  required
/>
```

### Compound Components

CRUD layouts (CrudList, CrudForm, CrudDetail) use the compound component pattern. Assemble only what you need:

```tsx
<CrudList>
  <CrudList.Toolbar>
    <CrudList.Search value={search} onChange={setSearch} />
  </CrudList.Toolbar>
  <CrudList.Table data={items} sort={sort} onSortChange={setSort}>
    <CrudList.Column field="name" header="Name" sortable />
    <CrudList.Column field="status" header="Status" display="badge" />
  </CrudList.Table>
  <CrudList.Pagination page={1} pageSize={10} total={100} totalPages={10} onPageChange={setPage} />
</CrudList>
```

### Component Override Strategy

Levels of customization, from least to most effort:

| Level | Method | Scope |
| --- | --- | --- |
| 1 | `className` prop | Single instance |
| 2 | CVA variants (`variant`, `size`) | Variant-level |
| 3 | `FieldVariantContext` | Section/page-wide field styling |
| 4 | `UIProvider` overrides | App-wide component replacement |
| 5 | Custom component | Full replacement |

```tsx
// Level 4: Replace Input globally via UIProvider
import { MyCustomInput } from "./my-input";

<UIProvider overrides={{ Input: MyCustomInput }}>
  {/* All TextField components now use MyCustomInput */}
</UIProvider>
```

## API Reference

### Layout Primitives

Semantic layout components built with CVA variants.

| Component | Description | Key Props |
| --- | --- | --- |
| `Stack` | Vertical/horizontal flex layout | `direction`, `gap`, `align`, `justify`, `wrap` |
| `Flex` | Horizontal flex (alias for `Stack direction="row"`) | Same as Stack |
| `Grid` | CSS Grid layout | `columns` (1-6), `gap`, `gapX`/`gapY` (per-axis overrides), `divider` (vertical line between columns), `template` (arbitrary `grid-template-columns`) |
| `Container` | Centered max-width wrapper | `size` (sm/md/lg/xl/full) |
| `Section` | Content section with title/description | `title`, `description` |
| `Card` | Card container with border and shadow | `padding` (none/sm/md/lg), `interactive` |
| `Heading` | Semantic heading (h1-h6) | `level` (1-6), `tone`, `font` (sans/display/mono) |
| `Text` | Body text with typography scale | `size` (lg/base/sm/caption), `tone`, `font` (sans/display/mono) |

```tsx
<Stack gap="lg">
  <Section title="User Info" description="Basic information">
    <Grid columns={2} gap="md">
      <FormFields.TextField label="First Name" value={first} onChange={setFirst} />
      <FormFields.TextField label="Last Name" value={last} onChange={setLast} />
    </Grid>
  </Section>
</Stack>
```

### Base Components

Unstyled Radix UI primitives with Tailwind CSS styling. Used internally by field components and available for direct use.

- `Button` (with CVA variants: `variant`, `size`)
- `Input`, `Textarea`, `Label`, `Badge`, `Switch`, `Checkbox`
- `CodeInput` (a one-time code entered one digit per cell: typing moves on, Backspace steps back, a paste or an autofill fills every cell; `codeType`, `codeBackspace` and `codePaste` are its editing rules)
- `Select` (Root, Trigger, Value, Content, Item, Group, Label, Separator)
- `RadioGroup` (Root, Item)
- `Calendar` (date picker grid)
- `TimePicker` (time-of-day input with AM/PM toggle and drop-open hour/minute lists)
- `Popover` (Root, Trigger, Content, Anchor)
- `Dialog` (Root, Trigger, Content, Header, Footer, Title, Description, Close)
- `DropdownMenu` (Root, Trigger, Content, Item, CheckboxItem, RadioItem, RadioGroup, Label, Separator, Sub, SubTrigger, SubContent, Group)
- `Sheet` (Root, Trigger, Content, Header, Footer, Title, Description, Close)
- `Table` (Root, Header, Body, Footer, Head, Row, Cell, Caption)
- `Tabs` (Root, List, Trigger, Content)
- `Tooltip` (Provider, Root, Trigger, Content)
- `NavigationMenu` (Root, List, Item, Trigger, Content, Link, Viewport, Indicator)
- `Separator`
- `Skeleton`

### Status & Display

Tone-driven components sharing a single semantic color vocabulary. Each `StatusTone` (`success`, `warning`, `danger`, `info`, `neutral`, `pending`, `processing`) bundles every Tailwind class - badge, dot, ring, icon, surface - with its `dark:` variant, so adopting them keeps colors consistent across light/dark.

- `StatusBadge` - compact status pill (tone + label, optional leading dot/icon, `filled`/`outline` appearance)
- `StatusDot` - small indicator dot with an optional `ping`/`flash` ring animation
- `AlertBanner` - tinted status banner with icon, title/subtitle (or free-form children), trailing slot, and `default`/`sm`/`hint` density
- `DetailList` / `DetailListRow` - bordered key-value rows, optionally interactive (`onClick` upgrades a row to button semantics)
- `LabeledField` - label + description row paired with an arbitrary trailing control
- `SettingSwitch` - labeled toggle row built on `LabeledField` + `Switch`

Tone tokens are exported directly for custom rendering: `STATUS_TONES`, `STATUS_TONE_NAMES`, `statusToneClass(tone, slot)`, plus the `StatusTone` / `StatusToneToken` / `IconComponent` types.

```tsx
<StatusBadge tone="success" label="Active" showDot />
<AlertBanner tone="danger" icon={AlertTriangleIcon} title="Connection lost" subtitle="Reconnecting…" />
```

### Form Field Components

All form fields follow the same pattern: `value` + `onChange` + common field props (label, error, description, required, disabled, className).

Every field also accepts `prefixControl` / `suffixControl` - a control rendered on the same row as the input (e.g. an add button, IconPicker, ColorPicker). Use these instead of composing a button next to the field: the control stays aligned with the input while description and error render below at full width.

```tsx
<FormFields.TextField
  label="Training key"
  value={draft}
  onChange={setDraft}
  description="Added on submit."
  suffixControl={<Button onClick={add}>Add</Button>}
/>
```

```tsx
import { FormFields } from "@simplix-react/ui";
```

| Component | Value Type | Key Props |
| --- | --- | --- |
| `FormFields.TextField` | `string` | `type` (text/email/url/password/tel), `placeholder`, `maxLength` |
| `FormFields.TextareaField` | `string` | `rows`, `maxLength`, `resize` (none/vertical/both) |
| `FormFields.NumberField` | `number \| null` | `min`, `max`, `step`, `placeholder` |
| `FormFields.SelectField` | `string` | `options` (label/value pairs), `placeholder` |
| `FormFields.SwitchField` | `boolean` | `switchProps` |
| `FormFields.CheckboxField` | `boolean` | `checkboxProps` |
| `FormFields.RadioGroupField` | `string` | `options` (label/value/description), `direction` |
| `FormFields.DateField` | `Date \| null` | `minDate`, `maxDate`, `format`, `placeholder` |
| `FormFields.DateTimeField` | `Date \| string \| number \| null` | `minDate`, `maxDate`, `hideTime`, `hour12`, `minuteStep` |
| `FormFields.TimeField` | `TimeValue \| null` (`{ hours, minutes }`) | `minTime`, `maxTime`, `hour12`, `minuteStep` |
| `FormFields.ComboboxField` | `string \| null` | `options`, `onSearch`, `loading`, `emptyMessage` |
| `FormFields.PasswordField` | `string` | `placeholder`, `maxLength` (with visibility toggle) |
| `FormFields.ColorField` | `string` (hex) | Native color picker + hex text input |
| `FormFields.SliderField` | `number` | `min`, `max`, `step`, `showValue` |
| `FormFields.MultiSelectField` | `string[]` | `options`, `placeholder`, `maxCount` |
| `FormFields.Field` | `ReactNode` (children) | Generic wrapper for custom content |

```tsx
<FormFields.SelectField
  label="Status"
  value={status}
  onChange={setStatus}
  options={[
    { label: "Active", value: "active" },
    { label: "Inactive", value: "inactive" },
  ]}
  required
  error={errors.status}
/>
```

### Detail Field Components

Read-only display fields with formatting capabilities.

```tsx
import { DetailFields } from "@simplix-react/ui";
```

| Component | Value Type | Key Props |
| --- | --- | --- |
| `DetailFields.DetailTextField` | `string \| null` | `fallback`, `copyable` |
| `DetailFields.DetailNumberField` | `number \| null` | `format` (decimal/currency/percent), `locale`, `currency` |
| `DetailFields.DetailDateField` | `Date \| string \| null` | `format` (date/datetime/relative), `fallback` |
| `DetailFields.DetailBadgeField` | `string` | `variants` (value-to-variant mapping) |
| `DetailFields.DetailLinkField` | `string` | `href`, `external` |
| `DetailFields.DetailBooleanField` | `boolean \| null` | `mode` (text/icon), `labels` |
| `DetailFields.DetailImageField` | `string \| null` (URL) | `alt`, `width`, `height`, `imageClassName` |
| `DetailFields.DetailListField` | `string[] \| null` | `mode` (badges/comma/bullet) |
| `DetailFields.DetailField` | `ReactNode` (children) | Generic wrapper for custom content |

```tsx
<DetailFields.DetailDateField
  label="Created At"
  value={user.createdAt}
  format="relative"
/>

<DetailFields.DetailBadgeField
  label="Status"
  value={user.status}
  variants={{ active: "success", inactive: "secondary", banned: "destructive" }}
/>
```

### Field Wrappers

Low-level wrappers used internally by `FormFields` and `DetailFields`. Export them to build custom field components.

| Component | Purpose | Key Props |
| --- | --- | --- |
| `FieldWrapper` | Wraps editable inputs with label, error, description | `label`, `error`, `description`, `required`, `disabled`, `layout`, `size` |
| `DetailFieldWrapper` | Wraps read-only display values with label | `label`, `layout`, `size` |

```tsx
import { FieldWrapper } from "@simplix-react/ui";

// Pass a render function to receive { id, labelId }. Put `id` on a labelable
// control so the label names it; use `labelId` with `aria-labelledby` for a
// composite control (radio group, date picker) with no single labelable element.
// A plain-element child is instead named by the wrapping fieldset.
<FieldWrapper label="Custom Field" error={errors.custom} required>
  {({ id }) => <MyCustomInput id={id} value={value} onChange={onChange} />}
</FieldWrapper>
```

### Field Variant System

Control field label position and size across a section or page using context:

```tsx
import { FieldVariantContext } from "@simplix-react/ui";

// All fields inside will use left-aligned labels at small size
<FieldVariantContext.Provider value={{ layout: "left", size: "sm" }}>
  <FormFields.TextField label="Name" value={name} onChange={setName} />
  <FormFields.TextField label="Email" value={email} onChange={setEmail} />
</FieldVariantContext.Provider>
```

Options:
- `layout`: `"top"` (default) | `"left"` | `"inline"` | `"trailing"` (control right-aligned with a dashed leader line from the label - the `SwitchField` default) | `"hidden"` (sr-only for accessibility)
- `size`: `"sm"` | `"md"` (default) | `"lg"`

### CRUD Layout Components

#### CrudList (Compound)

Full-featured data table with sorting, filtering, pagination, selection, and bulk actions.

```tsx
const { data, filters, sort, pagination, selection, emptyReason } = useCrudList(useUserList);

<CrudList>
  <CrudList.Toolbar>
    <CrudList.Search value={filters.search} onChange={filters.setSearch} />
  </CrudList.Toolbar>

  <CrudList.BulkActions selectedCount={selection.selected.size} onClear={selection.clear}>
    <CrudList.BulkAction label="Delete Selected" onClick={handleBulkDelete} variant="destructive" />
  </CrudList.BulkActions>

  {emptyReason ? (
    <CrudList.Empty reason={emptyReason} />
  ) : (
    <CrudList.Table
      data={data}
      sort={{ field: sort.field!, direction: sort.direction }}
      onSortChange={(s) => sort.setSort(s.field, s.direction)}
      selectable
      selectedIndices={selection.selected}
      onSelectionChange={selection.toggle}
      onSelectAll={() => selection.toggleAll(data)}
      onRowClick={handleRowClick}
    >
      <CrudList.Column field="name" header="Name" sortable />
      <CrudList.Column field="email" header="Email" sortable />
      <CrudList.Column field="status" header="Status" display="badge"
        variants={{ active: "success", inactive: "secondary" }} />
      <CrudList.Column field="createdAt" header="Created" format="date" sortable />
    </CrudList.Table>
  )}

  <CrudList.Pagination
    page={pagination.page}
    pageSize={pagination.pageSize}
    total={pagination.total}
    totalPages={pagination.totalPages}
    onPageChange={pagination.setPage}
    onPageSizeChange={pagination.setPageSize}
  />
</CrudList>
```

Sub-components: `CrudList.Toolbar`, `CrudList.Search`, `CrudList.Table`, `CrudList.TableCard`, `CrudList.Column`, `CrudList.Pagination`, `CrudList.BulkActions`, `CrudList.BulkAction`, `CrudList.Empty`, `CrudList.ViewToggle`, and the filter components `CrudList.FilterBar`, `CrudList.FilterActions`, `CrudList.TextFilter`, `CrudList.MultiTextFilter`, `CrudList.AdvancedTextFilter`, `CrudList.UnifiedTextFilter`, `CrudList.NumberFilter`, `CrudList.DateFilter`, `CrudList.DateRangeFilter`, `CrudList.FacetedFilter`, `CrudList.AdvancedSelectFilter`, `CrudList.ToggleFilter`, `CrudList.ChipFilter`.

Row actions are passed to `CrudList.Table` as its `actions` prop (`RowActionDef[]`), not as child components.

`CrudList.Table` and `CrudTree.Table` render a sticky header by default - once scrolling an outer container (a page, dialog, or detail-pane body) would hide the header row, it sticks to the top of the nearest scrollable ancestor. Wide tables keep their own horizontal scrollbar, and the floating header scrolls with its columns. Pass `stickyHeader={false}` to disable. Inside a `CrudList.TableCard` the table owns its scroll region and the header is always sticky.

#### CardList

Mobile-friendly card-based layout alternative to table.

```tsx
<CardList
  data={items}
  columns={2}
  renderCard={(item, index) => (
    <div key={index} className="rounded-lg border p-4">
      <h3>{item.name}</h3>
    </div>
  )}
/>
```

#### CrudForm (Compound)

Form layout with sections and actions.

```tsx
<CrudForm
  onSubmit={handleSubmit}
  fieldVariant={{ layout: "top", size: "md" }}
  warnOnUnsavedChanges
>
  <CrudForm.Section title="Basic Info" layout="two-column">
    <FormFields.TextField label="Name" value={name} onChange={setName} required />
    <FormFields.TextField label="Email" value={email} onChange={setEmail} type="email" />
  </CrudForm.Section>

  <CrudForm.Section title="Details" layout="single-column">
    <FormFields.TextareaField label="Bio" value={bio} onChange={setBio} />
  </CrudForm.Section>

  <CrudForm.Actions>
    <button type="button" onClick={onCancel}>Cancel</button>
    <button type="submit">Save</button>
  </CrudForm.Actions>
</CrudForm>
```

Sub-components: `CrudForm.Section` (with `layout`: single-column/two-column/three-column), `CrudForm.Actions`

#### CrudDetail (Compound)

Read-only detail view layout.

```tsx
<CrudDetail fieldVariant={{ layout: "left" }}>
  <CrudDetail.Section title="User Info">
    <DetailFields.DetailTextField label="Name" value={user.name} copyable />
    <DetailFields.DetailDateField label="Joined" value={user.createdAt} format="relative" />
    <DetailFields.DetailBadgeField
      label="Status"
      value={user.status}
      variants={{ active: "success", inactive: "secondary" }}
    />
  </CrudDetail.Section>
  <CrudDetail.Actions>
    <button onClick={onEdit}>Edit</button>
    <button onClick={onDelete}>Delete</button>
  </CrudDetail.Actions>
</CrudDetail>
```

Sub-components: `CrudDetail.Section`, `CrudDetail.Actions`, `CrudDetail.DefaultActions`, `CrudDetail.ActionFooter`, `CrudDetail.AuditFooter`, `CrudDetail.List`, `CrudDetail.Table`

#### CrudDelete

Confirmation dialog for delete operations using Radix AlertDialog.

```tsx
import { CrudDelete } from "@simplix-react/ui";

<CrudDelete
  open={showDelete}
  onOpenChange={setShowDelete}
  onConfirm={handleDelete}
  entityName="user"
  loading={isDeleting}
/>
```

Props: `open`, `onOpenChange`, `onConfirm`, `title`, `description`, `loading`, `entityName`, `cancelLabel`, `deleteLabel`, `deletingLabel`

#### CrudErrorBoundary

Error boundary for catching render errors in CRUD components.

```tsx
import { CrudErrorBoundary } from "@simplix-react/ui";

<CrudErrorBoundary
  fallback={(error, reset) => (
    <div>
      <p>Error: {error.message}</p>
      <button onClick={reset}>Retry</button>
    </div>
  )}
  onError={(error) => logError(error)}
>
  <UserList />
</CrudErrorBoundary>
```

Props: `children`, `fallback` (ReactNode or render function), `onError`

#### Wizard (Compound)

Multi-step form wizard with step indicator and validation.

```tsx
import { Wizard } from "@simplix-react/ui";

<Wizard onComplete={handleSubmit}>
  <Wizard.Step title="Basic Info" validate={validateStep1}>
    <FormFields.TextField label="Name" value={name} onChange={setName} />
  </Wizard.Step>
  <Wizard.Step title="Details">
    <FormFields.TextareaField label="Bio" value={bio} onChange={setBio} />
  </Wizard.Step>
  <Wizard.Step title="Review">
    <p>Confirm your details before submitting.</p>
  </Wizard.Step>
</Wizard>
```

Sub-components: `Wizard.Step` (with `title`, `description`, and optional async `validate` function)

### QueryFallback

Loading and not-found fallback guard for single-entity views.

```tsx
import { QueryFallback } from "@simplix-react/ui";

const { data, isLoading } = useGet(id);
if (isLoading || !data) return <QueryFallback isLoading={isLoading} notFoundMessage="Pet not found." />;
```

Props: `isLoading`, `notFoundMessage`, `onNotFound`

### CRUD Hooks

#### useCrudFormSubmit

Handles create/update mutation dispatch for CRUD forms. Determines whether to create or update based on `entityId` presence.

```tsx
const { isEdit, handleSubmit, isPending } = useCrudFormSubmit<FormValues>({
  entityId,
  create: entityHooks.useCreate(),
  update: entityHooks.useUpdate(),
  onSuccess: () => navigate(-1),
});
```

Returns: `{ isEdit, handleSubmit, isPending, fieldErrors }`

##### Client-side validation (optional)

Pass a `validator` to run a sync check on the raw form values **before** the
server mutation. Returning a non-empty `Record<field, message>` stops the
submit and exposes the errors via `fieldErrors`; the create/update mutation
is **not** called. Returning `null` (or `{}`) passes through to the server.

Client and server errors are temporally mutually exclusive on the same
submit, so `fieldErrors` always reflects exactly one source per attempt
(client → server → success replaces).

```tsx
// Zod (use `zodToFieldErrors` from @simplix-react/form):
import { zodToFieldErrors } from "@simplix-react/form";
import { createUserSchema, updateUserSchema } from "@my-app/domain-user";

const { handleSubmit, fieldErrors } = useCrudFormSubmit<FormValues>({
  entityId,
  create: adaptOrvalCreate(_create),
  update: adaptOrvalUpdate(_update, "userId"),
  validator: (v) => zodToFieldErrors(isEdit ? updateUserSchema : createUserSchema, v),
  onSuccess,
});

// Custom imperative rules:
validator: (v) => v.email?.includes("@") ? null : { email: "Invalid email" }
```

Wrap inline validator functions with `useCallback` / `useMemo` to keep
`handleSubmit` identity stable across renders.

#### useCrudDeleteList

Manages delete-confirmation state for **list** views.

```tsx
const del = useCrudDeleteList();

// Trigger: del.requestDelete({ id: row.id, name: row.name })
<CrudDelete
  open={del.open}
  onOpenChange={(o) => { if (!o) del.cancel(); }}
  onConfirm={() => deleteMutation.mutate(del.target!.id)}
  entityName={del.target?.name}
/>
```

Returns: `{ open, target, requestDelete, cancel }`

#### useCrudDeleteDetail

Manages delete-confirmation state for **detail** views (single item).

```tsx
const del = useCrudDeleteDetail();

<button onClick={del.requestDelete}>Delete</button>
<CrudDelete open={del.open} onOpenChange={del.onOpenChange} onConfirm={handleDelete} />
```

Returns: `{ open, requestDelete, cancel, onOpenChange }`

#### usePreviousData

Retains previous query data during refetch to prevent layout flicker.

```tsx
const { data, isLoading } = useGet(id);
const stableData = usePreviousData(data);
```

#### useFadeTransition

CSS fade transition hook for view transitions (e.g., list-to-detail).

```tsx
const { displayedId, fading, style } = useFadeTransition({
  active: true,
  targetId: selectedId,
  duration: 200,
});
```

Returns: `{ displayedId, fading, style }`

#### useListDetailState

State management for the ListDetail pattern - tracks the selected item and the open view.

```tsx
const { selectedId, view, showList, showDetail, showNew, showEdit } = useListDetailState({
  initialView: "list",
});
```

Returns: `{ selectedId, view, showList, showDetail, showNew, showEdit }`

#### useCrudList

State management hook for list views with filtering, sorting, pagination, and selection.

```tsx
const result = useCrudList(useUserList, {
  stateMode: "server",      // "server" (API-driven) or "client" (local)
  defaultSort: { field: "name", direction: "asc" },
  defaultPageSize: 20,
});
```

Returns: `{ data, isLoading, error, isPaused, failureCount, filters, sort, pagination, selection, emptyReason }`

`emptyReason` is `"no-data"`, `"no-filter"`, `"no-search"`, `"error"`,
`"unavailable"`, or `null`. `"unavailable"` covers a query that is neither
settled successfully nor settled with an error - paused (React Query
`fetchStatus === "paused"`, which happens while the document is hidden or the
browser reports offline) or waiting to retry after a failed attempt. Such a
query reports `isLoading: false` and `error: null`, so it is reported as "the
list could not be loaded" rather than as an empty result.

#### useUrlSync

Syncs list state (filters, sort, pagination) with URL query parameters.

```tsx
useUrlSync({
  filters: { search, values: filterValues },
  sort: sortState,
  pagination: { page, pageSize, total },
  setFilters,
  setSort,
  setPage,
});
```

#### useVirtualList

Virtual scrolling for large lists via `@tanstack/react-virtual`.

```tsx
const { virtualizer, virtualRows, totalHeight } = useVirtualList({
  count: data.length,
  estimateSize: () => 48,
  parentRef: scrollRef,
  overscan: 5,
});
```

#### useKeyboardNav

Keyboard navigation for list components (ArrowUp/Down, Enter, Space, Ctrl+K, Escape).

```tsx
const { containerRef } = useKeyboardNav({
  onNavigate: (dir) => { /* move focus up/down */ },
  onSelect: () => { /* select current item */ },
  onToggle: () => { /* toggle checkbox */ },
  onSearch: () => { /* focus search input */ },
  onEscape: () => { /* dismiss */ },
});
```

#### useMediaQuery

Responsive breakpoint detection via `matchMedia` API.

```tsx
const isMobile = useMediaQuery("(max-width: 768px)");
```

#### useAutosave

Debounced autosave hook that watches form values for changes.

```tsx
const { status, lastSavedAt, isSaving } = useAutosave({
  values: formValues,
  onSave: async (values) => await api.saveDraft(values),
  debounceMs: 2000,
  hasErrors: form.hasErrors,
});
```

Returns: `{ status, lastSavedAt, isSaving }`

Status values: `"idle"` | `"saving"` | `"saved"` | `"error"`

### CRUD Patterns

#### ListDetail

Rendering variants for list + detail layouts: `panel`, `dialog` and `drawer`.

**Panel variant** (default): Side-by-side layout with draggable divider.

```tsx
<ListDetail variant="panel" listWidth={360}>
  <ListDetail.List>
    {/* List content */}
  </ListDetail.List>
  <ListDetail.Detail>
    {/* Detail content */}
  </ListDetail.Detail>
</ListDetail>
```

**Dialog variant**: Full-width list with detail in a modal dialog.

```tsx
<ListDetail variant="dialog" onClose={() => setSelected(null)}>
  <ListDetail.List>
    {/* List takes full width */}
  </ListDetail.List>
  <ListDetail.Detail>
    {/* Opens in a modal dialog */}
  </ListDetail.Detail>
</ListDetail>
```

Props:

- `variant`: `"panel"` (default) | `"dialog"` | `"drawer"`
- `detailWidth`: fixed detail panel width in px; the list fills the rest (defaults to `DETAIL_PANEL_WIDTH`)
- `listWidth`: fixed list panel width in px; the detail fills the rest (use either `detailWidth` or `listWidth`, not both)
- `minDetailWidth`, `maxDetailWidth`, `minListWidth`: drag limits in px
- `onDetailWidthChange`, `onDetailWidthReset`: called when the reader drags the divider or resets it with a double press
- `dialogHeight`: height of the dialog variant
- `activePanel`: `"list"` | `"detail"` (controlled mode)
- `onClose`: Callback when dialog is dismissed (dialog variant only)

Panel variant features:
- Responsive: collapses to single-panel on mobile
- Draggable divider with keyboard support (ArrowLeft/Right)

Sub-components: `ListDetail.List`, `ListDetail.Detail`, `ListDetail.ViewSwitch`.

`ListDetailRoot` is the same component as `ListDetail` - exported as an alias for compound pattern composition.

#### CRUD search params

`CrudSearch` is the address of a CRUD page. `validateCrudSearch` reads it from a router's raw search
object and drops anything that is not one of its members, never throwing.

| Member | Type | Meaning |
|---|---|---|
| `id` | `string` | The open record. |
| `mode` | `"new" \| "edit"` | Whether the open view is a form. |
| `tab` | `string` | The open tab. |
| `filters` | `Record<string, string \| string[]>` | The list filters, keyed by filter key (`field.operator`, such as `status.in`). |

`id`, `mode` and `tab` are reserved and are dropped from inside `filters`. A value that is a number,
a boolean, a nested object or an array holding one, and any empty value, is dropped as well; a
one-element array stays an array. `buildCrudSearch(view, id, tab, filters)` carries `tab` and
`filters` through every view, so a record opened from a filtered list and closed again returns to the
same filtered list.

The framework knows no entity's filter keys. A page narrows `search.filters` to the keys its list
declares before applying them, so a stale link never sends a parameter the server refuses, and it
leaves out a filter over a field a tab already forces.

![A filter the reader commits is written to the address with replace, and an address that changes under the list is adopted by it](../../_media/pkg-ui-addressed-filters.en.svg)

**Applying and writing back.** `useCrudList` takes `addressedFilters` to keep its committed filters
in the address:

```tsx
const nav = useCrudNavigation(search, onNavigate);
const list = useCrudList(useListJobs, {
  filterMode: "immediate",
  addressedFilters: {
    value: nav.filters,          // what the address carries now
    onChange: nav.setFilters,    // writes the reader's change with `replace: true`
    controls: filterDefs,        // so a toggle's "true" reads back as a boolean
    forced: tabParams,           // filters over a field the tab pins are not applied
  },
});
```

A list opened with filters starts on them, draws them as badges in `CrudList.FilterBar` and sends
its first request with them. A change the reader commits is handed to `onChange`; an address that
changes under the list (a followed link, Back) is adopted and returns the list to its first page.
`defaultFilters` apply only where the address names none. A filter over a field a tab pins is left
out of the list but stays in the address until the reader's next filter change writes it out, and
it applies again if the reader moves to a tab that no longer pins that field. A list without
`addressedFilters` is unchanged. `onNavigate` is called as `onNavigate(search, { replace: true })` for a filter change, so
the route's handler passes `replace` on:

```tsx
onNavigate={(next, options) => navigate({ to: "/jobs", search: next, replace: options?.replace })}
```

**One request for a count and its list.** `filtersToRequestParams(filters, { controls, forced,
transformFilters, searchKey })` returns the request parameters the list sends for a set of filters,
without its page window. A tile that counts what its link opens calls it for both (`useListCount`
stands for the application's own count hook; the framework does not export one):

```tsx
const failed = { "status.in": ["FAILED"] };
const count = useListCount(useListJobs, filtersToRequestParams(failed));
const href = { to: "/jobs", search: { filters: failed } };
```

**Wire form.** With `flatSearch` (the search serializer of `createRouter`), each filter is one
bracketed parameter, an array repeated once per member:
`/jobs?filters[status.in]=FAILED&filters[status.in]=PAUSED`. A filter written once reads back as a
string; `decodeAddressedFilters` reads the set operators (`in`, `notIn`) as arrays either way. With
a router's default serializer the object travels as JSON. `useUrlSync` is a separate, flat
query-string mechanism; it writes `filters[key]` for the same keys but replaces the whole search, so
a page that carries `id` or `tab` uses `addressedFilters` instead.

### Router Adapters

The package is router-agnostic. Use `CrudProvider` to inject a router adapter.

```tsx
import { CrudProvider, createReactRouterAdapter } from "@simplix-react/ui";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";

function AppShell() {
  const adapter = createReactRouterAdapter({ useNavigate, useSearchParams, useLocation });

  return (
    <CrudProvider router={adapter}>
      {/* CRUD pages can now use useRouter(), useUrlSync(), etc. */}
    </CrudProvider>
  );
}
```

### UIProvider

Override base components globally. Supports nesting for scoped overrides.

```tsx
import { UIProvider } from "@simplix-react/ui";
import { MyInput, MySelect } from "./custom-components";

<UIProvider overrides={{
  Input: MyInput,
  Select: {
    Root: MySelect.Root,
    Trigger: MySelect.Trigger,
    Value: MySelect.Value,
    Content: MySelect.Content,
    Item: MySelect.Item,
  },
}}>
  {/* All fields now use custom input/select */}
</UIProvider>
```

Overridable components (`UIComponents`): `Input`, `Textarea`, `Label`, `Switch`, `Checkbox`, `Badge`, `Calendar`, `Button`, `Skeleton`; the compounds `Select`, `RadioGroup`, `Dialog`, `Sheet`, `Popover`, `Tooltip`, `DropdownMenu`, `Tabs`, `Command`, `Table`; the primitives `Stack`, `Flex`, `Grid`, `Heading`, `Text`, `Card`; and `SectionShell`, `QueryFallback`, `CrudDelete`, `FieldWrapper`, `DetailFieldWrapper`. `Container` and `Section` are exported but not overridable.

### Utilities

| Function | Description |
| --- | --- |
| `cn(...inputs)` | Merges class names with `clsx` + `tailwind-merge` |
| `toTestId(label)` | Converts a label string to a kebab-case `data-testid` value |
| `sanitizeHtml(dirty)` | Sanitizes HTML via DOMPurify |

## Accessibility

- `FieldWrapper` generates the field's ids and hands `{ id, labelId }` to a render-function child, so every control gets an accessible name: `id` plus the label's `htmlFor` for a labelable control, or `aria-labelledby={labelId}` for a composite one. A plain-element child is named by the wrapping fieldset instead.
- Icon-only controls (row actions, toolbar buttons) carry their own `aria-label`; a tooltip describes a control but does not name one.
- Hidden labels use `sr-only` class for screen reader accessibility
- Error messages use `role="alert"` for live announcements
- `aria-invalid` set on inputs when errors are present
- `aria-label` provided when `layout="hidden"`
- Keyboard navigation support via `useKeyboardNav` hook
- Sort buttons and pagination controls have descriptive `aria-label`
- Selection checkboxes have row-specific `aria-label`

## Peer Dependencies

```json
{
  "@simplix-react/api": "workspace:*",
  "@simplix-react/form": "workspace:*",
  "@simplix-react/i18n": "workspace:*",
  "@simplix-react/react": "workspace:*",
  "@tanstack/react-query": ">=5.0.0",
  "react": ">=18.0.0",
  "react-router-dom": ">=6.0.0"
}
```

`react-router-dom` is an optional peer, required only when using `createReactRouterAdapter`. `createTanstackRouterAdapter` adapts TanStack Router, and any other `RouterAdapter` can be provided via `CrudProvider`.

## License

See root LICENSE file.

## Namespaces

- [DetailFields](namespaces/DetailFields/README.md)
- [FormFields](namespaces/FormFields/README.md)

## Enumerations

- [SearchOperator](enumerations/SearchOperator.md)

## Classes

- [CrudErrorBoundary](classes/CrudErrorBoundary.md)

## Interfaces

- [AdaptOrvalListOptions](interfaces/AdaptOrvalListOptions.md)
- [AddressedFilters](interfaces/AddressedFilters.md)
- [AdvancedSelectFilterOption](interfaces/AdvancedSelectFilterOption.md)
- [AdvancedSelectFilterProps](interfaces/AdvancedSelectFilterProps.md)
- [AdvancedTextFilterProps](interfaces/AdvancedTextFilterProps.md)
- [AlertBannerProps](interfaces/AlertBannerProps.md)
- [AreaChartProps](interfaces/AreaChartProps.md)
- [AssignmentChipProps](interfaces/AssignmentChipProps.md)
- [AttachmentRecord](interfaces/AttachmentRecord.md)
- [AttachmentTransport](interfaces/AttachmentTransport.md)
- [AuditData](interfaces/AuditData.md)
- [BadgeProps](interfaces/BadgeProps.md)
- [BarChartProps](interfaces/BarChartProps.md)
- [BaseChartProps](interfaces/BaseChartProps.md)
- [BooleanBadgeProps](interfaces/BooleanBadgeProps.md)
- [Bounds](interfaces/Bounds.md)
- [ButtonProps](interfaces/ButtonProps.md)
- [CalendarDateTextProps](interfaces/CalendarDateTextProps.md)
- [CalendarProps](interfaces/CalendarProps.md)
- [CardListProps](interfaces/CardListProps.md)
- [CardProps](interfaces/CardProps.md)
- [ChartAdapter](interfaces/ChartAdapter.md)
- [ChartCategory](interfaces/ChartCategory.md)
- [ChartProviderProps](interfaces/ChartProviderProps.md)
- [ChartSeries](interfaces/ChartSeries.md)
- [ChipFilterOption](interfaces/ChipFilterOption.md)
- [ChipFilterProps](interfaces/ChipFilterProps.md)
- [ChoiceChipOption](interfaces/ChoiceChipOption.md)
- [ChoiceChipsProps](interfaces/ChoiceChipsProps.md)
- [CodeEdit](interfaces/CodeEdit.md)
- [CodeInputProps](interfaces/CodeInputProps.md)
- [ColorPickerProps](interfaces/ColorPickerProps.md)
- [ColorTheme](interfaces/ColorTheme.md)
- [ColumnInfo](interfaces/ColumnInfo.md)
- [CommandComponents](interfaces/CommandComponents.md)
- [CommonDetailFieldProps](interfaces/CommonDetailFieldProps.md)
- [CommonFieldProps](interfaces/CommonFieldProps.md)
- [ConfirmDialogProps](interfaces/ConfirmDialogProps.md)
- [ContainerProps](interfaces/ContainerProps.md)
- [CountryFilterDef](interfaces/CountryFilterDef.md)
- [CountryOption](interfaces/CountryOption.md)
- [CropArea](interfaces/CropArea.md)
- [CropModalProps](interfaces/CropModalProps.md)
- [CrudDeleteProps](interfaces/CrudDeleteProps.md)
- [CrudDeleteWiredLabels](interfaces/CrudDeleteWiredLabels.md)
- [CrudDetailActionFooterProps](interfaces/CrudDetailActionFooterProps.md)
- [CrudDetailActionsProps](interfaces/CrudDetailActionsProps.md)
- [CrudDetailAuditFooterProps](interfaces/CrudDetailAuditFooterProps.md)
- [CrudDetailDefaultActionsProps](interfaces/CrudDetailDefaultActionsProps.md)
- [CrudDetailListProps](interfaces/CrudDetailListProps.md)
- [CrudDetailProps](interfaces/CrudDetailProps.md)
- [CrudDetailSectionProps](interfaces/CrudDetailSectionProps.md)
- [CrudDetailTableProps](interfaces/CrudDetailTableProps.md)
- [CrudErrorBoundaryProps](interfaces/CrudErrorBoundaryProps.md)
- [CrudFormActionsProps](interfaces/CrudFormActionsProps.md)
- [CrudFormProps](interfaces/CrudFormProps.md)
- [CrudFormSectionProps](interfaces/CrudFormSectionProps.md)
- [CrudListColumnContextValue](interfaces/CrudListColumnContextValue.md)
- [CrudListFilters](interfaces/CrudListFilters.md)
- [CrudListPagination](interfaces/CrudListPagination.md)
- [CrudListSelection](interfaces/CrudListSelection.md)
- [CrudListSort](interfaces/CrudListSort.md)
- [CrudMutation](interfaces/CrudMutation.md)
- [CrudNavigateOptions](interfaces/CrudNavigateOptions.md)
- [CrudProviderProps](interfaces/CrudProviderProps.md)
- [CrudSearch](interfaces/CrudSearch.md)
- [CurrencyOption](interfaces/CurrencyOption.md)
- [DateFilterProps](interfaces/DateFilterProps.md)
- [DateNavigatorProps](interfaces/DateNavigatorProps.md)
- [DatePickerProps](interfaces/DatePickerProps.md)
- [DateRange](interfaces/DateRange.md)
- [DateRangeFilterDef](interfaces/DateRangeFilterDef.md)
- [DateRangeFilterProps](interfaces/DateRangeFilterProps.md)
- [DateRangePickerProps](interfaces/DateRangePickerProps.md)
- [DeclaredFields](interfaces/DeclaredFields.md)
- [DecodeAddressedFiltersOptions](interfaces/DecodeAddressedFiltersOptions.md)
- [DeleteTarget](interfaces/DeleteTarget.md)
- [DetailFieldWrapperProps](interfaces/DetailFieldWrapperProps.md)
- [DetailListProps](interfaces/DetailListProps.md)
- [DetailListRowProps](interfaces/DetailListRowProps.md)
- [DetailProfileFeatsProps](interfaces/DetailProfileFeatsProps.md)
- [DetailProfileMetaProps](interfaces/DetailProfileMetaProps.md)
- [DetailProfileProps](interfaces/DetailProfileProps.md)
- [DialogComponents](interfaces/DialogComponents.md)
- [DisplayZoneProviderProps](interfaces/DisplayZoneProviderProps.md)
- [DonutChartProps](interfaces/DonutChartProps.md)
- [DropdownMenuComponents](interfaces/DropdownMenuComponents.md)
- [DynamicColorIconProps](interfaces/DynamicColorIconProps.md)
- [EditorFooterProps](interfaces/EditorFooterProps.md)
- [EmptyStateProps](interfaces/EmptyStateProps.md)
- [EmptyValueBadgeProps](interfaces/EmptyValueBadgeProps.md)
- [EntityFacet](interfaces/EntityFacet.md)
- [EntityFacetConfig](interfaces/EntityFacetConfig.md)
- [EntityOption](interfaces/EntityOption.md)
- [EntityOptionsConfig](interfaces/EntityOptionsConfig.md)
- [EntitySearch](interfaces/EntitySearch.md)
- [EntitySearchConfig](interfaces/EntitySearchConfig.md)
- [ErrorBoundaryState](interfaces/ErrorBoundaryState.md)
- [FacetedFilterDef](interfaces/FacetedFilterDef.md)
- [FacetedFilterOption](interfaces/FacetedFilterOption.md)
- [FacetedFilterOptionDef](interfaces/FacetedFilterOptionDef.md)
- [FacetedFilterProps](interfaces/FacetedFilterProps.md)
- [FeatureCardProps](interfaces/FeatureCardProps.md)
- [FieldControlProps](interfaces/FieldControlProps.md)
- [FieldMessageProps](interfaces/FieldMessageProps.md)
- [FieldVariant](interfaces/FieldVariant.md)
- [FieldWrapperProps](interfaces/FieldWrapperProps.md)
- [FileFieldApi](interfaces/FileFieldApi.md)
- [FileFieldSource](interfaces/FileFieldSource.md)
- [FilterActionsProps](interfaces/FilterActionsProps.md)
- [FilterBarProps](interfaces/FilterBarProps.md)
- [FilterDateRange](interfaces/FilterDateRange.md)
- [FilterState](interfaces/FilterState.md)
- [FiltersToRequestParamsOptions](interfaces/FiltersToRequestParamsOptions.md)
- [FixedMenuGroup](interfaces/FixedMenuGroup.md)
- [FixedMenuItem](interfaces/FixedMenuItem.md)
- [GridProps](interfaces/GridProps.md)
- [GroupedToggleFieldProps](interfaces/GroupedToggleFieldProps.md)
- [GroupedToggleGroup](interfaces/GroupedToggleGroup.md)
- [GroupedToggleOption](interfaces/GroupedToggleOption.md)
- [GroupedToggleOtherInfo](interfaces/GroupedToggleOtherInfo.md)
- [HasCoords](interfaces/HasCoords.md)
- [HeadingProps](interfaces/HeadingProps.md)
- [HeatmapCell](interfaces/HeatmapCell.md)
- [HeatmapChartProps](interfaces/HeatmapChartProps.md)
- [HeatmapPalette](interfaces/HeatmapPalette.md)
- [HeatmapSeries](interfaces/HeatmapSeries.md)
- [I18nTextProps](interfaces/I18nTextProps.md)
- [IconFieldProps](interfaces/IconFieldProps.md)
- [IconPickerProps](interfaces/IconPickerProps.md)
- [IconProps](interfaces/IconProps.md)
- [InstantTextProps](interfaces/InstantTextProps.md)
- [LabeledFieldProps](interfaces/LabeledFieldProps.md)
- [LineChartProps](interfaces/LineChartProps.md)
- [ListBulkActionProps](interfaces/ListBulkActionProps.md)
- [ListBulkActionsProps](interfaces/ListBulkActionsProps.md)
- [ListColumnProps](interfaces/ListColumnProps.md)
- [ListDetailBaseProps](interfaces/ListDetailBaseProps.md)
- [ListDetailContextValue](interfaces/ListDetailContextValue.md)
- [ListDetailPanelProps](interfaces/ListDetailPanelProps.md)
- [ListDetailViewSwitchProps](interfaces/ListDetailViewSwitchProps.md)
- [ListEmptyProps](interfaces/ListEmptyProps.md)
- [ListHook](interfaces/ListHook.md)
- [ListHookResult](interfaces/ListHookResult.md)
- [ListPaginationProps](interfaces/ListPaginationProps.md)
- [ListProps](interfaces/ListProps.md)
- [ListSearchParamsOptions](interfaces/ListSearchParamsOptions.md)
- [ListSearchProps](interfaces/ListSearchProps.md)
- [ListTableProps](interfaces/ListTableProps.md)
- [ListTableSlots](interfaces/ListTableSlots.md)
- [ListToolbarProps](interfaces/ListToolbarProps.md)
- [ListTotalBadgeProps](interfaces/ListTotalBadgeProps.md)
- [MapAutoFitProps](interfaces/MapAutoFitProps.md)
- [MapBoundsOverlayProps](interfaces/MapBoundsOverlayProps.md)
- [MapFitOptions](interfaces/MapFitOptions.md)
- [MapNavigatorProps](interfaces/MapNavigatorProps.md)
- [MapProviderContextValue](interfaces/MapProviderContextValue.md)
- [MapProviderProps](interfaces/MapProviderProps.md)
- [MediaEmbedProps](interfaces/MediaEmbedProps.md)
- [MenuContextValue](interfaces/MenuContextValue.md)
- [MenuGroupConfig](interfaces/MenuGroupConfig.md)
- [MenuNode](interfaces/MenuNode.md)
- [MenuProviderProps](interfaces/MenuProviderProps.md)
- [ModalSidebarBlockProps](interfaces/ModalSidebarBlockProps.md)
- [ModalSidebarProps](interfaces/ModalSidebarProps.md)
- [ModalSidebarRowProps](interfaces/ModalSidebarRowProps.md)
- [MultiTextFilterField](interfaces/MultiTextFilterField.md)
- [MultiTextFilterProps](interfaces/MultiTextFilterProps.md)
- [NavigationGroup](interfaces/NavigationGroup.md)
- [NavigationItem](interfaces/NavigationItem.md)
- [NumberFilterDef](interfaces/NumberFilterDef.md)
- [NumberFilterProps](interfaces/NumberFilterProps.md)
- [NumberInputProps](interfaces/NumberInputProps.md)
- [OperatorMeta](interfaces/OperatorMeta.md)
- [OrvalGetResultLike](interfaces/OrvalGetResultLike.md)
- [OrvalMutationLike](interfaces/OrvalMutationLike.md)
- [PageHeaderState](interfaces/PageHeaderState.md)
- [PaginationState](interfaces/PaginationState.md)
- [PanelHeaderProps](interfaces/PanelHeaderProps.md)
- [PieChartData](interfaces/PieChartData.md)
- [PieChartProps](interfaces/PieChartProps.md)
- [PopoverComponents](interfaces/PopoverComponents.md)
- [PresetColor](interfaces/PresetColor.md)
- [QrCodeProps](interfaces/QrCodeProps.md)
- [QueryFallbackProps](interfaces/QueryFallbackProps.md)
- [RadioGroupComponents](interfaces/RadioGroupComponents.md)
- [ReactRouterHooks](interfaces/ReactRouterHooks.md)
- [RemoteConfigQueryDef](interfaces/RemoteConfigQueryDef.md)
- [ReorderConfig](interfaces/ReorderConfig.md)
- [ResolveEmptyReasonInput](interfaces/ResolveEmptyReasonInput.md)
- [RouteMatcherProviderProps](interfaces/RouteMatcherProviderProps.md)
- [RouterAdapter](interfaces/RouterAdapter.md)
- [RouterBlockDecision](interfaces/RouterBlockDecision.md)
- [RouterBlockRequest](interfaces/RouterBlockRequest.md)
- [RowActionDef](interfaces/RowActionDef.md)
- [RunWithToastOptions](interfaces/RunWithToastOptions.md)
- [SaveButtonProps](interfaces/SaveButtonProps.md)
- [ScrollBoxProps](interfaces/ScrollBoxProps.md)
- [SearchPopoverGroup](interfaces/SearchPopoverGroup.md)
- [SearchPopoverProps](interfaces/SearchPopoverProps.md)
- [SectionProps](interfaces/SectionProps.md)
- [SectionShellProps](interfaces/SectionShellProps.md)
- [SelectComponents](interfaces/SelectComponents.md)
- [SelectTriggerProps](interfaces/SelectTriggerProps.md)
- [SettingSwitchProps](interfaces/SettingSwitchProps.md)
- [SheetComponents](interfaces/SheetComponents.md)
- [SignaturePadProps](interfaces/SignaturePadProps.md)
- [SortState](interfaces/SortState.md)
- [StackProps](interfaces/StackProps.md)
- [StatCardProps](interfaces/StatCardProps.md)
- [StatusBadgeProps](interfaces/StatusBadgeProps.md)
- [StatusDotProps](interfaces/StatusDotProps.md)
- [StatusToneToken](interfaces/StatusToneToken.md)
- [StepIndicatorProps](interfaces/StepIndicatorProps.md)
- [SteplineItem](interfaces/SteplineItem.md)
- [SteplineProps](interfaces/SteplineProps.md)
- [TableCardFrameProps](interfaces/TableCardFrameProps.md)
- [TableCardFrameValue](interfaces/TableCardFrameValue.md)
- [TableComponents](interfaces/TableComponents.md)
- [TabsComponents](interfaces/TabsComponents.md)
- [TabsContentProps](interfaces/TabsContentProps.md)
- [TabsListProps](interfaces/TabsListProps.md)
- [TanstackRouterLike](interfaces/TanstackRouterLike.md)
- [TextFilterDef](interfaces/TextFilterDef.md)
- [TextFilterOptionDef](interfaces/TextFilterOptionDef.md)
- [TextFilterProps](interfaces/TextFilterProps.md)
- [TextProps](interfaces/TextProps.md)
- [TimePickerProps](interfaces/TimePickerProps.md)
- [TimeRange](interfaces/TimeRange.md)
- [TimeRangeSelectorProps](interfaces/TimeRangeSelectorProps.md)
- [TimeRangeValue](interfaces/TimeRangeValue.md)
- [TimeValue](interfaces/TimeValue.md)
- [TimezoneFilterDef](interfaces/TimezoneFilterDef.md)
- [TimezoneOption](interfaces/TimezoneOption.md)
- [Toast](interfaces/Toast.md)
- [ToggleFilterDef](interfaces/ToggleFilterDef.md)
- [ToggleFilterProps](interfaces/ToggleFilterProps.md)
- [TooltipComponents](interfaces/TooltipComponents.md)
- [TreeConfig](interfaces/TreeConfig.md)
- [TreeEmptyProps](interfaces/TreeEmptyProps.md)
- [TreeHeaderActionsProps](interfaces/TreeHeaderActionsProps.md)
- [TreeMoveConfig](interfaces/TreeMoveConfig.md)
- [TreeMoveDialogProps](interfaces/TreeMoveDialogProps.md)
- [TreeMultiSelectFieldProps](interfaces/TreeMultiSelectFieldProps.md)
- [TreeNodeMetadata](interfaces/TreeNodeMetadata.md)
- [TreeProps](interfaces/TreeProps.md)
- [TreeReorderConfig](interfaces/TreeReorderConfig.md)
- [TreeReorderDialogProps](interfaces/TreeReorderDialogProps.md)
- [TreeSearchProps](interfaces/TreeSearchProps.md)
- [TreeSelectFieldProps](interfaces/TreeSelectFieldProps.md)
- [TreeTableProps](interfaces/TreeTableProps.md)
- [TreeToolbarProps](interfaces/TreeToolbarProps.md)
- [UIComponents](interfaces/UIComponents.md)
- [UIDefaults](interfaces/UIDefaults.md)
- [UIProviderProps](interfaces/UIProviderProps.md)
- [UnifiedTextFilterField](interfaces/UnifiedTextFilterField.md)
- [UnifiedTextFilterProps](interfaces/UnifiedTextFilterProps.md)
- [UseActiveMenuItemOptions](interfaces/UseActiveMenuItemOptions.md)
- [UseAutosaveOptions](interfaces/UseAutosaveOptions.md)
- [UseAutosaveReturn](interfaces/UseAutosaveReturn.md)
- [UseCommandOptions](interfaces/UseCommandOptions.md)
- [UseCommandResult](interfaces/UseCommandResult.md)
- [UseCrudDeleteDetailResult](interfaces/UseCrudDeleteDetailResult.md)
- [UseCrudDeleteListResult](interfaces/UseCrudDeleteListResult.md)
- [UseCrudDeleteWiredOptions](interfaces/UseCrudDeleteWiredOptions.md)
- [UseCrudDeleteWiredResult](interfaces/UseCrudDeleteWiredResult.md)
- [UseCrudFormSubmitOptions](interfaces/UseCrudFormSubmitOptions.md)
- [UseCrudFormSubmitResult](interfaces/UseCrudFormSubmitResult.md)
- [UseCrudListOptions](interfaces/UseCrudListOptions.md)
- [UseCrudListResult](interfaces/UseCrudListResult.md)
- [UseCrudNavigationResult](interfaces/UseCrudNavigationResult.md)
- [UseCrudPageStateResult](interfaces/UseCrudPageStateResult.md)
- [UseFadeTransitionOptions](interfaces/UseFadeTransitionOptions.md)
- [UseFadeTransitionResult](interfaces/UseFadeTransitionResult.md)
- [UseFilterBarStateOptions](interfaces/UseFilterBarStateOptions.md)
- [UseKeyboardNavOptions](interfaces/UseKeyboardNavOptions.md)
- [UseListDetailStateOptions](interfaces/UseListDetailStateOptions.md)
- [UseListDetailStateResult](interfaces/UseListDetailStateResult.md)
- [UseMapNavigatorOptions](interfaces/UseMapNavigatorOptions.md)
- [UseMapNavigatorResult](interfaces/UseMapNavigatorResult.md)
- [UseMapPageDataOptions](interfaces/UseMapPageDataOptions.md)
- [UseMapPageDataReturn](interfaces/UseMapPageDataReturn.md)
- [UseOrvalOptionsConfig](interfaces/UseOrvalOptionsConfig.md)
- [UseOrvalOptionsResult](interfaces/UseOrvalOptionsResult.md)
- [UseServerSearchOptionsConfig](interfaces/UseServerSearchOptionsConfig.md)
- [UseServerSearchOptionsReturn](interfaces/UseServerSearchOptionsReturn.md)
- [UseTreeExpansionOptions](interfaces/UseTreeExpansionOptions.md)
- [UseTreeExpansionResult](interfaces/UseTreeExpansionResult.md)
- [UseUnsavedChangesOptions](interfaces/UseUnsavedChangesOptions.md)
- [UseUnsavedChangesReturn](interfaces/UseUnsavedChangesReturn.md)
- [UseUrlSyncOptions](interfaces/UseUrlSyncOptions.md)
- [UseVirtualListOptions](interfaces/UseVirtualListOptions.md)
- [WallClockTextProps](interfaces/WallClockTextProps.md)
- [WindowPreset](interfaces/WindowPreset.md)
- [WizardProps](interfaces/WizardProps.md)
- [WizardStepProps](interfaces/WizardStepProps.md)

## Type Aliases

- [ActionType](type-aliases/ActionType.md)
- [ActionVariant](type-aliases/ActionVariant.md)
- [AlertDensity](type-aliases/AlertDensity.md)
- [AlertTone](type-aliases/AlertTone.md)
- [AutosaveStatus](type-aliases/AutosaveStatus.md)
- [BadgeVariants](type-aliases/BadgeVariants.md)
- [ButtonVariants](type-aliases/ButtonVariants.md)
- [CardTag](type-aliases/CardTag.md)
- [CardVariants](type-aliases/CardVariants.md)
- [CheckboxProps](type-aliases/CheckboxProps.md)
- [CommandDone](type-aliases/CommandDone.md)
- [CommandFailed](type-aliases/CommandFailed.md)
- [CommandInvalidation](type-aliases/CommandInvalidation.md)
- [CommandMutationHook](type-aliases/CommandMutationHook.md)
- [CommandOutcome](type-aliases/CommandOutcome.md)
- [ContainerVariants](type-aliases/ContainerVariants.md)
- [CrudDetailVariant](type-aliases/CrudDetailVariant.md)
- [CrudListViewMode](type-aliases/CrudListViewMode.md)
- [CrudSearchFilters](type-aliases/CrudSearchFilters.md)
- [CrudView](type-aliases/CrudView.md)
- [DateLike](type-aliases/DateLike.md)
- [DetailView](type-aliases/DetailView.md)
- [DialogBodyProps](type-aliases/DialogBodyProps.md)
- [DialogContentProps](type-aliases/DialogContentProps.md)
- [DialogDescriptionProps](type-aliases/DialogDescriptionProps.md)
- [DialogFooterProps](type-aliases/DialogFooterProps.md)
- [DialogHeaderProps](type-aliases/DialogHeaderProps.md)
- [DialogOverlayProps](type-aliases/DialogOverlayProps.md)
- [DialogTitleProps](type-aliases/DialogTitleProps.md)
- [DropdownMenuCheckboxItemProps](type-aliases/DropdownMenuCheckboxItemProps.md)
- [DropdownMenuContentProps](type-aliases/DropdownMenuContentProps.md)
- [DropdownMenuItemProps](type-aliases/DropdownMenuItemProps.md)
- [DropdownMenuLabelProps](type-aliases/DropdownMenuLabelProps.md)
- [DropdownMenuRadioItemProps](type-aliases/DropdownMenuRadioItemProps.md)
- [DropdownMenuSeparatorProps](type-aliases/DropdownMenuSeparatorProps.md)
- [DropdownMenuSubContentProps](type-aliases/DropdownMenuSubContentProps.md)
- [DropdownMenuSubTriggerProps](type-aliases/DropdownMenuSubTriggerProps.md)
- [DynamicColorIconPreset](type-aliases/DynamicColorIconPreset.md)
- [EmptyReason](type-aliases/EmptyReason.md)
- [FieldWrapperChildren](type-aliases/FieldWrapperChildren.md)
- [FilterControl](type-aliases/FilterControl.md)
- [FilterDef](type-aliases/FilterDef.md)
- [FlexProps](type-aliases/FlexProps.md)
- [GeoPoint](type-aliases/GeoPoint.md)
- [GridVariants](type-aliases/GridVariants.md)
- [HeadingTag](type-aliases/HeadingTag.md)
- [HeadingVariants](type-aliases/HeadingVariants.md)
- [HeatmapColorTheme](type-aliases/HeatmapColorTheme.md)
- [I18nFieldPairs](type-aliases/I18nFieldPairs.md)
- [IconComponent](type-aliases/IconComponent.md)
- [IconData](type-aliases/IconData.md)
- [IconLibrary](type-aliases/IconLibrary.md)
- [IconName](type-aliases/IconName.md)
- [InputProps](type-aliases/InputProps.md)
- [LabelProps](type-aliases/LabelProps.md)
- [LanguageSelectorPlacement](type-aliases/LanguageSelectorPlacement.md)
- [LinkTarget](type-aliases/LinkTarget.md)
- [ListDetailProps](type-aliases/ListDetailProps.md)
- [ListDetailVariant](type-aliases/ListDetailVariant.md)
- [MapContextValue](type-aliases/MapContextValue.md)
- [MapControlsPosition](type-aliases/MapControlsPosition.md)
- [MapControlsProps](type-aliases/MapControlsProps.md)
- [MapMarkerProps](type-aliases/MapMarkerProps.md)
- [MapPinContainerProps](type-aliases/MapPinContainerProps.md)
- [MapProps](type-aliases/MapProps.md)
- [MapRef](type-aliases/MapRef.md)
- [MapStyleOption](type-aliases/MapStyleOption.md)
- [MapTheme](type-aliases/MapTheme.md)
- [MenuPermissionFilter](type-aliases/MenuPermissionFilter.md)
- [NavigationMenuContentProps](type-aliases/NavigationMenuContentProps.md)
- [NavigationMenuIndicatorProps](type-aliases/NavigationMenuIndicatorProps.md)
- [NavigationMenuItemProps](type-aliases/NavigationMenuItemProps.md)
- [NavigationMenuLinkProps](type-aliases/NavigationMenuLinkProps.md)
- [NavigationMenuListProps](type-aliases/NavigationMenuListProps.md)
- [NavigationMenuProps](type-aliases/NavigationMenuProps.md)
- [NavigationMenuTriggerProps](type-aliases/NavigationMenuTriggerProps.md)
- [NavigationMenuViewportProps](type-aliases/NavigationMenuViewportProps.md)
- [OrvalListHookLike](type-aliases/OrvalListHookLike.md)
- [OrvalOptionsHookLike](type-aliases/OrvalOptionsHookLike.md)
- [PopoverContentProps](type-aliases/PopoverContentProps.md)
- [RadioGroupItemProps](type-aliases/RadioGroupItemProps.md)
- [RadioGroupProps](type-aliases/RadioGroupProps.md)
- [RouteMatcher](type-aliases/RouteMatcher.md)
- [SelectContentProps](type-aliases/SelectContentProps.md)
- [SelectItemProps](type-aliases/SelectItemProps.md)
- [SelectLabelProps](type-aliases/SelectLabelProps.md)
- [SelectSeparatorProps](type-aliases/SelectSeparatorProps.md)
- [SeparatorProps](type-aliases/SeparatorProps.md)
- [SheetContentProps](type-aliases/SheetContentProps.md)
- [SheetDescriptionProps](type-aliases/SheetDescriptionProps.md)
- [SheetFooterProps](type-aliases/SheetFooterProps.md)
- [SheetHeaderProps](type-aliases/SheetHeaderProps.md)
- [SheetTitleProps](type-aliases/SheetTitleProps.md)
- [SkeletonProps](type-aliases/SkeletonProps.md)
- [StackVariants](type-aliases/StackVariants.md)
- [StatusTone](type-aliases/StatusTone.md)
- [SwitchProps](type-aliases/SwitchProps.md)
- [TableBodyProps](type-aliases/TableBodyProps.md)
- [TableCaptionProps](type-aliases/TableCaptionProps.md)
- [TableCellProps](type-aliases/TableCellProps.md)
- [TableFooterProps](type-aliases/TableFooterProps.md)
- [TableHeaderProps](type-aliases/TableHeaderProps.md)
- [TableHeadProps](type-aliases/TableHeadProps.md)
- [TableProps](type-aliases/TableProps.md)
- [TableRowProps](type-aliases/TableRowProps.md)
- [TabsTriggerProps](type-aliases/TabsTriggerProps.md)
- [TextareaProps](type-aliases/TextareaProps.md)
- [TextTag](type-aliases/TextTag.md)
- [TextVariants](type-aliases/TextVariants.md)
- [TooltipContentProps](type-aliases/TooltipContentProps.md)
- [TooltipProviderProps](type-aliases/TooltipProviderProps.md)
- [UnderForced](type-aliases/UnderForced.md)
- [WithValidCoords](type-aliases/WithValidCoords.md)

## Variables

- [AlertBanner](variables/AlertBanner.md)
- [apexChartsAdapter](variables/apexChartsAdapter.md)
- [AssignmentPanel](variables/AssignmentPanel.md)
- [Badge](variables/Badge.md)
- [badgeVariants](variables/badgeVariants.md)
- [Button](variables/Button.md)
- [buttonVariants](variables/buttonVariants.md)
- [Calendar](variables/Calendar.md)
- [Card](variables/Card.md)
- [Checkbox](variables/Checkbox.md)
- [Command](variables/Command.md)
- [CommandEmpty](variables/CommandEmpty.md)
- [CommandGroup](variables/CommandGroup.md)
- [CommandInput](variables/CommandInput.md)
- [CommandItem](variables/CommandItem.md)
- [CommandList](variables/CommandList.md)
- [CommandSeparator](variables/CommandSeparator.md)
- [Container](variables/Container.md)
- [CrudDetail](variables/CrudDetail.md)
- [CrudForm](variables/CrudForm.md)
- [CrudList](variables/CrudList.md)
- [CrudListColumnContext](variables/CrudListColumnContext.md)
- [CrudTree](variables/CrudTree.md)
- [dateOperatorConfig](variables/dateOperatorConfig.md)
- [DEFAULT\_MAP\_FIT\_OPTIONS](variables/DEFAULT_MAP_FIT_OPTIONS.md)
- [DETAIL\_PANEL\_WIDTH](variables/DETAIL_PANEL_WIDTH.md)
- [DetailList](variables/DetailList.md)
- [DetailListRow](variables/DetailListRow.md)
- [DetailProfile](variables/DetailProfile.md)
- [Dialog](variables/Dialog.md)
- [DialogClose](variables/DialogClose.md)
- [DialogContent](variables/DialogContent.md)
- [DialogDescription](variables/DialogDescription.md)
- [DialogOverlay](variables/DialogOverlay.md)
- [DialogPortal](variables/DialogPortal.md)
- [DialogTitle](variables/DialogTitle.md)
- [DialogTrigger](variables/DialogTrigger.md)
- [DropdownMenu](variables/DropdownMenu.md)
- [DropdownMenuCheckboxItem](variables/DropdownMenuCheckboxItem.md)
- [DropdownMenuContent](variables/DropdownMenuContent.md)
- [DropdownMenuGroup](variables/DropdownMenuGroup.md)
- [DropdownMenuItem](variables/DropdownMenuItem.md)
- [DropdownMenuLabel](variables/DropdownMenuLabel.md)
- [DropdownMenuPortal](variables/DropdownMenuPortal.md)
- [DropdownMenuRadioGroup](variables/DropdownMenuRadioGroup.md)
- [DropdownMenuRadioItem](variables/DropdownMenuRadioItem.md)
- [DropdownMenuSeparator](variables/DropdownMenuSeparator.md)
- [DropdownMenuSub](variables/DropdownMenuSub.md)
- [DropdownMenuSubContent](variables/DropdownMenuSubContent.md)
- [DropdownMenuSubTrigger](variables/DropdownMenuSubTrigger.md)
- [DropdownMenuTrigger](variables/DropdownMenuTrigger.md)
- [DynamicColorIconPresets](variables/DynamicColorIconPresets.md)
- [EMPTY\_VALUE\_TEXT](variables/EMPTY_VALUE_TEXT.md)
- [FieldVariantContext](variables/FieldVariantContext.md)
- [flatSearch](variables/flatSearch.md)
- [Flex](variables/Flex.md)
- [Grid](variables/Grid.md)
- [Heading](variables/Heading.md)
- [headingVariants](variables/headingVariants.md)
- [HEATMAP\_THEMES](variables/HEATMAP_THEMES.md)
- [Icon](variables/Icon.md)
- [IconPicker](variables/IconPicker.md)
- [Input](variables/Input.md)
- [Label](variables/Label.md)
- [LIST\_READ\_META](variables/LIST_READ_META.md)
- [ListDetail](variables/ListDetail.md)
- [Map](variables/Map.md)
- [MENU\_TREE\_QUERY\_KEY](variables/MENU_TREE_QUERY_KEY.md)
- [ModalSidebar](variables/ModalSidebar.md)
- [NavigationMenuContent](variables/NavigationMenuContent.md)
- [NavigationMenuIndicator](variables/NavigationMenuIndicator.md)
- [NavigationMenuItem](variables/NavigationMenuItem.md)
- [NavigationMenuLink](variables/NavigationMenuLink.md)
- [NavigationMenuList](variables/NavigationMenuList.md)
- [NavigationMenuTrigger](variables/NavigationMenuTrigger.md)
- [NavigationMenuViewport](variables/NavigationMenuViewport.md)
- [NumberInput](variables/NumberInput.md)
- [numberOperatorOrder](variables/numberOperatorOrder.md)
- [operatorConfig](variables/operatorConfig.md)
- [OWN\_REFUSAL\_META](variables/OWN_REFUSAL_META.md)
- [Popover](variables/Popover.md)
- [PopoverAnchor](variables/PopoverAnchor.md)
- [PopoverContent](variables/PopoverContent.md)
- [PopoverTrigger](variables/PopoverTrigger.md)
- [RadioGroup](variables/RadioGroup.md)
- [RadioGroupItem](variables/RadioGroupItem.md)
- [RouteMatcherContext](variables/RouteMatcherContext.md)
- [RouterContext](variables/RouterContext.md)
- [SEARCHABLE\_KEYWORD\_PARAM](variables/SEARCHABLE_KEYWORD_PARAM.md)
- [Section](variables/Section.md)
- [Select](variables/Select.md)
- [SelectContent](variables/SelectContent.md)
- [SelectGroup](variables/SelectGroup.md)
- [SelectItem](variables/SelectItem.md)
- [SelectLabel](variables/SelectLabel.md)
- [selectOperatorConfig](variables/selectOperatorConfig.md)
- [SelectSeparator](variables/SelectSeparator.md)
- [SelectTrigger](variables/SelectTrigger.md)
- [SelectValue](variables/SelectValue.md)
- [Separator](variables/Separator.md)
- [Sheet](variables/Sheet.md)
- [SheetClose](variables/SheetClose.md)
- [SheetContent](variables/SheetContent.md)
- [SheetDescription](variables/SheetDescription.md)
- [SheetTitle](variables/SheetTitle.md)
- [SheetTrigger](variables/SheetTrigger.md)
- [Skeleton](variables/Skeleton.md)
- [Stack](variables/Stack.md)
- [STATUS\_TONE\_NAMES](variables/STATUS_TONE_NAMES.md)
- [STATUS\_TONES](variables/STATUS_TONES.md)
- [StatusBadge](variables/StatusBadge.md)
- [StatusDot](variables/StatusDot.md)
- [Switch](variables/Switch.md)
- [switchVariants](variables/switchVariants.md)
- [Table](variables/Table.md)
- [TableBody](variables/TableBody.md)
- [TableCaption](variables/TableCaption.md)
- [TableCardFrameContext](variables/TableCardFrameContext.md)
- [TableCell](variables/TableCell.md)
- [TableFooter](variables/TableFooter.md)
- [TableHead](variables/TableHead.md)
- [TableHeader](variables/TableHeader.md)
- [TableRow](variables/TableRow.md)
- [Tabs](variables/Tabs.md)
- [TabsContent](variables/TabsContent.md)
- [TabsList](variables/TabsList.md)
- [TabsTrigger](variables/TabsTrigger.md)
- [Text](variables/Text.md)
- [Textarea](variables/Textarea.md)
- [textOperatorOrder](variables/textOperatorOrder.md)
- [textVariants](variables/textVariants.md)
- [THEMES](variables/THEMES.md)
- [Tooltip](variables/Tooltip.md)
- [TooltipContent](variables/TooltipContent.md)
- [TooltipTrigger](variables/TooltipTrigger.md)
- [UI\_DEFAULTS](variables/UI_DEFAULTS.md)
- [UIComponentContext](variables/UIComponentContext.md)
- [UIDefaultsContext](variables/UIDefaultsContext.md)
- [Wizard](variables/Wizard.md)

## Functions

- [adaptForcedList](functions/adaptForcedList.md)
- [adaptOrvalCreate](functions/adaptOrvalCreate.md)
- [adaptOrvalDelete](functions/adaptOrvalDelete.md)
- [adaptOrvalGet](functions/adaptOrvalGet.md)
- [adaptOrvalList](functions/adaptOrvalList.md)
- [adaptOrvalOrder](functions/adaptOrvalOrder.md)
- [adaptOrvalUpdate](functions/adaptOrvalUpdate.md)
- [addDays](functions/addDays.md)
- [addToast](functions/addToast.md)
- [AdvancedSelectFilter](functions/AdvancedSelectFilter.md)
- [AdvancedTextFilter](functions/AdvancedTextFilter.md)
- [ArrowLeftIcon](functions/ArrowLeftIcon.md)
- [asPlainDate](functions/asPlainDate.md)
- [asZonedInstant](functions/asZonedInstant.md)
- [BooleanBadge](functions/BooleanBadge.md)
- [buildCrudSearch](functions/buildCrudSearch.md)
- [CalendarDateText](functions/CalendarDateText.md)
- [CardList](functions/CardList.md)
- [cardVariants](functions/cardVariants.md)
- [ChartProvider](functions/ChartProvider.md)
- [ChipFilter](functions/ChipFilter.md)
- [chipFilterValues](functions/chipFilterValues.md)
- [ChoiceChips](functions/ChoiceChips.md)
- [clampTimeValue](functions/clampTimeValue.md)
- [clampToRange](functions/clampToRange.md)
- [cn](functions/cn.md)
- [codeBackspace](functions/codeBackspace.md)
- [codeFocusable](functions/codeFocusable.md)
- [CodeInput](functions/CodeInput.md)
- [codePaste](functions/codePaste.md)
- [codeType](functions/codeType.md)
- [collectExpandKeys](functions/collectExpandKeys.md)
- [ColorDot](functions/ColorDot.md)
- [ColorPicker](functions/ColorPicker.md)
- [computeBoundingCircle](functions/computeBoundingCircle.md)
- [computeBounds](functions/computeBounds.md)
- [configureAttachmentTransport](functions/configureAttachmentTransport.md)
- [ConfirmDialog](functions/ConfirmDialog.md)
- [containerVariants](functions/containerVariants.md)
- [countryFromTimezone](functions/countryFromTimezone.md)
- [createAppConfig](functions/createAppConfig.md)
- [createEntityFacet](functions/createEntityFacet.md)
- [createEntityOptions](functions/createEntityOptions.md)
- [createEntitySearch](functions/createEntitySearch.md)
- [createFileFieldApi](functions/createFileFieldApi.md)
- [createOverrides](functions/createOverrides.md)
- [createReactRouterAdapter](functions/createReactRouterAdapter.md)
- [createTanstackRouterAdapter](functions/createTanstackRouterAdapter.md)
- [cropImageToFile](functions/cropImageToFile.md)
- [CropModal](functions/CropModal.md)
- [CrudDelete](functions/CrudDelete.md)
- [CrudProvider](functions/CrudProvider.md)
- [currencyDecimalPlaces](functions/currencyDecimalPlaces.md)
- [DateFilter](functions/DateFilter.md)
- [DateNavigator](functions/DateNavigator.md)
- [DatePicker](functions/DatePicker.md)
- [DateRangeFilter](functions/DateRangeFilter.md)
- [DateRangePicker](functions/DateRangePicker.md)
- [decodeAddressedFilters](functions/decodeAddressedFilters.md)
- [decodeCalendarDate](functions/decodeCalendarDate.md)
- [decodeInstant](functions/decodeInstant.md)
- [decodeWallClockTime](functions/decodeWallClockTime.md)
- [destinationPoint](functions/destinationPoint.md)
- [DetailFieldWrapper](functions/DetailFieldWrapper.md)
- [DialogBody](functions/DialogBody.md)
- [DialogFooter](functions/DialogFooter.md)
- [DialogHeader](functions/DialogHeader.md)
- [dismissAllErrors](functions/dismissAllErrors.md)
- [dismissError](functions/dismissError.md)
- [dispatchError](functions/dispatchError.md)
- [DisplayZoneProvider](functions/DisplayZoneProvider.md)
- [DynamicColorIcon](functions/DynamicColorIcon.md)
- [EditorFooter](functions/EditorFooter.md)
- [EmptyState](functions/EmptyState.md)
- [EmptyValue](functions/EmptyValue.md)
- [EmptyValueBadge](functions/EmptyValueBadge.md)
- [encodeAddressedFilters](functions/encodeAddressedFilters.md)
- [endOfDay](functions/endOfDay.md)
- [endOfMonth](functions/endOfMonth.md)
- [endOfWeek](functions/endOfWeek.md)
- [endOfYear](functions/endOfYear.md)
- [FacetedFilter](functions/FacetedFilter.md)
- [FeatureCard](functions/FeatureCard.md)
- [FieldMessage](functions/FieldMessage.md)
- [FieldWrapper](functions/FieldWrapper.md)
- [FilterActions](functions/FilterActions.md)
- [FilterBar](functions/FilterBar.md)
- [filtersOutsideForced](functions/filtersOutsideForced.md)
- [filtersToRequestParams](functions/filtersToRequestParams.md)
- [fitMapToBounds](functions/fitMapToBounds.md)
- [forcedScope](functions/forcedScope.md)
- [formatBytes](functions/formatBytes.md)
- [formatDateMedium](functions/formatDateMedium.md)
- [formatDateRange](functions/formatDateRange.md)
- [formatDateShort](functions/formatDateShort.md)
- [formatDateTime](functions/formatDateTime.md)
- [formatRelativeTime](functions/formatRelativeTime.md)
- [generateLocalId](functions/generateLocalId.md)
- [geoCircle](functions/geoCircle.md)
- [getActionColumnWidth](functions/getActionColumnWidth.md)
- [getAttachmentTransport](functions/getAttachmentTransport.md)
- [getFilterLayout](functions/getFilterLayout.md)
- [getSiblings](functions/getSiblings.md)
- [gridVariants](functions/gridVariants.md)
- [GroupedToggleField](functions/GroupedToggleField.md)
- [groupValidationErrors](functions/groupValidationErrors.md)
- [haversineDistance](functions/haversineDistance.md)
- [I18nText](functions/I18nText.md)
- [IconField](functions/IconField.md)
- [insertFilterSeparators](functions/insertFilterSeparators.md)
- [installClipboardFallback](functions/installClipboardFallback.md)
- [installRandomUUIDFallback](functions/installRandomUUIDFallback.md)
- [InstantText](functions/InstantText.md)
- [isHourDisabled](functions/isHourDisabled.md)
- [isHourOutOfRange](functions/isHourOutOfRange.md)
- [isMinuteDisabled](functions/isMinuteDisabled.md)
- [isMinuteOutOfRange](functions/isMinuteOutOfRange.md)
- [isOnPath](functions/isOnPath.md)
- [isSameDay](functions/isSameDay.md)
- [isSameMonth](functions/isSameMonth.md)
- [isSameWeek](functions/isSameWeek.md)
- [isValidCoord](functions/isValidCoord.md)
- [LabeledField](functions/LabeledField.md)
- [ListDetailRoot](functions/ListDetailRoot.md)
- [ListDetailViewSwitch](functions/ListDetailViewSwitch.md)
- [listSearchParams](functions/listSearchParams.md)
- [ListTotalBadge](functions/ListTotalBadge.md)
- [makeFilterKey](functions/makeFilterKey.md)
- [MapAutoFit](functions/MapAutoFit.md)
- [MapBoundsOverlay](functions/MapBoundsOverlay.md)
- [MapControls](functions/MapControls.md)
- [MapMarker](functions/MapMarker.md)
- [MapNavigator](functions/MapNavigator.md)
- [MapPinContainer](functions/MapPinContainer.md)
- [MapProvider](functions/MapProvider.md)
- [MediaEmbed](functions/MediaEmbed.md)
- [MenuLink](functions/MenuLink.md)
- [MenuProvider](functions/MenuProvider.md)
- [MultiTextFilter](functions/MultiTextFilter.md)
- [NavigationMenu](functions/NavigationMenu.md)
- [navigationMenuTriggerStyle](functions/navigationMenuTriggerStyle.md)
- [NumberFilter](functions/NumberFilter.md)
- [padTimeUnit](functions/padTimeUnit.md)
- [PageHeaderProvider](functions/PageHeaderProvider.md)
- [PanelHeader](functions/PanelHeader.md)
- [parseCrudSearch](functions/parseCrudSearch.md)
- [parseDate](functions/parseDate.md)
- [parseFilterKey](functions/parseFilterKey.md)
- [parseRfc3339](functions/parseRfc3339.md)
- [prepareValues](functions/prepareValues.md)
- [QrCode](functions/QrCode.md)
- [QueryFallback](functions/QueryFallback.md)
- [readsUnder](functions/readsUnder.md)
- [removeToast](functions/removeToast.md)
- [resolveEmptyReason](functions/resolveEmptyReason.md)
- [RouteMatcherProvider](functions/RouteMatcherProvider.md)
- [RowActionCell](functions/RowActionCell.md)
- [runWithToast](functions/runWithToast.md)
- [sanitizeHtml](functions/sanitizeHtml.md)
- [saveBlob](functions/saveBlob.md)
- [SaveButton](functions/SaveButton.md)
- [ScrollBox](functions/ScrollBox.md)
- [SearchPopover](functions/SearchPopover.md)
- [SectionShell](functions/SectionShell.md)
- [serializeCalendarDate](functions/serializeCalendarDate.md)
- [serializeInstant](functions/serializeInstant.md)
- [serializeRfc3339Local](functions/serializeRfc3339Local.md)
- [serializeWallClockTime](functions/serializeWallClockTime.md)
- [SettingSwitch](functions/SettingSwitch.md)
- [SheetFooter](functions/SheetFooter.md)
- [SheetHeader](functions/SheetHeader.md)
- [shortEntityId](functions/shortEntityId.md)
- [SignaturePad](functions/SignaturePad.md)
- [stackVariants](functions/stackVariants.md)
- [startOfDay](functions/startOfDay.md)
- [startOfMonth](functions/startOfMonth.md)
- [startOfWeek](functions/startOfWeek.md)
- [startOfYear](functions/startOfYear.md)
- [StatCard](functions/StatCard.md)
- [statusToneClass](functions/statusToneClass.md)
- [StepIndicator](functions/StepIndicator.md)
- [Stepline](functions/Stepline.md)
- [subDays](functions/subDays.md)
- [TableCardFrame](functions/TableCardFrame.md)
- [TextFilter](functions/TextFilter.md)
- [TimePicker](functions/TimePicker.md)
- [TimeRangeSelector](functions/TimeRangeSelector.md)
- [to12Hour](functions/to12Hour.md)
- [to24Hour](functions/to24Hour.md)
- [ToastContainer](functions/ToastContainer.md)
- [ToggleFilter](functions/ToggleFilter.md)
- [toLocalDateString](functions/toLocalDateString.md)
- [TooltipProvider](functions/TooltipProvider.md)
- [toRad](functions/toRad.md)
- [toTestId](functions/toTestId.md)
- [TreeMoveDialog](functions/TreeMoveDialog.md)
- [TreeMultiSelectField](functions/TreeMultiSelectField.md)
- [TreeReorderDialog](functions/TreeReorderDialog.md)
- [TreeSelectField](functions/TreeSelectField.md)
- [UIProvider](functions/UIProvider.md)
- [UnifiedTextFilter](functions/UnifiedTextFilter.md)
- [useActiveMenuItem](functions/useActiveMenuItem.md)
- [useAutosave](functions/useAutosave.md)
- [useBeforeUnload](functions/useBeforeUnload.md)
- [useChartAdapter](functions/useChartAdapter.md)
- [useCommand](functions/useCommand.md)
- [useContainerWidth](functions/useContainerWidth.md)
- [useCountryOptions](functions/useCountryOptions.md)
- [useCrudDeleteDetail](functions/useCrudDeleteDetail.md)
- [useCrudDeleteList](functions/useCrudDeleteList.md)
- [useCrudDeleteWired](functions/useCrudDeleteWired.md)
- [useCrudFormSubmit](functions/useCrudFormSubmit.md)
- [useCrudList](functions/useCrudList.md)
- [useCrudListColumns](functions/useCrudListColumns.md)
- [useCrudNavigation](functions/useCrudNavigation.md)
- [useCrudPageState](functions/useCrudPageState.md)
- [useCurrencyOptions](functions/useCurrencyOptions.md)
- [useDefaultDisplayZone](functions/useDefaultDisplayZone.md)
- [useDialogMaximized](functions/useDialogMaximized.md)
- [useErrorStore](functions/useErrorStore.md)
- [useFadeTransition](functions/useFadeTransition.md)
- [useFieldVariant](functions/useFieldVariant.md)
- [useFilePolicy](functions/useFilePolicy.md)
- [useFilterBarState](functions/useFilterBarState.md)
- [useFlatUIComponents](functions/useFlatUIComponents.md)
- [useInvalidateEntity](functions/useInvalidateEntity.md)
- [useIsDirty](functions/useIsDirty.md)
- [useKeyboardNav](functions/useKeyboardNav.md)
- [useListDetailState](functions/useListDetailState.md)
- [useMap](functions/useMap.md)
- [useMapDefaults](functions/useMapDefaults.md)
- [useMapNavigator](functions/useMapNavigator.md)
- [useMapPageData](functions/useMapPageData.md)
- [useMediaQuery](functions/useMediaQuery.md)
- [useMenu](functions/useMenu.md)
- [useMenuSelection](functions/useMenuSelection.md)
- [useOrvalOptions](functions/useOrvalOptions.md)
- [usePageHeader](functions/usePageHeader.md)
- [usePageHeaderState](functions/usePageHeaderState.md)
- [usePreviousData](functions/usePreviousData.md)
- [usePulseOnUpdate](functions/usePulseOnUpdate.md)
- [useRouter](functions/useRouter.md)
- [useServerSearchOptions](functions/useServerSearchOptions.md)
- [useSidebar](functions/useSidebar.md)
- [useTableCardFrame](functions/useTableCardFrame.md)
- [useTimezoneOptions](functions/useTimezoneOptions.md)
- [useToastStore](functions/useToastStore.md)
- [useTreeExpansion](functions/useTreeExpansion.md)
- [useUIComponents](functions/useUIComponents.md)
- [useUIDefaults](functions/useUIDefaults.md)
- [useUnsavedChanges](functions/useUnsavedChanges.md)
- [useUrlSync](functions/useUrlSync.md)
- [useVirtualList](functions/useVirtualList.md)
- [validateCrudSearch](functions/validateCrudSearch.md)
- [WallClockText](functions/WallClockText.md)
- [withForced](functions/withForced.md)
- [withOverride](functions/withOverride.md)
- [withTime](functions/withTime.md)
- [wrapValue](functions/wrapValue.md)
