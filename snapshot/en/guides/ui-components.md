# How to Build CRUD Interfaces with @simplix-react/ui

**English** | [한국어](/ko/guides/ui-components.md)

> Use `@simplix-react/ui` components to build list, form, and detail views with compound component patterns, explicit field props, and customizable layouts.

## Before You Begin

- A simplix-react project with domain packages and derived hooks
- Install the UI package:

```bash
pnpm add @simplix-react/ui
```

- Peer dependencies:

| Package | Version |
| --- | --- |
| `@simplix-react/api` | workspace |
| `@simplix-react/form` | workspace |
| `@simplix-react/i18n` | workspace |
| `@simplix-react/react` | workspace |
| `@tanstack/react-query` | >= 5.0.0 |
| `react` | >= 18.0.0 |
| `react-router-dom` | >= 6.0.0 (optional, for `createReactRouterAdapter`) |

- An existing contract, hooks, and form hooks setup:

```ts
// contract.ts
import { defineApi } from "@simplix-react/contract";
import { z } from "zod";

export const projectContract = defineApi({
  domain: "project",
  basePath: "/api",
  entities: {
    user: {
      schema: z.object({
        id: z.string(),
        name: z.string(),
        email: z.string(),
        status: z.enum(["active", "inactive"]),
        createdAt: z.string(),
      }),
      operations: {
        list: { method: "GET", path: "/users" },
        get: { method: "GET", path: "/users/:id" },
        create: { method: "POST", path: "/users" },
        update: { method: "PATCH", path: "/users/:id" },
        delete: { method: "DELETE", path: "/users/:id" },
      },
    },
  },
});

// hooks.ts
import { deriveEntityHooks } from "@simplix-react/react";
import { projectContract } from "./contract.js";

export const projectHooks = deriveEntityHooks(projectContract);
```

## Solution

![useCrudList and the derived hooks feed CrudList, CrudForm and CrudDetail, all under one UIProvider](../../assets/figures/guides-ui-components-crud-pages.en.svg)

### Step 1: Set Up UIProvider

Wrap your app with `UIProvider` to enable component overrides and default configurations:

```tsx
import { UIProvider } from "@simplix-react/ui";

function App() {
  return (
    <UIProvider>
      {/* Your CRUD pages */}
    </UIProvider>
  );
}
```

To globally override base components (e.g., replace `Input` or `Select` with custom implementations), build the map with `createOverrides`, whose factory receives the default implementations:

```tsx
import { createOverrides, UIProvider } from "@simplix-react/ui";
import { MyCustomInput } from "./my-input";

const overrides = createOverrides(() => ({
  Input: MyCustomInput,
  Select: {
    Root: MySelect.Root,
    Trigger: MySelect.Trigger,
    Value: MySelect.Value,
    Content: MySelect.Content,
    Item: MySelect.Item,
  },
}));

<UIProvider overrides={overrides}>
  {/* All fields now use custom input/select */}
</UIProvider>
```

Overridable components are the keys of `UIComponents`: `Input`, `Textarea`, `Label`, `Switch`, `Checkbox`, `Badge`, `Calendar`, `Button`, `Skeleton`, `Stack`, `Flex`, `Grid`, `Heading`, `Text`, `Card`, `SectionShell`, `QueryFallback`, `CrudDelete`, `FieldWrapper`, `DetailFieldWrapper`, and the compounds `Select`, `RadioGroup`, `Dialog`, `Sheet`, `Popover`, `Tooltip`, `DropdownMenu`, `Tabs`, `Command` and `Table`. A partial compound override keeps the sub-components it leaves out. `UIProvider` also takes `defaults`, `statusTones` and `design` (see [designs.md](/en/guides/designs.md)).

### Step 2: Build a CRUD List Page

Use `useCrudList` to manage list state and `CrudList` for the compound layout:

```tsx
import { CrudList, useCrudList, FormFields } from "@simplix-react/ui";
import { projectHooks } from "./hooks.js";

function UserListPage() {
  const { data, filters, sort, pagination, selection, emptyReason } =
    useCrudList(projectHooks.user.useList, {
      stateMode: "server",
      defaultSort: { field: "name", direction: "asc" },
      defaultPageSize: 20,
      rowId: (row) => String(row.id),
    });

  return (
    <CrudList>
      <CrudList.Toolbar>
        <CrudList.Search value={filters.search} onChange={filters.setSearch} />
      </CrudList.Toolbar>

      <CrudList.BulkActions
        selectedCount={selection.selected.size}
        onClear={selection.clear}
      >
        <CrudList.BulkAction
          label="Delete Selected"
          onClick={() => handleBulkDelete(selection.selected)}
          variant="destructive"
        />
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
          onRowClick={(row) => navigate(`/users/${row.id}`)}
        >
          <CrudList.Column field="name" header="Name" sortable />
          <CrudList.Column field="email" header="Email" sortable />
          <CrudList.Column
            field="status"
            header="Status"
            display="badge"
            variants={{ active: "success", inactive: "secondary" }}
          />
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
  );
}
```

`useCrudList(useList, options?)` options: `stateMode` (`"server"` | `"client"`), `filterMode` (`"immediate"` | `"deferred"`), `maxRows`, `defaultSort`, `defaultPageSize`, `defaultFilters`, `addressedFilters`, `scopeKey`.

`useCrudList` returns:

| Property | Description |
| --- | --- |
| `data` | The current page of data |
| `isLoading` | Loading state |
| `error` | Error object if query failed |
| `isPaused` | Query is in flight but stalled (React Query `fetchStatus === "paused"`) |
| `failureCount` | Consecutive failed fetch attempts; `> 0` with `error === null` means a retry is pending |
| `isReadingAnew` | `data` still answers the question before: a search, a filter, a sort or a page was changed and the new request has not answered |
| `isCountingAnew` | `pagination.total` does too. `false` after a turned page or a changed sort, which leave the total as it is |
| `filters` | `{ search, setSearch, values, setValue, setValues, setAll, clear, apply, isPending, committedValues, commitValue, commitValues }` |
| `sort` | `{ field, direction, setSort, toggleSort }` |
| `pagination` | `{ page, pageSize, total, totalPages, setPage, setPageSize }` |
| `selection` | `{ selected, toggle, toggleAll, clear, isSelected }` |
| `emptyReason` | `"no-data"`, `"no-filter"`, `"no-search"`, `"error"`, `"unavailable"`, or `null` |

`selection.selected` holds where the selected rows stand on the page that is drawn. With `rowId` the
selection is kept by the record: a row that moved stays selected, and one that is drawn no longer is
let go, so an action never runs on a row nobody selected. Without `rowId` a selection is of positions
and is let go whenever the page, the sort, the search or a filter changes; give `rowId` to every list
that acts on its selected rows. A list that draws its own rows takes the same selection from
`useRowSelection(rows, rowId)`.

A query that is neither settled successfully nor settled with an error (paused,
or waiting to retry after a failed attempt) reports `emptyReason:
"unavailable"`. React Query pauses a fetch while the document is hidden or the
browser reports offline, and such a query exposes `isLoading: false` with
`error: null`, so rendering it as "no data" would tell the operator the list is
empty when the server never answered. `CrudList` renders "the list could not be
loaded" for that reason instead.

A list keeps its rows while a changed request is in flight, so nothing goes blank.
Say so once the wait can be noticed: `busy` of `CrudList.Table` sets the kept rows
one step back and marks them `aria-busy`, and they stay pressable. Wait some 300 ms
before setting it, so an answer that comes at once changes nothing on the way, and
announce it outside the table, since a screen reader holds back what a busy region
says. The same request sent again, one that failed and one that is turned off
report neither flag.

`CrudList.Table` draws a page's own words for the empty reasons a page can speak to.
`emptyState` (`{ icon, title, description, action }`) replaces the table for `"no-data"`, a list with
no rows yet. `filteredEmptyState` (the same shape) replaces the framework's "No matching items"
card for `"no-filter"`, filters that matched nothing, so a page can say what its own filter or chip
means. Without either, the framework's text stays; `"no-search"`, `"error"` and `"unavailable"`
always draw the framework's card. `slots.empty` replaces all of them, whatever the reason.

The filter bar of a list offers a menu of its columns. It stays open while columns are pressed, and
where something was changed its last entry brings the list's first look back. `hideable={false}` on a
`CrudList.Column` keeps the reader from switching that column off, which suits the one that names the
row.

What a reader changes lasts as long as the list is on screen, unless the list has a name and the
application gives a store:

```tsx
import { useMemo } from "react";
import { browserColumnChoices, ColumnChoiceProvider, CrudList } from "@simplix-react/ui";

function App({ accountId }: { accountId?: string }) {
  // One store for one reader; none while the account is not known yet.
  const store = useMemo(
    () => (accountId ? browserColumnChoices(`my-app.columns:${accountId}`) : undefined),
    [accountId],
  );
  return <ColumnChoiceProvider store={store}>{/* the lists */}</ColumnChoiceProvider>;
}

<CrudList listKey="user">{/* ... */}</CrudList>;
```

`browserColumnChoices(prefix)` keeps one entry per list in the browser's local storage. Keep the
prefix outside that of the token store, which clears its keys when the reader signs out. An
application that keeps them elsewhere hands in its own `ColumnChoiceStore`, with `read(listKey)`,
which answers at once, and `write(listKey, choice)`. What is kept is the reader's changes, the
columns switched off and the ones switched on that the width had dropped. A column added to the list
later is therefore drawn as its screen meant it, and one taken out is passed over. A column switched
on against the width is kept with the width the list had then: the list scrolls sideways for it, and
a much narrower list, such as the same one beside an open record, leaves it out as it would by itself.

#### Rows per page and the search box

`PageSizeProvider` keeps the page size a reader chose in the same way, with `browserPageSizes(prefix)`
as its store in this browser. It is kept by the size the lists start with and not by the list, so
fifty rows chosen on one list hold on the next one that starts with the same size, and a short list
inside a record keeps its own.

`CrudList.Search` calls `onChange` once the typing pauses for 300 ms, and at once on Enter, when the
field is left and when it is emptied. `pause` sets another length, and `pause={0}` hands every letter
over.

#### The way back to a list

A list that keeps its filters in the address opens with them when the reader goes back to it.
`ListPlaceProvider` adds what the address does not hold: the search, the order and the page. The store
for TanStack Router is `createTanstackListPlaces(router.history)`:

```tsx
const places = useMemo(() => createTanstackListPlaces(router.history), [accountId]);
useEffect(() => places.follow(), [places]);
<ListPlaceProvider store={places}>{screens}</ListPlaceProvider>
```

The place belongs to an entry of the history. Going back or forward to the entry opens the list as it
was left, and a list opened from the menu or by a link starts anew. The store holds the places in memory
alone, since a search holds names and phone numbers: a page loaded again has none, and one store per
signed-in reader leaves none to the next. A tree takes part once `CrudTree` is given a `placeKey`, and
keeps the nodes the reader expanded beside the search; leave the key out for a tree inside a record.
Another router hands in its own `ListPlaceStore`, whose `open(list)` answers the place that list was
left at and the function that keeps the one it stands at.

### Step 3: Build a Create/Edit Form

Use `CrudForm` with `FormFields` for explicit value/onChange field components:

```tsx
import { useRef, useState } from "react";
import { Button, CrudForm, FormFields, SaveButton, useCrudFormSubmit, useIsDirty } from "@simplix-react/ui";
import { projectHooks } from "./hooks.js";

function UserFormPage({ userId }: { userId?: string }) {
  const { data: user, isLoading } = projectHooks.user.useGet(userId ?? "");

  const [values, setValues] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    status: user?.status ?? "active",
  });
  const initialValues = useRef(values).current;
  const isDirty = useIsDirty(values, initialValues);

  const { isEdit, handleSubmit, isPending, fieldErrors } = useCrudFormSubmit({
    entityId: userId,
    create: projectHooks.user.useCreate(),
    update: projectHooks.user.useUpdate(),
    onSuccess: () => navigate("/users"),
  });

  if (userId && isLoading) return <p>Loading...</p>;

  return (
    <CrudForm
      onSubmit={() => handleSubmit(values)}
      isSubmitting={isPending}
      warnOnUnsavedChanges
    >
      <CrudForm.Section title="Basic Info" layout="two-column">
        <FormFields.TextField
          label="Name"
          value={values.name}
          onChange={(v) => setValues((p) => ({ ...p, name: v }))}
          error={fieldErrors["name"]}
        />
        <FormFields.TextField
          label="Email"
          value={values.email}
          onChange={(v) => setValues((p) => ({ ...p, email: v }))}
          type="email"
          error={fieldErrors["email"]}
        />
      </CrudForm.Section>

      <CrudForm.Section title="Settings" layout="single-column">
        <FormFields.SelectField
          label="Status"
          value={values.status}
          onChange={(v) => setValues((p) => ({ ...p, status: v }))}
          options={[
            { label: "Active", value: "active" },
            { label: "Inactive", value: "inactive" },
          ]}
        />
      </CrudForm.Section>

      <CrudForm.Actions>
        <Button type="button" variant="outline" onClick={() => navigate("/users")} disabled={isPending}>
          Cancel
        </Button>
        <SaveButton type="submit" isDirty={isEdit ? isDirty : undefined} isSaving={isPending} fieldErrors={fieldErrors}>
          {isEdit ? "Save Changes" : "Create User"}
        </SaveButton>
      </CrudForm.Actions>
    </CrudForm>
  );
}
```

`CrudForm.Section` layout options: `"single-column"`, `"two-column"`, `"three-column"`.

### Save Button

Use `SaveButton` for all save/create/update actions. It handles isDirty, loading, and validation states:

```tsx
import { SaveButton, useIsDirty } from "@simplix-react/ui";

// Edit mode: disabled until changes, shows server error count badge
const isDirty = useIsDirty(values, initialValues);
<SaveButton type="submit" isDirty={isDirty} isSaving={isPending} fieldErrors={fieldErrors}>
  Save Changes
</SaveButton>

// Create mode: isDirty omitted (always enabled)
<SaveButton type="submit" isSaving={isPending} fieldErrors={fieldErrors}>
  Create
</SaveButton>

// Editor with client-side validation (validationCount disables button)
<SaveButton isDirty={isDirty} isSaving={isSaving} validationCount={errors.length} onClick={handleSave}>
  Save
</SaveButton>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `isDirty` | `boolean` | `true` | Disabled when `false`. Omit for create mode. |
| `isSaving` | `boolean` | `false` | Shows spinner and disables button. |
| `fieldErrors` | `Record<string, string>` | none | Server validation errors. Shows count badge (informational). |
| `validationCount` | `number` | none | Client validation errors. Takes priority over fieldErrors. Disables button. |
| `savingText` | `string` | the translated `common.saving` | Text shown during save. |
| `disabled` | `boolean` | `false` | Disables the button. |

### Button Loading Prop

All buttons support a `loading` prop for async operations:

```tsx
import { Button } from "@simplix-react/ui";

<Button loading={mutation.isPending} loadingText="Executing...">
  Execute
</Button>
```

When `loading=true`: shows spinner, replaces text with `loadingText` (or keeps original), auto-disables, sets `aria-busy`.

### Why a Button Cannot Be Pressed

Pass `disabledReason` beside `disabled` when the reader can do something about it:

```tsx
<Button disabled={!approved} disabledReason="Only an approved visit can be checked in">
  Check in
</Button>
```

A button with a reason is `aria-disabled` rather than natively disabled: it stays in the tab order, shows the reason in a tooltip on hover, focus and press, and a press does nothing (no form is submitted and the row it stands on does not open). Without a reason, `disabled` is the native attribute as before. In CSS and in tests, select both with `:is(:disabled, [aria-disabled="true"])`.

Available form field components:

| Component | Value Type | Key Props |
| --- | --- | --- |
| `FormFields.TextField` | `string` | `type`, `placeholder`, `maxLength` |
| `FormFields.TextareaField` | `string` | `rows`, `maxLength`, `resize` |
| `FormFields.NumberField` | `number \| null` | `min`, `max`, `step`, `outOfRange` |
| `FormFields.SelectField` | `T` (a string type) | `options`, `placeholder` |
| `FormFields.SwitchField` | `boolean` | `switchProps` |
| `FormFields.CheckboxField` | `boolean` | `checkboxProps` |
| `FormFields.RadioGroupField` | `T` (a string type) | `options` (`label`, `value`, `description`, `disabled`), `direction` |
| `FormFields.DateField` | `Date \| string \| number \| null` in, `Date \| null` out | `minDate`, `maxDate`, `dayState`, `locale`, `placeholder` |
| `FormFields.ComboboxField` | `T \| null` | `options`, `onSearch`, `loading`, `picked` |
| `FormFields.PasswordField` | `string` | `placeholder`, `maxLength` |
| `FormFields.ColorField` | `string` (hex) | `presetColors`, `showCustomPicker`, `clearable` |
| `FormFields.SliderField` | `number` | `min`, `max`, `step`, `showValue` |
| `FormFields.MultiSelectField` | `T[]` | `options`, `maxCount` |
| `FormFields.Field` | `ReactNode` | Generic wrapper for custom content |

All fields share common props: `label`, `error`, `description`, `required`, `disabled`, `className`.

`dayState` of a date field answers, for one day, why it cannot be picked (`{ disabled: true, reason }`) or what it is marked for (`{ reason }`). A closed day is drawn dim and takes no press, a marked one carries a dot, and the reasons stand under the month. `Calendar`, `DatePicker`, `DateRangePicker`, `DateTimeField` and `DateRangeField` take the same property. The server still judges the date it is sent.

`DateField` takes a day by its press: the day reaches `onChange` and the calendar closes. The day already chosen closes it and calls nothing. The calendar opens with the focus on the chosen day, or on today. The arrow keys move between the days, Home and End go to the ends of the week's row, PageUp and PageDown to the month before and after, and Enter or Space chooses. One day of a calendar stands in the Tab order, so Tab leaves the days in one press. With `minDate` or `maxDate` the way to another month stops at the last month that holds a day to press. An overlay of your own that opens for a `Calendar` starts there with `onOpenAutoFocus={focusCalendarDay}`. `DateTimeField` and `DateRangeField` hand over what was picked when 「Select」 is pressed.

`NumberField` never changes a typed value. A value outside `min` and `max` stays in the box and reaches `onChange` as typed, and the field states the limit as its error (「Enter a value from 1 to 500」) until the value is inside the bounds again; an `error` the form gives is shown in its place. The spinner buttons still stop at the bounds. `outOfRange="clamp"` brings a typed value back inside the bounds without a word, which suits a box that has nowhere to say what is wrong; the bare `NumberInput` clamps unless it is given `outOfRange="keep"`.

`ComboboxField` holds one value and closes its list when it is picked. A field that collects several values passes `picked`, the values it has so far: the list then stays open after a pick with what was typed kept, marks the picked rows, and reports a picked row again through `onChange` when it is pressed again, so the caller adds a value at the first press and takes it back at the second. Escape, a press outside and the field's own toggle close the list. Such a field keeps `value` at `null` and draws what was picked itself, as chips under the field or as rows of a table.

An option may carry a `description`, a sentence drawn under its label in the open list for choices a name alone does not tell apart. The chosen value keeps the label alone. `createEntitySearch` fills it from `getDescription`, and draws no line for a record that answers an empty text.

The open list of a searched field lies outside the field, so it carries the field's `label` itself: the panel and the list are named by it, and the search box by 「Search {{label}}」 (`field.searchIn`). A field given no `label` has to go by 「Options」 and 「Search...」, so give one and hide it with `layout="hidden"` where the screen already names the field. Once the reader stops typing, a screen reader is told how many rows are left (`field.listedCount`) or the sentence the list draws for none (`emptyMessage`). Nothing is told while `loading` is set, so a caller that asks a server with `serverSearch` sets it for as long as the rows do not answer the typed text. Enter picks no row meanwhile: it waits for the answer and picks where that is one row, so a hook with a pause before it asks sets `loading` from the first key on, as `createEntitySearch` does. A list built from `Command` tells the same through `CommandList`, and marks such rows with `aria-busy`.

`FormFields` also has `CountryField`, `CurrencyField`, `DateRangeField`, `DateTimeField`, `FileField`, `GroupedToggleField`, `IconField`, `ImageField`, `LocationPickerField`, `PhoneField`, `PlateEditorField`, `StaticField`, `TimeField`, `TimezoneField` and `TreeMultiSelectField`.

A file's row in `FileField` and `ImageField` is read, not edited, so it follows the screen. Its description is shown in the reader's language (the locale of the screen); when that language holds none, in the language the form edits in (`selectedLanguage`), so a text just typed in that language alone is seen on the row; and otherwise in the first of `languages` that holds one. While a file is uploaded, the row states the share and what was sent of the file's size beside its bar (「Uploading · 42% · 3.4 / 8 MB」) once the transport reports progress. A transport that reports nothing until the upload is complete leaves 「Uploading」 and a bar that moves without a value.

The fields that hold one value per language (`I18nTextField`, `I18nTextareaField`, `PlateEditorI18nField`) draw their language selector where the installation puts it: `UIProvider` `defaults.languageSelectorPlacement`, or the field's own `languageSelectorPlacement`. Under `"label"` (the default) the selector stands in the label row. Under `"inset"` it stands inside the control, at its inline end: a field of one line draws a select there, and a field of many lines, the editor included, draws the column of languages, so one form shows the same selector for the same kind of field. The selector stays open on a disabled field: it changes which language is shown and no value, so a reader who may only read a form reads every language of it. The editor's toolbar names a shortcut as the reader's keyboard labels it, through `keyHint` (`keyHint("mod+b")` is 「Ctrl+B」 on Windows and Linux and 「Cmd+B」 on a Mac).

### Step 4: Build a Detail View

Use `CrudDetail` with `DetailFields` for read-only display:

```tsx
import {
  CrudDetail,
  DetailFields,
  CrudDelete,
  useCrudDeleteDetail,
  QueryFallback,
} from "@simplix-react/ui";
import { projectHooks } from "./hooks.js";

function UserDetailPage({ userId }: { userId: string }) {
  const { data: user, isLoading, isError, refetch } = projectHooks.user.useGet(userId);
  const deleteMutation = projectHooks.user.useDelete();
  const del = useCrudDeleteDetail();

  if (isLoading || !user) {
    return (
      <QueryFallback
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        notFoundMessage="User not found."
      />
    );
  }

  return (
    <>
      <CrudDetail fieldVariant={{ layout: "left" }}>
        <CrudDetail.Section title="User Info">
          <DetailFields.DetailTextField label="Name" value={user.name} copyable />
          <DetailFields.DetailTextField label="Email" value={user.email} copyable />
          <DetailFields.DetailBadgeField
            label="Status"
            value={user.status}
            variants={{ active: "success", inactive: "secondary" }}
          />
          <DetailFields.DetailDateField
            label="Created"
            value={user.createdAt}
            format="relative"
          />
        </CrudDetail.Section>

        <CrudDetail.DefaultActions
          onEdit={() => navigate(`/users/${userId}/edit`)}
          onDelete={del.requestDelete}
          isPending={deleteMutation.isPending}
        />
      </CrudDetail>

      <CrudDelete
        open={del.open}
        onOpenChange={del.onOpenChange}
        onConfirm={() => deleteMutation.mutate(userId)}
        entityName={user.name}
        loading={deleteMutation.isPending}
      />
    </>
  );
}
```

`QueryFallback` tells three states apart: the read is running (a spinner), the read answered with no record (`notFoundMessage`, or the dialog `onNotFound` opens), and the read failed (`isError`). A failed read says that the data could not be loaded and, where `onRetry` is given, offers "Try again"; it is never told as a record that does not exist. A page that opens the record a create answered with reads its id with `createdRecordId(created, "userId")`, which answers `undefined` when the create named no record, so the page falls back to its list. The screens `simplix-react scaffold` generates do both.

Available detail field components:

| Component | Value Type | Key Props |
| --- | --- | --- |
| `DetailFields.DetailTextField` | `string \| null` | `fallback`, `copyable` |
| `DetailFields.DetailNumberField` | `number \| null` | `format` (decimal/currency/percent), `locale`, `currency` |
| `DetailFields.DetailDateField` | `Date \| string \| number \| null` | `format` (date/datetime/time/relative), `fallback` |
| `DetailFields.DetailBadgeField` | `string` | `variants` (value-to-variant mapping) |
| `DetailFields.DetailLinkField` | `string` | `href`, `external` |
| `DetailFields.DetailBooleanField` | `boolean \| null` | `mode` (text/icon), `labels` |
| `DetailFields.DetailImageField` | `string \| null` (URL) | `alt`, `width`, `height` |
| `DetailFields.DetailListField` | `string[] \| null` | `mode` (badges/comma/bullet) |
| `DetailFields.DetailField` | `ReactNode` | Generic wrapper for custom content |

`DetailFields` also has `DetailBlockField`, `DetailCountryField`, `DetailCurrencyField`, `DetailLocationField`, `DetailNoteField`, `DetailPhoneField`, `DetailStatusField`, `DetailTextareaField` and `DetailTimezoneField`.

### Step 5: Use Layout Primitives

Layout primitives provide semantic, CVA-based layout components:

```tsx
import { Stack, Grid, Section, Card, Container, Heading, Text } from "@simplix-react/ui";

function UserProfilePage() {
  return (
    <Container size="lg">
      <Stack gap="lg">
        <Heading level={1}>User Profile</Heading>

        <Section title="Basic Info" description="Contact and account details">
          <Grid columns={2} gap="md">
            <FormFields.TextField label="First Name" value={first} onChange={setFirst} />
            <FormFields.TextField label="Last Name" value={last} onChange={setLast} />
          </Grid>
        </Section>

        <Card padding="md">
          <Text size="sm" tone="muted">
            Last updated 3 hours ago
          </Text>
        </Card>
      </Stack>
    </Container>
  );
}
```

| Component | Key Props | Description |
| --- | --- | --- |
| `Stack` | `direction`, `gap` (none/xs/sm/md/lg/xl), `align`, `justify`, `wrap` | Vertical/horizontal flex layout |
| `Flex` | Same as Stack | Horizontal flex (alias for `Stack direction="row"`) |
| `Grid` | `columns` (1-6), `gap`, `responsive` (default `true`) | CSS Grid layout |
| `Container` | `size` (sm/md/lg/xl/2xl/full, default lg) | Centered max-width wrapper |
| `Section` | `title`, `description` | Content section with title/description |
| `Card` | `padding` (none/sm/md/lg), `interactive`, `fill`, `as` | Card container with border and shadow |
| `Heading` | `level` (1-6), `tone`, `font` | Semantic heading (h1-h6) |
| `Text` | `size` (lg/base/sm/caption), `tone`, `font`, `weight`, `align`, `as` | Body text with typography scale |

## Variations

### Field Variant Context

Control field label position and size across a section or page:

```tsx
import { FieldVariantContext } from "@simplix-react/ui";

<FieldVariantContext.Provider value={{ layout: "left", size: "sm" }}>
  <FormFields.TextField label="Name" value={name} onChange={setName} />
  <FormFields.TextField label="Email" value={email} onChange={setEmail} />
</FieldVariantContext.Provider>
```

Options: `layout` (`"top"` | `"left"` | `"inline"` | `"trailing"` | `"hidden"`), `size` (`"sm"` | `"md"` | `"lg"`). `CrudForm` and `CrudDetail` take the same object as `fieldVariant`.

### Card-Based List Layout

Use `CardList` for mobile-friendly card layouts (`columns` is 1, 2 or 3):

```tsx
import { CardList } from "@simplix-react/ui";

<CardList
  data={users}
  columns={2}
  renderCard={(user, index) => (
    <div key={index} className="rounded-lg border p-4">
      <h3>{user.name}</h3>
      <p>{user.email}</p>
    </div>
  )}
/>
```

### Multi-Step Form Wizard

```tsx
import { Wizard, FormFields } from "@simplix-react/ui";

<Wizard onComplete={handleSubmit}>
  <Wizard.Step title="Basic Info" validate={validateStep1}>
    <FormFields.TextField label="Name" value={name} onChange={setName} />
    <FormFields.TextField label="Email" value={email} onChange={setEmail} />
  </Wizard.Step>
  <Wizard.Step title="Details">
    <FormFields.TextareaField label="Bio" value={bio} onChange={setBio} />
  </Wizard.Step>
  <Wizard.Step title="Review">
    <p>Confirm your details before submitting.</p>
  </Wizard.Step>
</Wizard>
```

### Delete Confirmation in List Views

Use `useCrudDeleteList` for managing delete state in list pages:

```tsx
import { CrudDelete, useCrudDeleteList } from "@simplix-react/ui";

function UserList() {
  const del = useCrudDeleteList();
  const deleteMutation = projectHooks.user.useDelete();

  // In row actions: del.requestDelete({ id: row.id, name: row.name })

  return (
    <>
      {/* List content... */}
      <CrudDelete
        open={del.open}
        onOpenChange={(o) => { if (!o) del.cancel(); }}
        onConfirm={() => deleteMutation.mutate(del.target!.id)}
        entityName={del.target?.name}
        loading={deleteMutation.isPending}
      />
    </>
  );
}
```

### ListDetail Pattern

Two-panel layout with list and detail side by side. `variant` is `"panel"`, `"dialog"` or `"drawer"`; a panel takes `detailWidth` or `listWidth` in px, not both:

```tsx
import { ListDetail } from "@simplix-react/ui";

// Panel variant (side-by-side with draggable divider)
<ListDetail variant="panel" listWidth={480}>
  <ListDetail.List>
    {/* List content */}
  </ListDetail.List>
  <ListDetail.Detail>
    {/* Detail content */}
  </ListDetail.Detail>
</ListDetail>

// Dialog variant (full-width list, detail in modal)
<ListDetail variant="dialog" onClose={() => setSelected(null)}>
  <ListDetail.List>
    {/* List takes full width */}
  </ListDetail.List>
  <ListDetail.Detail>
    {/* Opens in a modal dialog */}
  </ListDetail.Detail>
</ListDetail>
```

### Calendar Selection Modes

`Calendar` takes its selection mode from the `mode` prop:

| Mode | Output | Use Case |
| --- | --- | --- |
| `"single"` | `onSelect(date)` | Pick a single day |
| `"range"` | `onSelectRange({ from, to })` | Free-form date range |
| `"week"` | `onSelectRange({ from, to })` | Click any day to select its entire week (Mon-Sun) |
| `"month"` | `onSelectRange({ from, to })` | Pick a month from a 2-column year grid |

**Single mode**: default, select one date:

```tsx
import { Calendar } from "@simplix-react/ui";

<Calendar
  mode="single"
  selected={date}
  onSelect={setDate}
  maxDate={new Date()}
  className="rounded-md border"
/>
```

**Week mode**: click a day to select the full week. The entire row highlights on hover:

```tsx
import { Calendar } from "@simplix-react/ui";
import type { DateRange } from "@simplix-react/ui";

const [range, setRange] = useState<DateRange>({ from: undefined, to: undefined });

<Calendar
  mode="week"
  selectedRange={range}
  onSelectRange={setRange}
  className="rounded-md border"
/>
```

**Month mode**: displays a year view with 2-column month grid. Navigation switches to year-level:

```tsx
<Calendar
  mode="month"
  selectedRange={range}
  onSelectRange={setRange}
  className="rounded-md border"
/>
```

**Controlled view month**: use `month` / `onMonthChange` to control which month is displayed (useful when switching between week and month modes):

```tsx
const [viewMonth, setViewMonth] = useState(new Date());

<Calendar
  mode="week"
  selectedRange={range}
  onSelectRange={setRange}
  month={viewMonth}
  onMonthChange={setViewMonth}
/>
```

**Date math utilities**: helper functions exported from `@simplix-react/ui` for week/month range calculations:

```tsx
import {
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  startOfDay, endOfDay,
  addDays, subDays,
  isSameDay, isSameWeek, isSameMonth,
} from "@simplix-react/ui";
```

### Custom Field Components

Use `FieldWrapper` to build custom fields that integrate with the field variant system:

```tsx
import { FieldWrapper } from "@simplix-react/ui";

function CustomRatingField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  error?: string;
}) {
  return (
    <FieldWrapper label={label} error={error}>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            className={star <= value ? "text-yellow-500" : "text-gray-300"}
          >
            ★
          </button>
        ))}
      </div>
    </FieldWrapper>
  );
}
```

### Open a List on a Set of Filters from a Link

A summary figure ("4 failed jobs") should open the list it counts, and a reload or a shared link
should keep the reader's filters. Hold the filters in the page's address:

```tsx
// Route: read the address and pass `replace` on, so filtering does not fill the history.
export const Route = createFileRoute("/jobs")({ validateSearch: validateCrudSearch });

function JobsRoute() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  return (
    <JobsPage
      search={search}
      onNavigate={(next, options) => navigate({ to: "/jobs", search: next, replace: options?.replace })}
    />
  );
}

// Page: the address's filters go into the list, the reader's changes come back out.
function JobsPage({ search, onNavigate }: { search: CrudSearch; onNavigate: (s: CrudSearch, o?: CrudNavigateOptions) => void }) {
  const nav = useCrudNavigation(search, onNavigate);
  const list = useCrudList(useListJobs, {
    filterMode: "immediate",
    addressedFilters: { value: nav.filters, onChange: nav.setFilters, controls: filterDefs },
  });
  // ...
}

// Tile: the count and the link are built from one filters object.
const failed = { "status.in": ["FAILED"] };
const count = useListCount(useListJobs, filtersToRequestParams(failed)); // useListCount: the app's own count read
<Link to="/jobs" search={{ filters: failed }}>{count} failed</Link>
```

Create the router with `...flatSearch` so the filters read as `?filters[status.in]=FAILED` in the
address bar. Narrow `search.filters` to the keys the list declares before passing it, and leave out a
filter over a field a tab forces. Where a tile means a tab's own set ("Suspended" on a list whose
tabs are statuses), link to `?tab=` instead of a filter. See `packages/ui/README.md`, "CRUD search
params", for the full contract.

### A List Page Without a Form

A page that draws no new form or no edit form tells the navigation, so an address that names one
never opens an empty pane:

```tsx
const nav = useCrudNavigation(search, onNavigate, { forms: { new: false, edit: false } });
```

`?mode=new` then opens the list and `?id=7&mode=edit` the record's detail, from the first render, and
the address is rewritten to match with `replace`, so Back does not return to it. A key left out of
`forms` reads as `true`. Pages laid down by `simplix-react scaffold` state it for an entity that has
no create or no update operation.

### Router Adapter

The package is router-agnostic. Inject a router via `CrudProvider`:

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

### Error Boundary

Wrap CRUD views with `CrudErrorBoundary` to catch render errors:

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
  <UserListPage />
</CrudErrorBoundary>
```

## Related

- [Form Hooks Guide](/en/guides/form-hooks.md): Derive TanStack Form hooks from contracts
- [Defining Entities](/en/guides/defining-entities.md): Setting up entity schemas in contracts
- [@simplix-react/ui API Reference](https://github.com/simplix-framework/simplix-react/blob/main/docs/api/@simplix-react/ui/README.md): Full API documentation

---

<p class="page-source"><a href="https://github.com/simplix-framework/simplix-react/blob/main/docs/en/guides/ui-components.md" target="_blank" rel="noopener noreferrer">Edit on GitHub</a></p>
