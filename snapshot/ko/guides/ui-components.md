# @simplix-react/ui로 CRUD 화면 만들기

[English](/en/guides/ui-components.md) | **한국어**

> `@simplix-react/ui` 컴포넌트로 목록, 폼, 상세 화면을 만듭니다. 복합 컴포넌트 패턴, 명시적인 필드 props, 바꿀 수 있는 레이아웃을 사용합니다.

## 시작하기 전에

- 도메인 패키지와 파생된 훅이 있는 simplix-react 프로젝트
- UI 패키지 설치:

```bash
pnpm add @simplix-react/ui
```

- 피어 의존성:

| 패키지 | 버전 |
| --- | --- |
| `@simplix-react/api` | workspace |
| `@simplix-react/form` | workspace |
| `@simplix-react/i18n` | workspace |
| `@simplix-react/react` | workspace |
| `@tanstack/react-query` | >= 5.0.0 |
| `react` | >= 18.0.0 |
| `react-router-dom` | >= 6.0.0(선택, `createReactRouterAdapter`에 필요) |

- 계약(contract), 훅, 폼 훅이 준비되어 있어야 합니다.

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

## 방법

![useCrudList와 파생된 훅이 CrudList, CrudForm, CrudDetail에 데이터를 전달하고, 모두 UIProvider 하나 아래에 있습니다](../../assets/figures/guides-ui-components-crud-pages.ko.svg)

### 1단계: UIProvider 설정

컴포넌트 재정의(override)와 기본 설정을 쓰려면 앱을 `UIProvider`로 감싸세요.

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

기본 컴포넌트를 앱 전체에서 재정의하려면(예: `Input`이나 `Select`를 직접 만든 구현으로 교체) `createOverrides`로 재정의 맵을 만드세요. 팩토리는 기본 구현을 인수로 받습니다.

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

재정의할 수 있는 컴포넌트는 `UIComponents`의 키입니다: `Input`, `Textarea`, `Label`, `Switch`, `Checkbox`, `Badge`, `Calendar`, `Button`, `Skeleton`, `Stack`, `Flex`, `Grid`, `Heading`, `Text`, `Card`, `SectionShell`, `QueryFallback`, `CrudDelete`, `FieldWrapper`, `DetailFieldWrapper`, 그리고 복합 컴포넌트 `Select`, `RadioGroup`, `Dialog`, `Sheet`, `Popover`, `Tooltip`, `DropdownMenu`, `Tabs`, `Command`, `Table`. 복합 컴포넌트의 일부만 재정의하면 나머지 하위 컴포넌트는 그대로 유지됩니다. `UIProvider`는 `defaults`, `statusTones`, `design`도 받습니다([designs.md](/ko/guides/designs.md) 참고).

### 2단계: CRUD 목록 화면 만들기

목록 상태는 `useCrudList`로 관리하고, 레이아웃은 복합 컴포넌트 `CrudList`로 구성하세요.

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

`useCrudList(useList, options?)`의 옵션: `stateMode`(`"server"` | `"client"`), `filterMode`(`"immediate"` | `"deferred"`), `maxRows`, `defaultSort`, `defaultPageSize`, `defaultFilters`, `addressedFilters`, `scopeKey`

`useCrudList`의 반환값:

| 속성 | 설명 |
| --- | --- |
| `data` | 현재 페이지의 데이터 |
| `isLoading` | 불러오는 중인지 여부 |
| `error` | 쿼리가 실패했을 때의 오류 객체 |
| `isPaused` | 요청이 진행 중이지만 멈춘 상태(React Query `fetchStatus === "paused"`) |
| `failureCount` | 연속으로 실패한 요청 횟수. `error === null`이면서 `> 0`이면 재시도를 기다리는 중입니다 |
| `isReadingAnew` | `data`가 아직 이전 조건의 응답인지 여부. 검색어, 필터, 정렬, 페이지를 바꾼 뒤 새 요청의 응답이 올 때까지 `true`입니다 |
| `isCountingAnew` | `pagination.total`도 이전 조건의 값인지 여부. 페이지나 정렬만 바꾸면 총 건수는 그대로이므로 `false`입니다 |
| `filters` | `{ search, setSearch, values, setValue, setValues, setAll, clear, apply, isPending, committedValues, commitValue, commitValues }` |
| `sort` | `{ field, direction, setSort, toggleSort }` |
| `pagination` | `{ page, pageSize, total, totalPages, setPage, setPageSize }` |
| `selection` | `{ selected, toggle, toggleAll, clear, isSelected }` |
| `emptyReason` | `"no-data"`, `"no-filter"`, `"no-search"`, `"error"`, `"unavailable"` 또는 `null` |

`selection.selected`는 화면에 그린 페이지에서 선택한 행의 위치입니다. `rowId`를 주면 선택을 행의 위치가 아니라 레코드로 기억합니다. 위치가 바뀐 행은 선택된 채로 남고 화면에서 사라진 행은 선택이 풀리므로, 선택하지 않은 행에 작업이 실행되지 않습니다. `rowId`가 없으면 위치만 기억하므로 페이지, 정렬, 검색어, 필터가 바뀔 때 선택을 모두 풉니다. 선택한 행에 작업을 실행하는 목록에는 `rowId`를 반드시 지정하세요. 행을 직접 그리는 목록은 `useRowSelection(rows, rowId)`로 같은 선택을 사용합니다.

성공으로도 오류로도 끝나지 않은 쿼리(멈춘 쿼리, 실패한 뒤 재시도를 기다리는 쿼리)는 `emptyReason: "unavailable"`을 보고합니다. React Query는 문서가 숨겨져 있거나 브라우저가 오프라인일 때 요청을 멈추고, 이때 쿼리는 `isLoading: false`, `error: null`입니다. 이 상태를 "데이터 없음"으로 표시하면 서버가 응답하지 않았는데도 운영자에게 목록이 비었다고 알리게 됩니다. 그래서 `CrudList`는 이 경우에 "목록을 불러오지 못했다"는 내용을 표시합니다.

조건을 바꾼 요청의 응답을 기다리는 동안에는 목록이 비지 않도록 이전 행을 그대로 표시합니다. 기다림이 느껴질 만큼 길어지면 다시 불러오는 중이라고 알려 주세요. `CrudList.Table`에 `busy`를 지정하면 남아 있는 행을 한 단계 흐리게 그리고 `aria-busy`를 붙이며, 행은 계속 누를 수 있습니다. 응답이 곧바로 오는 경우에는 화면이 바뀌지 않도록 300ms쯤 지난 뒤에 지정하세요. 스크린 리더는 `aria-busy`가 붙은 영역 안의 알림을 미루므로 안내 문장은 표 밖에 두세요. 같은 요청을 다시 보낸 경우, 요청이 실패한 경우, 요청을 꺼 둔 경우에는 두 값이 모두 `false`입니다.

`CrudList.Table`은 화면이 직접 설명할 수 있는 빈 상태에는 화면의 문구를 표시합니다. `emptyState`(`{ icon, title, description, action }`)는 아직 행이 없는 `"no-data"`일 때 표 대신 표시됩니다. 같은 형태의 `filteredEmptyState`는 필터와 일치하는 항목이 없는 `"no-filter"`일 때 프레임워크의 "No matching items" 카드 대신 표시되므로, 화면이 자체 필터나 칩의 뜻을 설명할 수 있습니다. 둘 다 없으면 프레임워크의 문구를 표시합니다. `"no-search"`, `"error"`, `"unavailable"`에는 항상 프레임워크의 카드를 표시합니다. `slots.empty`는 이유와 관계없이 이 모두를 대체합니다.

목록의 필터 바에는 열을 켜고 끄는 메뉴가 있습니다. 이 메뉴는 열을 누르는 동안 닫히지 않으며, 바꾼 열이 있으면 처음 모습으로 되돌리는 항목이 맨 끝에 나타납니다. `CrudList.Column`에 `hideable={false}`를 지정하면 사용자가 그 열을 끌 수 없습니다. 행의 이름을 보여 주는 열에 사용하세요.

사용자가 바꾼 내용은 목록이 화면에 있는 동안만 유지됩니다. 다음에 열 때도 유지하려면 목록에 이름을 지정하고 애플리케이션에서 저장소를 제공하세요.

```tsx
import { useMemo } from "react";
import { browserColumnChoices, ColumnChoiceProvider, CrudList } from "@simplix-react/ui";

function App({ accountId }: { accountId?: string }) {
  // 사용자마다 저장소 하나. 계정을 아직 모르면 제공하지 않습니다.
  const store = useMemo(
    () => (accountId ? browserColumnChoices(`my-app.columns:${accountId}`) : undefined),
    [accountId],
  );
  return <ColumnChoiceProvider store={store}>{/* 목록 */}</ColumnChoiceProvider>;
}

<CrudList listKey="user">{/* ... */}</CrudList>;
```

`browserColumnChoices(prefix)`는 브라우저의 로컬 스토리지에 목록마다 항목 하나를 저장합니다. 토큰 저장소는 로그아웃할 때 자신의 접두사로 시작하는 키를 모두 지우므로, `prefix`는 그 접두사와 겹치지 않게 지정하세요. 다른 곳에 저장하는 애플리케이션은 바로 값을 돌려주는 `read(listKey)`와 `write(listKey, choice)`로 `ColumnChoiceStore`를 직접 구현하세요. 저장하는 것은 사용자가 바꾼 내용, 곧 끈 열과 폭이 모자라 빠졌는데 사용자가 켠 열입니다. 그래서 나중에 목록에 추가된 열은 화면이 정한 대로 나타나고, 목록에서 빠진 열은 무시됩니다. 폭이 모자라 빠진 열을 켜면 그때의 목록 폭도 함께 저장합니다. 그 폭에서는 목록이 옆으로 스크롤되더라도 열을 표시하고, 열린 레코드 옆처럼 훨씬 좁아진 목록에서는 원래대로 뺍니다.

#### 페이지당 건수와 검색 입력란

`PageSizeProvider`는 사용자가 고른 페이지당 건수를 같은 방법으로 보관합니다. 이 브라우저에 보관하려면 `browserPageSizes(prefix)`를 저장소로 넘기세요. 건수는 목록마다가 아니라 목록이 시작하는 건수마다 보관합니다. 한 목록에서 50건을 고르면 같은 건수로 시작하는 다른 목록도 50건으로 열립니다. 기록 안의 짧은 목록은 시작하는 건수가 다르므로 영향을 받지 않습니다.

`CrudList.Search`는 입력이 300ms 동안 멈추면 `onChange`를 호출합니다. Enter를 누르거나, 입력란에서 벗어나거나, 입력란을 비우면 바로 호출합니다. 기다리는 시간은 `pause`로 바꿉니다. `pause={0}`이면 글자마다 호출합니다.

#### 목록으로 돌아올 때

필터를 주소에 두는 목록은 사용자가 뒤로 돌아오면 그 필터로 열립니다. `ListPlaceProvider`를 더하면 주소에 없는 검색어, 정렬, 페이지도 그대로 열립니다. TanStack Router의 저장소는 `createTanstackListPlaces(router.history)`입니다.

```tsx
const places = useMemo(() => createTanstackListPlaces(router.history), [accountId]);
useEffect(() => places.follow(), [places]);
<ListPlaceProvider store={places}>{screens}</ListPlaceProvider>
```

값은 방문 기록의 항목마다 보관합니다. 뒤로 또는 앞으로 이동해 그 항목으로 돌아오면 떠날 때의 목록이 열리고, 메뉴나 링크로 연 목록은 처음 상태로 열립니다. 검색어에는 이름과 전화번호가 들어가므로 값은 메모리에만 둡니다. 페이지를 새로 고치면 지워집니다. 로그인한 사용자마다 저장소를 새로 만들어 다음 사용자에게 남지 않게 하세요. 트리는 `CrudTree`에 `placeKey`를 지정하면 검색어와 펼친 노드를 같은 방법으로 보관합니다. 기록 안의 트리에는 지정하지 마세요. 다른 라우터를 쓰는 애플리케이션은 `ListPlaceStore`를 직접 구현하세요. `open(list)`은 그 목록을 떠날 때의 값과, 지금 값을 보관하는 함수를 돌려줍니다.

### 3단계: 생성 · 수정 폼 만들기

`CrudForm`과 값 · onChange를 명시적으로 받는 `FormFields` 필드 컴포넌트를 사용하세요.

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

`CrudForm.Section`의 layout 옵션: `"single-column"`, `"two-column"`, `"three-column"`

### 저장 버튼

저장, 생성, 수정 동작에는 모두 `SaveButton`을 사용하세요. isDirty, 저장 중, 검증 상태를 처리합니다.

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

| Prop | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `isDirty` | `boolean` | `true` | `false`이면 비활성화됩니다. 생성 모드에서는 생략하세요. |
| `isSaving` | `boolean` | `false` | 스피너를 표시하고 버튼을 비활성화합니다. |
| `fieldErrors` | `Record<string, string>` | 없음 | 서버 검증 오류. 개수 배지를 표시합니다(안내용). |
| `validationCount` | `number` | 없음 | 클라이언트 검증 오류 수. fieldErrors보다 우선하며 버튼을 비활성화합니다. |
| `savingText` | `string` | 번역된 `common.saving` | 저장하는 동안 표시할 문구 |
| `disabled` | `boolean` | `false` | 버튼을 비활성화합니다. |

### 버튼의 loading prop

비동기 작업에는 모든 버튼에서 `loading` prop을 쓸 수 있습니다.

```tsx
import { Button } from "@simplix-react/ui";

<Button loading={mutation.isPending} loadingText="Executing...">
  Execute
</Button>
```

`loading=true`이면 스피너를 표시하고, 문구를 `loadingText`로 바꾸고(없으면 원래 문구 유지), 버튼을 자동으로 비활성화하고, `aria-busy`를 지정합니다.

### 버튼을 누를 수 없는 이유

사용자가 풀 수 있는 이유로 버튼을 막을 때는 `disabled`와 함께 `disabledReason`을 전달하세요.

```tsx
<Button disabled={!approved} disabledReason="승인된 방문만 체크인할 수 있습니다">
  체크인
</Button>
```

이유가 있는 버튼은 `disabled` 속성 대신 `aria-disabled`로 막습니다. Tab 키로 이동할 수 있고, 포인터를 올리거나 포커스를 두거나 누르면 이유를 툴팁으로 보여 줍니다. 눌러도 폼을 제출하거나 버튼이 놓인 행을 열지 않습니다. 이유를 전달하지 않으면 전처럼 `disabled` 속성을 씁니다. CSS와 테스트에서는 `:is(:disabled, [aria-disabled="true"])`로 두 경우를 함께 선택하세요.

사용할 수 있는 폼 필드 컴포넌트:

| 컴포넌트 | 값 타입 | 주요 props |
| --- | --- | --- |
| `FormFields.TextField` | `string` | `type`, `placeholder`, `maxLength` |
| `FormFields.TextareaField` | `string` | `rows`, `maxLength`, `resize` |
| `FormFields.NumberField` | `number \| null` | `min`, `max`, `step`, `outOfRange` |
| `FormFields.SelectField` | `T`(문자열 타입) | `options`, `placeholder` |
| `FormFields.SwitchField` | `boolean` | `switchProps` |
| `FormFields.CheckboxField` | `boolean` | `checkboxProps` |
| `FormFields.RadioGroupField` | `T`(문자열 타입) | `options`(`label`, `value`, `description`, `disabled`), `direction` |
| `FormFields.DateField` | 입력 `Date \| string \| number \| null`, 출력 `Date \| null` | `minDate`, `maxDate`, `dayState`, `locale`, `placeholder` |
| `FormFields.ComboboxField` | `T \| null` | `options`, `onSearch`, `loading`, `picked` |
| `FormFields.PasswordField` | `string` | `placeholder`, `maxLength` |
| `FormFields.ColorField` | `string`(hex) | `presetColors`, `showCustomPicker`, `clearable` |
| `FormFields.SliderField` | `number` | `min`, `max`, `step`, `showValue` |
| `FormFields.MultiSelectField` | `T[]` | `options`, `maxCount` |
| `FormFields.Field` | `ReactNode` | 직접 만든 내용을 감싸는 범용 래퍼 |

모든 필드가 공통으로 받는 props: `label`, `error`, `description`, `required`, `disabled`, `className`

날짜 필드의 `dayState`는 하루를 받아 고를 수 없는 이유(`{ disabled: true, reason }`)나 표시할 이유(`{ reason }`)를 돌려줍니다. 고를 수 없는 날은 흐리게 그리고 눌러도 선택되지 않으며, 표시한 날에는 점이 붙고, 이유는 달력 아래에 나옵니다. `Calendar`, `DatePicker`, `DateRangePicker`, `DateTimeField`, `DateRangeField`도 같은 속성을 받습니다. 보낸 날짜는 서버가 다시 판정합니다.

`DateField`에서는 날짜를 누르면 그 날짜가 `onChange`로 전달되고 달력이 닫힙니다. 이미 선택된 날짜를 누르면 달력만 닫히고 `onChange`는 호출되지 않습니다. 달력은 선택된 날짜, 없으면 오늘에 포커스를 둔 채 열립니다. 키보드에서는 화살표 키로 날짜 사이를, Home과 End로 그 줄의 첫 날짜와 마지막 날짜로, PageUp과 PageDown으로 앞뒤 달로 이동하고 Enter나 Space로 선택합니다. 날짜는 하나만 Tab 순서에 들어가므로 Tab을 한 번 누르면 날짜 영역을 벗어납니다. `minDate`나 `maxDate`를 지정하면 고를 수 있는 날짜가 있는 달까지만 이동합니다. `Calendar`를 직접 만든 오버레이에 넣을 때는 `onOpenAutoFocus={focusCalendarDay}`로 같은 날짜에서 시작하게 합니다. `DateTimeField`와 `DateRangeField`는 「선택」을 눌러야 고른 값을 전달합니다.

`NumberField`는 입력한 값을 바꾸지 않습니다. `min`과 `max`를 벗어난 값도 입력한 값 그대로 `onChange`에 전달하고, 값이 범위 안으로 돌아올 때까지 필드의 오류로 허용 범위를 표시합니다(「1~500 범위로 입력해 주세요」). 폼에서 `error`를 전달하면 그 오류를 대신 표시합니다. 증감 버튼은 범위 안에서만 값을 바꿉니다. `outOfRange="clamp"`를 지정하면 범위를 벗어난 값을 안내 없이 범위 안의 값으로 바꾸므로, 오류를 표시할 위치가 없는 입력란에만 사용하세요. `NumberInput`은 `outOfRange="keep"`을 지정하지 않으면 값을 범위 안으로 바꿉니다.

`ComboboxField`는 값 하나를 받고, 값을 고르면 목록을 닫습니다. 값을 여러 개 모으는 필드는 지금까지 고른 값을 `picked`로 전달합니다. 이때 목록은 값을 골라도 닫히지 않고 입력한 검색어도 그대로 두며, 고른 행에 체크 표시를 합니다. 고른 행을 다시 누르면 `onChange`로 그 값을 한 번 더 전달하므로, 호출하는 쪽에서 처음 누를 때 값을 추가하고 다시 누를 때 뺍니다. 목록은 Esc 키, 바깥 클릭, 필드의 여닫기 버튼으로 닫습니다. 이런 필드는 `value`를 `null`로 두고, 고른 값은 호출하는 쪽에서 필드 아래의 칩이나 표로 표시합니다.

이름만으로 구별하기 어려운 선택지에는 `description`을 지정합니다. 열린 목록에서 레이블 아래에 한 문장으로 표시되고, 고른 뒤의 필드에는 레이블만 남습니다. `createEntitySearch`에서는 `getDescription`으로 레코드의 설명을 전달하며, 빈 문자열을 반환한 레코드에는 설명을 표시하지 않습니다.

검색하는 필드에서 열린 목록은 필드 바깥에 그려지므로 필드의 `label`을 이름으로 직접 가집니다. 패널과 목록은 `label`, 검색란은 「{{label}} 검색」(`field.searchIn`)이 이름입니다. `label`이 없으면 이름이 「선택 목록」과 「검색...」뿐이므로, 화면에 필드 이름이 이미 있을 때도 `label`을 전달하고 `layout="hidden"`으로 숨기세요. 입력을 멈추면 스크린 리더가 목록에 남은 행의 수(`field.listedCount`)를 읽고, 남은 행이 없으면 목록에 표시된 안내(`emptyMessage`)를 읽습니다. `loading`이 켜져 있는 동안에는 아무것도 읽지 않습니다. 따라서 `serverSearch`로 서버에 묻는 필드는 목록이 입력한 검색어의 결과로 바뀔 때까지 `loading`을 켜 두어야 합니다. 그동안 Enter를 눌러도 앞의 목록에서는 선택하지 않고, 결과가 도착했을 때 한 건이면 그 행을 선택합니다. 입력이 멈추기를 기다렸다가 묻는 훅은 `createEntitySearch`처럼 첫 글자부터 `loading`을 켜야 합니다. `Command`로 만든 목록에서는 `CommandList`가 같은 내용을 읽으며, 아직 결과가 아닌 목록에는 `aria-busy`를 지정합니다.

`FormFields`에는 `CountryField`, `CurrencyField`, `DateRangeField`, `DateTimeField`, `FileField`, `GroupedToggleField`, `IconField`, `ImageField`, `LocationPickerField`, `PhoneField`, `PlateEditorField`, `StaticField`, `TimeField`, `TimezoneField`, `TreeMultiSelectField`도 있습니다.

`FileField`와 `ImageField`의 파일 행은 편집하는 곳이 아니라 읽는 곳이므로 화면 언어를 따릅니다. 파일 설명은 화면 로케일의 설명을 표시합니다. 화면 로케일의 설명이 없으면 폼의 편집 언어(`selectedLanguage`)로 입력한 설명을 표시하므로, 편집 언어로만 입력한 설명도 행에 보입니다. 그 설명도 없으면 `languages` 순서에서 설명이 있는 첫 언어의 설명을 표시합니다. 파일을 업로드하는 동안에는 전송 구현이 진행률을 알리면 진행 막대 옆에 전송 비율과 전송한 크기를 표시합니다(「업로드 중 · 42% · 3.4 / 8 MB」). 업로드를 마칠 때까지 진행률을 알리지 않는 전송 구현에서는 「업로드 중」과 값 없이 움직이는 막대만 표시합니다.

언어별로 값을 하나씩 받는 필드(`I18nTextField`, `I18nTextareaField`, `PlateEditorI18nField`)는 언어 선택기를 설치 환경에서 정한 자리에 표시합니다. 자리는 `UIProvider`의 `defaults.languageSelectorPlacement`로 정하고, 필드의 `languageSelectorPlacement`로 필드마다 바꿀 수 있습니다. `"label"`(기본값)이면 라벨 행에 표시합니다. `"inset"`이면 컨트롤 안쪽 끝에 표시합니다. 한 줄 필드는 그 자리에 선택 목록을 표시하고, 편집기를 포함한 여러 줄 필드는 언어 목록을 세로로 표시하므로 한 폼에서 같은 종류의 필드는 같은 선택기를 씁니다. 필드가 비활성(`disabled`)이어도 언어 선택기는 열려 있습니다. 선택기는 표시할 언어만 바꾸고 값은 바꾸지 않으므로, 조회만 하는 사용자도 모든 언어의 값을 확인합니다. 편집기 도구 모음은 단축키를 사용자의 키보드에 적힌 이름으로 안내하며, 이름은 `keyHint`로 만듭니다(`keyHint("mod+b")`는 Windows와 Linux에서 「Ctrl+B」, Mac에서 「Cmd+B」).

### 4단계: 상세 화면 만들기

읽기 전용 표시는 `CrudDetail`과 `DetailFields`로 구성하세요.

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

`QueryFallback`은 읽는 중인 상태, 레코드가 없는 상태, 읽기에 실패한 상태를 구분합니다. 읽는 중이면 스피너를 그리고, 읽었는데 레코드가 없으면 `notFoundMessage`나 `onNotFound`가 여는 대화상자로 알리고, 읽기에 실패하면(`isError`) 불러오지 못했다고 알립니다. 실패한 읽기는 없는 레코드로 알리지 않으며, `onRetry`를 넘기면 「다시 시도」 버튼을 함께 그립니다. 방금 만든 레코드를 여는 페이지는 `createdRecordId(created, "userId")`로 ID를 읽습니다. 생성 응답에 레코드가 없으면 `undefined`를 돌려주므로 페이지는 목록으로 돌아갑니다. `simplix-react scaffold`가 생성하는 화면에는 실패 안내와 생성한 레코드 열기가 들어 있습니다.

사용할 수 있는 상세 필드 컴포넌트:

| 컴포넌트 | 값 타입 | 주요 props |
| --- | --- | --- |
| `DetailFields.DetailTextField` | `string \| null` | `fallback`, `copyable` |
| `DetailFields.DetailNumberField` | `number \| null` | `format`(decimal/currency/percent), `locale`, `currency` |
| `DetailFields.DetailDateField` | `Date \| string \| number \| null` | `format`(date/datetime/time/relative), `fallback` |
| `DetailFields.DetailBadgeField` | `string` | `variants`(값과 배지 변형의 매핑) |
| `DetailFields.DetailLinkField` | `string` | `href`, `external` |
| `DetailFields.DetailBooleanField` | `boolean \| null` | `mode`(text/icon), `labels` |
| `DetailFields.DetailImageField` | `string \| null`(URL) | `alt`, `width`, `height` |
| `DetailFields.DetailListField` | `string[] \| null` | `mode`(badges/comma/bullet) |
| `DetailFields.DetailField` | `ReactNode` | 직접 만든 내용을 감싸는 범용 래퍼 |

`DetailFields`에는 `DetailBlockField`, `DetailCountryField`, `DetailCurrencyField`, `DetailLocationField`, `DetailNoteField`, `DetailPhoneField`, `DetailStatusField`, `DetailTextareaField`, `DetailTimezoneField`도 있습니다.

### 5단계: 레이아웃 프리미티브 사용

레이아웃 프리미티브는 CVA 기반의 의미 있는 레이아웃 컴포넌트입니다.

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

| 컴포넌트 | 주요 props | 설명 |
| --- | --- | --- |
| `Stack` | `direction`, `gap`(none/xs/sm/md/lg/xl), `align`, `justify`, `wrap` | 세로 · 가로 flex 레이아웃 |
| `Flex` | Stack과 같음 | 가로 flex(`Stack direction="row"`의 별칭) |
| `Grid` | `columns`(1~6), `gap`, `responsive`(기본값 `true`) | CSS Grid 레이아웃 |
| `Container` | `size`(sm/md/lg/xl/2xl/full, 기본값 lg) | 가운데 정렬되는 최대 너비 래퍼 |
| `Section` | `title`, `description` | 제목과 설명이 있는 내용 구역 |
| `Card` | `padding`(none/sm/md/lg), `interactive`, `fill`, `as` | 테두리와 그림자가 있는 카드 컨테이너 |
| `Heading` | `level`(1~6), `tone`, `font` | 의미에 맞는 제목(h1~h6) |
| `Text` | `size`(lg/base/sm/caption), `tone`, `font`, `weight`, `align`, `as` | 글자 크기 단계가 적용된 본문 |

## 변형

### 필드 변형 컨텍스트

구역이나 화면 전체에서 필드 레이블 위치와 크기를 지정하세요.

```tsx
import { FieldVariantContext } from "@simplix-react/ui";

<FieldVariantContext.Provider value={{ layout: "left", size: "sm" }}>
  <FormFields.TextField label="Name" value={name} onChange={setName} />
  <FormFields.TextField label="Email" value={email} onChange={setEmail} />
</FieldVariantContext.Provider>
```

옵션: `layout`(`"top"` | `"left"` | `"inline"` | `"trailing"` | `"hidden"`), `size`(`"sm"` | `"md"` | `"lg"`). `CrudForm`과 `CrudDetail`도 같은 객체를 `fieldVariant`로 받습니다.

### 카드형 목록 레이아웃

모바일에 맞는 카드 레이아웃에는 `CardList`를 사용하세요(`columns`는 1, 2, 3 중 하나).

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

### 여러 단계로 나뉜 폼 마법사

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

### 목록 화면의 삭제 확인

목록 화면의 삭제 상태는 `useCrudDeleteList`로 관리하세요.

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

### ListDetail 패턴

목록과 상세를 나란히 놓는 2단 레이아웃입니다. `variant`는 `"panel"`, `"dialog"`, `"drawer"` 중 하나이며, 패널은 `detailWidth`나 `listWidth` 중 하나만 px 단위로 받습니다.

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

### Calendar 선택 모드

`Calendar`의 선택 모드는 `mode` prop으로 지정합니다.

| 모드 | 출력 | 용도 |
| --- | --- | --- |
| `"single"` | `onSelect(date)` | 날짜 하루 선택 |
| `"range"` | `onSelectRange({ from, to })` | 자유로운 기간 선택 |
| `"week"` | `onSelectRange({ from, to })` | 날짜 하나를 누르면 그 주 전체(월~일) 선택 |
| `"month"` | `onSelectRange({ from, to })` | 2열 연간 격자에서 월 선택 |

**single 모드**: 기본값이며 날짜 하나를 선택합니다.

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

**week 모드**: 날짜를 누르면 그 주 전체를 선택합니다. 마우스를 올리면 행 전체가 강조됩니다.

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

**month 모드**: 월이 2열 격자로 놓인 연간 보기를 표시합니다. 이동 단위가 연 단위로 바뀝니다.

```tsx
<Calendar
  mode="month"
  selectedRange={range}
  onSelectRange={setRange}
  className="rounded-md border"
/>
```

**표시 월 제어**: `month` · `onMonthChange`로 표시할 월을 제어하세요(week 모드와 month 모드를 오갈 때 유용합니다).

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

**날짜 계산 유틸리티**: 주 · 월 범위를 계산하는 도우미 함수를 `@simplix-react/ui`에서 내보냅니다.

```tsx
import {
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  startOfDay, endOfDay,
  addDays, subDays,
  isSameDay, isSameWeek, isSameMonth,
} from "@simplix-react/ui";
```

### 직접 만든 필드 컴포넌트

필드 변형 체계와 함께 동작하는 필드를 직접 만들려면 `FieldWrapper`를 사용하세요.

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

### 링크에서 필터를 지정해 목록 열기

요약 수치("실패한 작업 4건")를 누르면 그 수치가 센 목록이 열려야 하고, 새로 고치거나 링크를 공유해도 읽는 사람이 지정한 필터가 유지되어야 합니다. 필터를 화면의 주소에 보관하세요.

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

라우터를 `...flatSearch`로 생성하면 주소 표시줄에서 필터가 `?filters[status.in]=FAILED` 형태로 표시됩니다. `search.filters`는 전달하기 전에 목록이 선언한 키로 좁히고, 탭이 고정하는 필드의 필터는 빼세요. 타일이 탭 자체의 집합을 뜻하면(상태별 탭이 있는 목록의 "Suspended") 필터 대신 `?tab=`으로 연결하세요. 전체 규약은 `packages/ui/README.md`의 "CRUD search params"를 참고하세요.

### 폼이 없는 목록 페이지

등록 폼이나 수정 폼이 없는 페이지는 그 사실을 `useCrudNavigation`에 전달하세요. 주소가 그 폼을 지정해도 빈 패널을 열지 않습니다.

```tsx
const nav = useCrudNavigation(search, onNavigate, { forms: { new: false, edit: false } });
```

`?mode=new`에는 목록을, `?id=7&mode=edit`에는 레코드 상세를 첫 렌더링부터 표시하고, 주소는 표시한 보기에 맞게 `replace`로 수정하므로 뒤로 가기를 눌러도 그 주소로 돌아가지 않습니다. `forms`에서 생략한 키는 `true`로 읽습니다. `simplix-react scaffold`로 생성한 페이지는 엔티티에 생성이나 수정 작업이 없으면 이 옵션을 지정합니다.

### 라우터 어댑터

패키지는 특정 라우터에 의존하지 않습니다. `CrudProvider`로 라우터를 주입하세요.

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

### 오류 경계

렌더링 오류를 잡으려면 CRUD 화면을 `CrudErrorBoundary`로 감싸세요.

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

## 관련 문서

- [폼 훅 가이드](/ko/guides/form-hooks.md): 계약에서 TanStack Form 훅을 파생합니다
- [엔티티 정의](/ko/guides/defining-entities.md): 계약에 엔티티 스키마를 설정합니다
- [@simplix-react/ui API 참조](https://github.com/simplix-framework/simplix-react/blob/main/docs/api/@simplix-react/ui/README.md): 전체 API 문서

---

<p class="page-source"><a href="https://github.com/simplix-framework/simplix-react/blob/main/docs/ko/guides/ui-components.md" target="_blank" rel="noopener noreferrer">GitHub에서 편집</a></p>
