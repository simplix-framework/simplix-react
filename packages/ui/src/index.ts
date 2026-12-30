import "./locales";

// Layout primitives
export {
  Card,
  cardVariants,
  Container,
  containerVariants,
  Flex,
  Grid,
  gridVariants,
  Heading,
  headingVariants,
  Section,
  Stack,
  stackVariants,
  Text,
  textVariants,
} from "./primitives";
export type {
  CardProps,
  CardTag,
  CardVariants,
  ContainerProps,
  ContainerVariants,
  FlexProps,
  GridProps,
  GridVariants,
  HeadingProps,
  HeadingTag,
  HeadingVariants,
  SectionProps,
  StackProps,
  StackVariants,
  TextProps,
  TextTag,
  TextVariants,
} from "./primitives";

// Charts
export {
  apexChartsAdapter,
  ChartProvider,
  StatCard,
  useChartAdapter,
} from "./base";
export type {
  AreaChartProps,
  BarChartProps,
  BaseChartProps,
  ChartAdapter,
  ChartCategory,
  ChartProviderProps,
  ChartSeries,
  DonutChartProps,
  HeatmapCell,
  HeatmapChartProps,
  HeatmapSeries,
  LineChartProps,
  PieChartData,
  PieChartProps,
  StatCardProps,
} from "./base";

// Base components
export {
  Badge,
  badgeVariants,
  BooleanBadge,
  Button,
  MediaEmbed,
  QrCode,
  ScrollBox,
  SignaturePad,
  Stepline,
  buttonVariants,
  Calendar,
  focusCalendarDay,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  Checkbox,
  CodeInput,
  codeBackspace,
  codeFocusable,
  codePaste,
  codeType,
  ColorPicker,
  DateNavigator,
  DatePicker,
  DateRangePicker,
  Dialog,
  DialogClose,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  useDialogMaximized,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Input,
  NumberInput,
  Label,
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuViewport,
  navigationMenuTriggerStyle,
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  RadioGroupItem,
  SearchPopover,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Separator,
  SettingSwitch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
  Switch,
  switchVariants,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  TimePicker,
  TimeRangeSelector,
  HEATMAP_THEMES,
  ToastContainer,
  addToast,
  removeToast,
  toastHoldProps,
  useToastStore,
  Map,
  MapAutoFit,
  MapBoundsOverlay,
  MapControls,
  MapMarker,
  MapMarkerLabel,
  MapNavigator,
  MapPinContainer,
  MapProvider,
  useMap,
  useMapDefaults,
  useMapNavigator,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./base";
export type {
  MediaEmbedProps,
  QrCodeProps,
  ScrollBoxProps,
  SignaturePadProps,
  SteplineItem,
  SteplineProps,
  MapAutoFitProps,
  MapBoundsOverlayProps,
  MapControlsPosition,
  MapProps,
  MapControlsProps,
  MapMarkerProps,
  MapMarkerLabelProps,
  MapNavigatorProps,
  MapPinContainerProps,
  MapProviderContextValue,
  MapProviderProps,
  MapRef,
  MapContextValue,
  MapStyleOption,
  MapTheme,
  UseMapNavigatorOptions,
  UseMapNavigatorResult,
  BadgeProps,
  BadgeVariants,
  BooleanBadgeProps,
  ButtonProps,
  ButtonVariants,
  CalendarDayState,
  CalendarProps,
  DateRange,
  CheckboxProps,
  CodeCharacters,
  CodeEdit,
  CodeInputProps,
  DialogBodyProps,
  DialogContentProps,
  DialogDescriptionProps,
  DialogFooterProps,
  DialogHeaderProps,
  DialogOverlayProps,
  DialogTitleProps,
  DropdownMenuCheckboxItemProps,
  DropdownMenuContentProps,
  DropdownMenuItemProps,
  DropdownMenuLabelProps,
  DropdownMenuRadioItemProps,
  DropdownMenuSeparatorProps,
  DropdownMenuSubContentProps,
  DropdownMenuSubTriggerProps,
  InputProps,
  NumberInputProps,
  LabelProps,
  NavigationMenuContentProps,
  NavigationMenuIndicatorProps,
  NavigationMenuItemProps,
  NavigationMenuLinkProps,
  NavigationMenuListProps,
  NavigationMenuProps,
  NavigationMenuTriggerProps,
  NavigationMenuViewportProps,
  PopoverContentProps,
  RadioGroupItemProps,
  RadioGroupProps,
  SearchPopoverProps,
  SearchPopoverGroup,
  SelectContentProps,
  SelectItemProps,
  SelectLabelProps,
  SelectSeparatorProps,
  SelectTriggerProps,
  SeparatorProps,
  SettingSwitchProps,
  TableBodyProps,
  TableCaptionProps,
  TableCellProps,
  TableFooterProps,
  TableHeadProps,
  TableHeaderProps,
  TableProps,
  TableRowProps,
  SheetContentProps,
  SheetDescriptionProps,
  SheetFooterProps,
  SheetHeaderProps,
  SheetTitleProps,
  SkeletonProps,
  SwitchProps,
  ColorPickerProps,
  DateNavigatorProps,
  DatePickerProps,
  DateRangePickerProps,
  PresetColor,
  TabsContentProps,
  TabsListProps,
  TabsTriggerProps,
  TextareaProps,
  TimePickerProps,
  TimeValue,
  TimeRange,
  TimeRangeSelectorProps,
  TimeRangeValue,
  HeatmapColorTheme,
  HeatmapPalette,
  Toast,
  WindowPreset,
  TooltipContentProps,
  TooltipProviderProps,
} from "./base";

// Provider
export { createOverrides, UI_DEFAULTS, UIComponentContext, UIDefaultsContext, UIProvider, useFlatUIComponents, useUIComponents, useUIDefaults, withOverride } from "./provider";
export type {
  CommandComponents,
  DialogComponents,
  DropdownMenuComponents,
  PopoverComponents,
  RadioGroupComponents,
  SelectComponents,
  SheetComponents,
  TableComponents,
  TabsComponents,
  TooltipComponents,
  UIComponents,
  UIDefaults,
  UIProviderProps,
} from "./provider";

// CRUD types
export {
  DisplayZoneProvider,
  EmptyState,
  FieldVariantContext,
  ListTotalBadge,
  resolveEmptyReason,
  useDefaultDisplayZone,
  useFieldVariant,
} from "./crud/shared";
export type { DisplayZoneProviderProps, EmptyStateProps, ListTotalBadgeProps } from "./crud/shared";
export type {
  CommonDetailFieldProps,
  CommonFieldProps,
  EmptyReason,
  FieldVariant,
  FilterState,
  PaginationState,
  ReorderConfig,
  ResolveEmptyReasonInput,
  SortState,
} from "./crud/shared";

// CRUD layout components
export { adaptOrvalGet, adaptOrvalList, decodeAddressedFilters, encodeAddressedFilters, filtersToRequestParams, LIST_READ_META, listSearchParams, SEARCHABLE_KEYWORD_PARAM, CardList, CrudList, useCrudList, useKeyboardNav, useMediaQuery, useOrvalOptions, useRowSelection, useServerSearchOptions } from "./crud/list";
export type { AddressedFilters, DecodeAddressedFiltersOptions, FilterControl, FiltersToRequestParamsOptions, ListSearchParamsOptions } from "./crud/list";
export type {
  ActionType,
  ActionVariant,
  AdaptOrvalListOptions,
  CardListProps,
  CrudListFilters,
  CrudListPagination,
  CrudListSelection,
  CrudListSort,
  ListBulkActionProps,
  ListBulkActionsProps,
  ListColumnProps,
  ListEmptyProps,
  ListHook,
  ListHookResult,
  ListPaginationProps,
  ListProps,
  ListSearchProps,
  ListTableProps,
  ListTableSlots,
  RowSelection,
  ListToolbarProps,
  OrvalGetResultLike,
  OrvalListHookLike,
  OrvalOptionsHookLike,
  RowActionDef,
  UseKeyboardNavOptions,
  UseCrudListOptions,
  UseOrvalOptionsConfig,
  UseOrvalOptionsResult,
  UseCrudListResult,
  UseServerSearchOptionsConfig,
  UseServerSearchOptionsReturn,
} from "./crud/list";

export { CrudForm, SaveButton, useAutosave, useBeforeUnload, useCrudFormSubmit, useIsDirty, useUnsavedChanges, StepIndicator, Wizard } from "./crud/form";
export { adaptOrvalCreate, adaptOrvalDelete, adaptOrvalOrder, adaptOrvalUpdate, readsUnder, useInvalidateEntity, OWN_REFUSAL_META, runWithToast, useCommand } from "./crud/form";
export type { CommandDone, CommandFailed, CommandInvalidation, CommandMutationHook, CommandOutcome, RunWithToastOptions, UseCommandOptions, UseCommandResult } from "./crud/form";
export { groupValidationErrors } from "./crud/form/group-validation-errors";
export { prepareValues } from "./crud/form";
export type { DeclaredFields, I18nFieldPairs } from "./crud/form";
export type {
  AutosaveStatus,
  CrudFormActionsProps,
  CrudFormProps,
  CrudFormSectionProps,
  CrudMutation,
  DeletedRecord,
  InvalidateEntity,
  OrvalMutationLike,
  UseAutosaveOptions,
  UseAutosaveReturn,
  UseCrudFormSubmitOptions,
  UseCrudFormSubmitResult,
  UseUnsavedChangesOptions,
  SaveButtonProps,
  UseUnsavedChangesReturn,
  StepIndicatorProps,
  WizardProps,
  WizardStepProps,
} from "./crud/form";

// Assignment panel
export { AssignmentPanel } from "./crud/assignment";
export type { AssignmentChipProps } from "./crud/assignment";

// Tree
export { CrudTree, useTreeExpansion, TreeReorderDialog, TreeMoveDialog, getSiblings, mergeTree } from "./crud/tree";
export type {
  TreeConfig,
  TreeHeaderActionsProps,
  TreeReorderConfig,
  TreeMoveConfig,
  TreeNodeMetadata,
  TreeProps,
  TreeToolbarProps,
  TreeSearchProps,
  TreeTableProps,
  TreeEmptyProps,
  UseTreeExpansionOptions,
  UseTreeExpansionResult,
  TreeReorderDialogProps,
  TreeMoveDialogProps,
  MergeTreeOptions,
} from "./crud/tree";

// Tree field
export { TreeSelectField } from "./fields/form/tree-select-field";
export type { TreeSelectFieldProps } from "./fields/form/tree-select-field";
export { TreeMultiSelectField } from "./fields/form/tree-multi-select-field";
export type { TreeMultiSelectFieldProps } from "./fields/form/tree-multi-select-field";
export type { LanguageSelectorPlacement } from "./fields/form";

// Icon field
export { IconField } from "./fields/form/icon-field";
export type { IconFieldProps } from "./fields/form/icon-field";

// Grouped toggle field
export { GroupedToggleField } from "./fields/form";
export type {
  GroupedToggleFieldProps,
  GroupedToggleGroup,
  GroupedToggleOption,
  GroupedToggleOtherInfo,
} from "./fields/form";

// A row's actions, drawn the one way — for a bounded table, which has no `actions` prop of its own
// and would otherwise assemble the buttons in the cell. The lists and the tree already use this;
// not exporting it is what left every hand-built table to invent the column again.
export { RowActionCell, getActionColumnWidth } from "./crud/shared/row-actions";

// The footer row of a record, a form or a window: the record's own actions leading, the standard
// group (delete, commit, close) at the end, folding and stacking as the room shrinks.
export { ActionBar, ActionBarStackProvider, layoutActionBar, foldToFit } from "./crud/shared/action-bar";
export type { ActionBarAction, ActionBarProps, ActionBarStandard, ActionBarTone } from "./crud/shared/action-bar";

// Icon picker primitive
export { IconPicker, Icon } from "./base/inputs/icon-picker";
export type {
  IconPickerProps,
  IconProps,
  IconName,
  IconData,
} from "./base/inputs/icon-picker";

// Dynamic color icon (display)
export {
  DynamicColorIcon,
  DynamicColorIconPresets,
} from "./base/display/dynamic-color-icon";
export type {
  DynamicColorIconProps,
  DynamicColorIconPreset,
  IconLibrary,
} from "./base/display/dynamic-color-icon";

export { CrudDetail, usePreviousData } from "./crud/detail";
export type {
  AuditData,
  CrudDetailActionsProps,
  CrudDetailActionFooterProps,
  CrudDetailAuditFooterProps,
  CrudDetailDefaultActionsProps,
  CrudDetailProps,
  CrudDetailListProps,
  CrudDetailSectionProps,
  CrudDetailTableProps,
  CrudDetailVariant,
} from "./crud/detail";

// Detail profile
export { DetailProfile } from "./crud/detail";
export type {
  DetailProfileFeatsProps,
  DetailProfileMetaProps,
  DetailProfileProps,
} from "./crud/detail";

// Filters
export {
  SearchOperator,
  type DateRange as FilterDateRange,
  dateOperatorConfig,
  selectOperatorConfig,
  textOperatorOrder,
  numberOperatorOrder,
  operatorConfig,
  type OperatorMeta,
  makeFilterKey,
  parseFilterKey,
  getFilterLayout,
  insertFilterSeparators,
} from "./crud/filters";

// Filter components
export {
  TextFilter,
  MultiTextFilter,
  AdvancedTextFilter,
  UnifiedTextFilter,
  NumberFilter,
  DateFilter,
  DateRangeFilter,
  FacetedFilter,
  AdvancedSelectFilter,
  ToggleFilter,
  ChipFilter,
  ChoiceChips,
  chipFilterValues,
  FilterActions,
  FilterBar,
} from "./crud/filters";

export { useFilterBarState } from "./crud/filters";
export type { UseFilterBarStateOptions } from "./crud/filters";

export type {
  TextFilterProps,
  MultiTextFilterProps,
  MultiTextFilterField,
  AdvancedTextFilterProps,
  UnifiedTextFilterProps,
  UnifiedTextFilterField,
  NumberFilterProps,
  DateFilterProps,
  DateRangeFilterProps,
  FacetedFilterProps,
  FacetedFilterOption,
  AdvancedSelectFilterProps,
  AdvancedSelectFilterOption,
  ToggleFilterProps,
  ChipFilterProps,
  ChipFilterOption,
  ChoiceChipsProps,
  ChoiceChipOption,
  FilterActionsProps,
  FilterBarProps,
  FilterDef,
  TextFilterDef,
  TextFilterOptionDef,
  NumberFilterDef,
  FacetedFilterDef,
  FacetedFilterOptionDef,
  ToggleFilterDef,
  DateRangeFilterDef,
  CountryFilterDef,
  TimezoneFilterDef,
} from "./crud/filters";

// CRUD delete confirmation
export { CrudDelete } from "./crud/delete";
export type { CrudDeleteProps } from "./crud/delete";
export {
  useCrudDeleteDetail,
  useCrudDeleteList,
  useCrudDeleteWired,
} from "./crud/delete";
export type {
  CrudDeleteWiredLabels,
  DeleteTarget,
  UseCrudDeleteDetailResult,
  UseCrudDeleteListResult,
  UseCrudDeleteWiredOptions,
  UseCrudDeleteWiredResult,
} from "./crud/delete";

// CRUD error boundary
export { CrudErrorBoundary } from "./crud/shared";
export type { CrudErrorBoundaryProps, ErrorBoundaryState } from "./crud/shared";
export type { ColumnInfo } from "./crud/shared";

// Column context
export { CrudListColumnContext, useCrudListColumns } from "./crud/shared";
export type { CrudListColumnContextValue, CrudListViewMode } from "./crud/shared";
export { browserColumnChoices, ColumnChoiceProvider } from "./crud/shared";
export type { ColumnChoice, ColumnChoiceProviderProps, ColumnChoiceStore } from "./crud/shared";
export { ListPlaceProvider } from "./crud/shared";
export type { ListPlace, ListPlaceProviderProps, ListPlaceStore, OpenedListPlace } from "./crud/shared";
export { browserPageSizes, PageSizeProvider } from "./crud/shared";
export type { PageSizeProviderProps, PageSizeStore } from "./crud/shared";

// Section shell
export { SectionShell } from "./crud/shared";
export type { SectionShellProps } from "./crud/shared";

// Confirm dialog
export { ConfirmDialog } from "./crud/shared";
export type { ConfirmDialogProps } from "./crud/shared";

// Query fallback
export { QueryFallback, QueryFallbackPaneProvider } from "./crud/shared";
export { createdRecordId } from "./crud/shared";
export type { QueryFallbackPane, QueryFallbackProps } from "./crud/shared";

// Table card frame
export { TableCardFrame, TableCardFrameContext, useTableCardFrame } from "./crud/shared";
export type { TableCardFrameProps, TableCardFrameValue } from "./crud/shared";

// Feature card
export { FeatureCard } from "./crud/shared";
export type { FeatureCardProps } from "./crud/shared";

// Modal sidebar
export { ModalSidebar } from "./crud/modal";
export type { ModalSidebarBlockProps, ModalSidebarProps, ModalSidebarRowProps } from "./crud/modal";

// Icons (selective re-export for consumer use)
export { ArrowLeftIcon } from "./crud/shared/icons";

// Field components
export { CropModal, cropImageToFile, DetailFields, DetailFieldWrapper, FieldMessage, FieldWrapper, FormFields } from "./fields";
export type { CropArea, CropModalProps, DetailFieldWrapperProps, FieldControlProps, FieldMessageProps, FieldWrapperChildren, FieldWrapperProps } from "./fields";
export { I18nText } from "./fields/detail/i18n-text-field";
export type { I18nTextProps } from "./fields/detail/i18n-text-field";

// Router adapters
export { CrudProvider, createReactRouterAdapter, createTanstackListPlaces, createTanstackRouterAdapter, flatSearch, RouterContext, useRouter } from "./adapters";
export type { CrudProviderProps, ReactRouterHooks, RouterAdapter, RouterBlockDecision, RouterBlockRequest, TanstackHistoryLike, TanstackListPlaces, TanstackRouterLike } from "./adapters";

// CRUD patterns
export { ListDetail, ListDetailRoot, DETAIL_PANEL_WIDTH, ListDetailViewSwitch, useCrudNavigation, useCrudPageState, useFadeTransition, useListDetailState, validateCrudSearch, parseCrudSearch, buildCrudSearch, drawnCrudView, openFormOf, useHoldRecordPlace, useOpenDialogCount, useRecordOnPhone } from "./crud/patterns";
export type {
  CrudForms,
  CrudNavigateOptions,
  CrudNavigationOptions,
  CrudSearch,
  CrudSearchFilters,
  CrudView,
  DetailView,
  ListDetailBaseProps,
  ListDetailContextValue,
  ListDetailPanelProps,
  ListDetailProps,
  ListDetailVariant,
  ListDetailViewSwitchProps,
  RecordOnPhone,
  UseCrudNavigationResult,
  UseCrudPageStateResult,
  UseFadeTransitionOptions,
  UseFadeTransitionResult,
  UseListDetailStateOptions,
  UseListDetailStateResult,
  RecordPaneFocus,
} from "./crud/patterns";

// CRUD list hooks
export { PhoneCell } from "./crud/list/cells";
export { useContainerWidth } from "./crud/list/use-container-width";
export { useUrlSync } from "./crud/list/use-url-sync";
export type { UseUrlSyncOptions } from "./crud/list/use-url-sync";
export { useVirtualList } from "./crud/list/use-virtual";
export type { UseVirtualListOptions } from "./crud/list/use-virtual";

// Layout
export { EditorFooter } from "./layout/editor-footer";
export type { EditorFooterProps } from "./layout/editor-footer";
export { PageHeaderProvider, usePageHeader, usePageHeaderState } from "./layout/page-header";
export type { PageHeaderState } from "./layout/page-header";
export { PanelHeader } from "./layout/panel-header";
export type { PanelHeaderProps } from "./layout/panel-header";

// Status tone tokens + tone-driven display primitives (commonization)
export { STATUS_TONES, STATUS_TONE_NAMES, statusToneClass, StatusBadge, StatusDot, AlertBanner, DetailList, DetailListRow, LabeledField, EMPTY_VALUE_TEXT, EmptyValue, EmptyValueBadge, ColorDot } from "./base";
export type {
  StatusTone,
  StatusToneToken,
  IconComponent,
  StatusBadgeProps,
  StatusDotProps,
  AlertBannerProps,
  AlertTone,
  AlertDensity,
  DetailListProps,
  DetailListRowProps,
  LabeledFieldProps,
  EmptyValueBadgeProps,
} from "./base";

// Inline date/time display text — raw-text siblings of DetailDateField for cells, cards, captions
export { InstantText, CalendarDateText, WallClockText } from "./base";
export type { InstantTextProps, CalendarDateTextProps, WallClockTextProps } from "./base";

// Map utilities
export { useMapPageData } from "./map/use-map-page-data";
export type { UseMapPageDataOptions, UseMapPageDataReturn } from "./map/use-map-page-data";

// Geo utilities
export { isValidCoord, computeBounds, fitMapToBounds, DEFAULT_MAP_FIT_OPTIONS, toRad, haversineDistance, destinationPoint, geoCircle, computeBoundingCircle } from "./utils/geo";
export type { Bounds, GeoPoint, HasCoords, MapFitOptions, MapFitPadding, WithValidCoords } from "./utils/geo";

// Hooks
export { usePulseOnUpdate } from "./hooks/use-pulse-on-update";
export { useOpenedScreen, useScreenFocus } from "./hooks/use-screen-focus";

// Utilities
export { cn, toTestId } from "./utils/cn";
export {
  addDays,
  endOfDay,
  endOfMonth,
  endOfWeek,
  endOfYear,
  isSameDay,
  isSameMonth,
  isSameWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
} from "./utils/date-math";
export { formatDateShort, formatDateMedium, formatDateTime, formatRelativeTime, formatDateRange, joinRange, toLocalDateString } from "./utils/format-date";
export { asPlainDate, parseDate } from "./utils/parse-date";
export type { DateLike } from "./utils/parse-date";
export {
  serializeInstant,
  decodeInstant,
  asZonedInstant,
  serializeCalendarDate,
  decodeCalendarDate,
  serializeWallClockTime,
  decodeWallClockTime,
  serializeRfc3339Local,
  parseRfc3339,
} from "./utils/rfc3339-date";
export { sanitizeHtml } from "./utils/sanitize";
// The boot fills an app installs once for a page outside a secure context (a plain-HTTP LAN
// address), so an app's polyfills reach them through the package it already depends on.
export { installClipboardFallback, installRandomUUIDFallback } from "@simplix-react/headless";
// The browser's storage, asked for without the throw of a browser that blocks site data: a
// preference goes through `browserStorage`, a sign-in through `pageStorage`.
export { browserStorage, pageStorage, storageRefused } from "@simplix-react/headless";
export type { BrowserStorageKind, StorageArea } from "@simplix-react/headless";
// What a list sends for its filters, for a read that counts under the same conditions (a status
// count, a count per slice of a time window) and has to send them the same way.
export { buildSearchableParams } from "@simplix-react/headless";
// **Everything `utils/` holds, not the subset that happened to be listed.** Each file here exists
// so this package's own components can reach a headless helper from one place, and a consumer
// wanting the same helper has no other door — `@simplix-react/headless` is not a dependency an
// application declares. Three of them were written, used internally, and never reached this line,
// so a screen that needed one either hand-rolled it or reached past the package.
export { asciiDigits } from "./utils/ascii-digits";
export { formatBytes } from "./utils/format-bytes";
export { isApplePlatform, keyHint } from "./utils/key-hint";
export { generateLocalId } from "./utils/local-id";
export {
  to12Hour,
  to24Hour,
  wrapValue,
  withTime,
  isHourDisabled,
  isMinuteDisabled,
  clampToRange,
  padTimeUnit,
  isHourOutOfRange,
  isMinuteOutOfRange,
  clampTimeValue,
} from "./utils/time-select";
export { countryFromTimezone } from "./utils/timezone-country-map";
export { createLazyData } from "./utils/lazy-data";
export type { LazyData } from "./utils/lazy-data";
export { useCountryOptions } from "./utils/use-country-options";
export { usePhoneNumber } from "./utils/use-phone-number";
// The reading of a typed number `usePhoneNumber` is built on, for a phone field of an app's own.
export { nationalDigits, readCallingCode } from "@simplix-react/headless";
export type { NumberWithCallingCode, PhoneNumberReader } from "@simplix-react/headless";
export { usePhoneText } from "./utils/use-phone-text";
export type { PhoneCountryOption, PhoneNumberState, UsePhoneNumberOptions } from "./utils/use-phone-number";
export type { CountryOption } from "./utils/use-country-options";
export { useCurrencyOptions, currencyDecimalPlaces } from "./utils/use-currency-options";
export type { CurrencyOption } from "./utils/use-currency-options";
export { useTimezoneOptions } from "./utils/use-timezone-options";
export type { TimezoneOption } from "./utils/use-timezone-options";

// Menu
export {
  MenuProvider,
  MENU_TREE_QUERY_KEY,
  useMenu,
  useActiveMenuItem,
  RouteMatcherContext,
  RouteMatcherProvider,
  MenuLink,
  isOnPath,
  collectExpandKeys,
  useMenuSelection,
  useSidebar,
} from "./menu";
export type {
  FixedMenuGroup,
  FixedMenuItem,
  LinkTarget,
  MenuContextValue,
  MenuGroupConfig,
  MenuNode,
  MenuPermissionFilter,
  MenuProviderProps,
  NavigationGroup,
  NavigationItem,
  RouteMatcher,
  RouteMatcherProviderProps,
  UseActiveMenuItemOptions,
} from "./menu";

// File attachment API factory (builds a FileFieldApi for the standard
// per-module endpoints from a FileFieldSource address) + host transport
export { createFileFieldApi } from "./fields/file-attachment";
export type {
  AttachmentRecord,
  AttachmentUploadTicket,
  AttachmentDownloadTicket,
  FileFieldApi,
  FileFieldSource,
} from "./fields/file-attachment";
export {
  configureAttachmentTransport,
  getAttachmentTransport,
} from "./fields/file-attachment";
// What a file's row says, for a part that states a stored file outside a field (a record's file)
export { shownDescription, uploadCaption } from "./fields/file-attachment";
export type { UploadCaption } from "./fields/file-attachment";
// Saving bytes the client holds (an export, a report) as a file
export { saveBlob } from "./fields/file-attachment/download-attachment";
// The name a stored file is saved under, and the bytes of an answer that carry theirs
export { namedBlobOf, savedFileName } from "./fields/file-attachment/file-name";
export type { AttachmentTransport } from "./fields/file-attachment";

// App-level config provider (host-injected queries; reserved `filePolicy` key
// feeds FileField/ImageField defaults via precedence Y)
export { createAppConfig, useFilePolicy } from "./config";
export type { RemoteConfigQueryDef } from "./config";

// Color theme registry (pure data) — drives a host theme picker. Token
// values ship in theme.css / theme/presets/*.css; this only enumerates them.
export { THEMES } from "./theme/manifest";
export type { ColorTheme } from "./theme/manifest";

// ── Entity pickers, forced lists and the server error store ──
export { createEntityFacet } from "./crud/entity/entity-facet";
export type { EntityFacet, EntityFacetConfig } from "./crud/entity/entity-facet";
export { createEntityOptions, shortEntityId } from "./crud/entity/entity-options";
export type { EntityOption, EntityOptionsConfig } from "./crud/entity/entity-options";
export { createEntitySearch } from "./crud/entity/entity-search";
export type { EntitySearch, EntitySearchConfig } from "./crud/entity/entity-search";
export { optionsUnread } from "./crud/entity/options-read";
export type { OptionsUnread } from "./crud/entity/options-read";
export { adaptForcedList, filtersOutsideForced, forcedScope, pendingForced, withForced } from "./crud/entity/forced-list";
export type { UnderForced } from "./crud/entity/forced-list";
export { dismissAllErrors, dismissError, dispatchError, useErrorStore } from "./hooks/error-store";
