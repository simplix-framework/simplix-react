import { useTranslation } from "@simplix-react/i18n/react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import type { OptionsUnread } from "../../crud/entity/options-read";
import type { CommonFieldProps } from "../../crud/shared/types";
import type { TreeConfig } from "../../crud/tree/tree-types";
import { filterTreeWithAncestors, getDescendantIds } from "../../crud/tree/tree-utils";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { Stack } from "../../primitives";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import { fieldClearButtonStyle } from "../shared/field-parts.style";
import { comboboxPanelStyle, comboboxSearchStyle, comboboxStatusStyle } from "./combobox-field.style";
import { FieldWrapper } from "../shared/field-wrapper";
import { SearchedListStatus } from "../../base/inputs/searched-list-status";
import { OptionsFailure } from "./options-failure";
import { SelectFieldTrigger } from "../shared/select-field-trigger";
import {
  treeSelectCheckEndStyle,
  treeSelectCheckStyle,
  treeSelectChooseStyle,
  treeSelectIconStyle,
  treeSelectRowStyle,
  treeSelectToggleStyle,
  treeSelectValueStyle,
} from "./tree-select-field.style";
import { TreeNodeName } from "./tree-node-name";
import { isBranchNode, soleRootId, treePickCount, type TreeNodeRules } from "./tree-node-rules";
import { focusSearchUnlessTouch } from "./popover-search-focus";
import { treeKeyDown, treeRowAttributes } from "./tree-keys";

// ── Icons ──

function ChevronRightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M2 4.5C2 3.67 2.67 3 3.5 3H6l1.5 1.5H12.5C13.33 4.5 14 5.17 14 6V11.5C14 12.33 13.33 13 12.5 13H3.5C2.67 13 2 12.33 2 11.5V4.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden="true" {...slotAttributes(treeSelectCheckStyle, {})}>
      <path d="M13 5L6.5 11.5L3 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" className="h-3 w-3" aria-hidden="true">
      <path
        d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}

// ── Recursive tree item ──

interface TreeSelectItemProps<T> {
  item: T;
  depth: number;
  idField: string;
  childrenField: string;
  getDisplayName: (item: T) => string | ReactNode;
  rules: TreeNodeRules<T>;
  /** The tooltip of a folder with nothing to open or pick. */
  emptyTip: string;
  /** The name of the button that opens a branch, and of the one that closes it. */
  expandLabel: string;
  collapseLabel: string;
  disabledIds: Set<string>;
  selectedId: string | null;
  expandedIds: Set<string>;
  /** Whether the node's own name holds the search text; false while nothing is searched. */
  named: (item: T) => boolean;
  /** Whether something is typed, so that the rows are what was found. */
  searching: boolean;
  onSelect: (id: string) => void;
  onToggleExpand: (id: string) => void;
}

/** The icon of a node: the rule's when it gives one, else the built-in folder. */
function NodeIcon<T>({ item, rules }: { item: T; rules: TreeNodeRules<T> }) {
  const icon = rules.getIcon?.(item);
  if (icon == null) return <FolderIcon />;
  return <span {...slotAttributes(treeSelectIconStyle, {})}>{icon}</span>;
}

function TreeSelectItem<T>({
  item,
  depth,
  idField,
  childrenField,
  getDisplayName,
  rules,
  emptyTip,
  expandLabel,
  collapseLabel,
  disabledIds,
  selectedId,
  expandedIds,
  named,
  searching,
  onSelect,
  onToggleExpand,
}: TreeSelectItemProps<T>) {
  const id = String((item as Record<string, unknown>)[idField]);
  const children = ((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? [];
  const hasChildren = children.length > 0;
  const isExpanded = expandedIds.has(id);
  const reason = rules.getDisabledReason?.(item);
  const isDisabled = disabledIds.has(id) || reason !== undefined;
  // A node that cannot be picked (a folder of a mixed tree) opens and closes on its name.
  const selectable = rules.isSelectable?.(item) ?? true;
  // A node that only opens but has nothing under it (a department with no staff) reads as shut,
  // so it never looks like a control that does nothing.
  const shut = !selectable && !hasChildren && !isDisabled;
  // Why this one cannot be picked is said beside its name; that a folder holds nothing is its tooltip.
  const tip = reason || (shut && isBranchNode(item, childrenField, rules) ? emptyTip : undefined);
  const isSelected = selectedId === id;

  return (
    <>
      {/* Expanding a branch and choosing it are two different acts, so they are two sibling
          controls inside the row rather than one nested in the other — a control inside a control
          leaves the keyboard and assistive technology to guess which of the two a press belongs
          to, and the guesses disagree. */}
      <span
        className="flex w-full items-center"
        title={reason ? undefined : tip}
        {...slotAttributes(treeSelectRowStyle, {
          selected: isSelected,
          hoverable: !isSelected && !isDisabled && !shut,
          disabled: isDisabled || shut,
          dim: reason ? "muted" : isDisabled || shut ? "faint" : "none",
        })}
        {...treeRowAttributes(depth, hasChildren ? (isExpanded ? "open" : "closed") : undefined, !selectable || isDisabled ? undefined : named(item) ? "match" : "yes")}
      >
        <span className="shrink-0" style={{ width: depth * 16 }} />
        <button
          type="button"
          // The left and right arrows of the row open and close it, so Tab passes over it.
          tabIndex={-1}
          data-tree-toggle=""
          aria-label={hasChildren ? (isExpanded ? collapseLabel : expandLabel) : undefined}
          className={cn(
            "inline-flex h-4 w-4 shrink-0 items-center justify-center",
            !hasChildren && "invisible",
          )}
          {...slotAttributes(treeSelectToggleStyle, { branch: hasChildren })}
          onClick={() => {
            if (hasChildren) onToggleExpand(id);
          }}
        >
          {hasChildren ? (isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />) : null}
        </button>
        <button
          type="button"
          disabled={isDisabled}
          aria-disabled={shut || undefined}
          aria-description={tip}
          aria-expanded={!selectable && hasChildren ? isExpanded : undefined}
          aria-current={isSelected || undefined}
          onClick={() => {
            if (isDisabled) return;
            if (selectable) onSelect(id);
            // A press on the name of an organization folds nothing away that a search has found; its arrow does.
            else if (hasChildren && !(searching && isExpanded)) onToggleExpand(id);
          }}
          className={cn("flex min-w-0 flex-1 items-center", isDisabled && "cursor-not-allowed")}
          {...slotAttributes(treeSelectChooseStyle, {})}
        >
          <NodeIcon item={item} rules={rules} />
          <TreeNodeName name={getDisplayName(item)} reason={reason} />
          {isSelected && (
            <span className="shrink-0" {...slotAttributes(treeSelectCheckEndStyle, {})}><CheckIcon /></span>
          )}
        </button>
      </span>
      {hasChildren && isExpanded && children.map((child) => (
        <TreeSelectItem
          key={String((child as Record<string, unknown>)[idField])}
          item={child}
          depth={depth + 1}
          idField={idField}
          childrenField={childrenField}
          getDisplayName={getDisplayName}
          rules={rules}
          emptyTip={emptyTip}
          expandLabel={expandLabel}
          collapseLabel={collapseLabel}
          disabledIds={disabledIds}
          selectedId={selectedId}
          expandedIds={expandedIds}
          named={named}
          searching={searching}
          onSelect={onSelect}
          onToggleExpand={onToggleExpand}
        />
      ))}
    </>
  );
}

// ── TreeSelectField ──

export interface TreeSelectFieldProps<T> extends CommonFieldProps, TreeNodeRules<T> {
  value: string | null;
  onChange: (value: string | null) => void;
  /**
   * The nodes to pick from. A tree with one root opens with that root expanded, since nothing
   * under it can be picked until it is opened; a tree of several roots stands closed.
   */
  treeData: T[];
  isLoading?: boolean;
  /**
   * Why the nodes could not be read (`optionsUnread`), as on `ComboboxField`. `denied` closes the
   * field and says under it that this account may not read the list; `failed` says so in the open
   * list, with a retry where `onRetry` is given. Neither is drawn as "no results", and a value whose
   * node is not there is not told as its id meanwhile.
   */
  unread?: OptionsUnread;
  onRetry?: () => void;
  /**
   * What the open tree says where nothing was found, in place of the package's `list.noResults`: a
   * list that holds some of the records a reader knows says here which ones, or a name that is
   * missing reads as misspelled.
   */
  emptyMessage?: string;
  config?: Pick<TreeConfig<T>, "idField" | "childrenField">;
  getDisplayName?: (item: T) => string | ReactNode;
  disabledItemId?: string;
  /**
   * What the closed field reads while nothing is picked. It defaults to the package's
   * `field.selectOption` ("Select..."), the prompt a closed combobox shows, since a closed field
   * is pressed to pick and not to search: pass the sentence that says what is picked here. The
   * search box of the open tree reads `tree.searchPlaceholder`.
   */
  placeholder?: string;
}

export function TreeSelectField<T>({
  value,
  onChange,
  treeData,
  isLoading,
  unread,
  onRetry,
  emptyMessage,
  config,
  getDisplayName: getDisplayNameProp,
  disabledItemId,
  placeholder,
  getIcon,
  isBranch,
  isSelectable,
  getDisabledReason,
  label,
  labelKey,
  error,
  description,
  required,
  disabled: disabledProp,
  warning,
  className,
  ...variantProps
}: TreeSelectFieldProps<T>) {
  const { Input, Popover, PopoverContent } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  // A list this account may not read opens nothing: there is no search to offer.
  const disabled = disabledProp || unread === "denied";
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const idField = (config?.idField ?? "id") as string;
  const childrenField = (config?.childrenField ?? "children") as string;

  const getDisplayName = useMemo(
    () => getDisplayNameProp ?? ((item: T) => String((item as Record<string, unknown>).name ?? (item as Record<string, unknown>)[idField])),
    [getDisplayNameProp, idField],
  );

  const rules = useMemo<TreeNodeRules<T>>(
    () => ({ getIcon, isBranch, isSelectable, getDisabledReason }),
    [getIcon, isBranch, isSelectable, getDisabledReason],
  );

  const disabledIds = useMemo(() => {
    if (!disabledItemId) return new Set<string>();
    const descendants = getDescendantIds(
      treeData,
      disabledItemId,
      { idField: idField as keyof T & string, childrenField: childrenField as keyof T & string },
    );
    descendants.add(disabledItemId);
    return descendants;
  }, [treeData, disabledItemId, idField, childrenField]);

  const selectedItem = useMemo(() => {
    if (!value) return null;
    function find(items: T[]): T | null {
      for (const item of items) {
        if (String((item as Record<string, unknown>)[idField]) === value) {
          return item;
        }
        const children = ((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? [];
        if (children.length > 0) {
          const found = find(children);
          if (found) return found;
        }
      }
      return null;
    }
    return find(treeData);
  }, [value, treeData, idField, childrenField]);
  // A stored value whose node is not here is told as its id only once the tree was read: before that nobody can name it.
  const unnamed = isLoading ? t("common.loading") : unread === "failed" ? t("field.optionsFailed") : unread === "denied" ? "" : undefined;
  const selectedLabel = selectedItem ? getDisplayName(selectedItem) : (unnamed ?? value ?? "");
  const selectedIcon = selectedItem ? getIcon?.(selectedItem) : undefined;

  const named = useCallback(
    (item: T) => search.trim() !== "" && String(getDisplayName(item) ?? "").toLowerCase().includes(search.trim().toLowerCase()),
    [search, getDisplayName],
  );

  const filteredData = useMemo(() => {
    if (!search.trim()) return treeData;
    return filterTreeWithAncestors(
      treeData,
      named,
      { idField: idField as keyof T & string, childrenField: childrenField as keyof T & string },
      // A search that names a folder shows what is in it: the people of an organization.
      { withDescendants: true },
    );
  }, [treeData, search, named, idField, childrenField]);
  const foundCount = useMemo(() => treePickCount(filteredData, childrenField, rules), [filteredData, childrenField, rules]);

  // A tree with one root shows nothing to pick until that root is opened, so it starts open; over
  // several roots the tree stands closed and the reader chooses which to open.
  const openRootId = useMemo(() => soleRootId(treeData, idField, childrenField) ?? "", [treeData, idField, childrenField]);
  const searching = search.trim() !== "";
  // Told apart by its ids and not by the array: a form hands over a new array at every render, and
  // the branches the reader had opened were closed by each of them.
  const foundKey = useMemo(() => {
    if (!searching) return "";
    const ids: string[] = [];
    const collectIds = (items: T[]) => {
      for (const item of items) {
        ids.push(String((item as Record<string, unknown>)[idField]));
        collectIds(((item as Record<string, unknown>)[childrenField] as T[] | undefined) ?? []);
      }
    };
    collectIds(filteredData);
    return ids.join("\u0000");
  }, [searching, filteredData, idField, childrenField]);

  useEffect(() => {
    if (searching) setExpandedIds(new Set(foundKey.split("\u0000")));
    else setExpandedIds(new Set(openRootId ? [openRootId] : []));
  }, [searching, foundKey, openRootId]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelect = useCallback(
    (id: string) => {
      onChange(id);
      setOpen(false);
      setSearch("");
    },
    [onChange],
  );

  const handleClear = useCallback(() => {
    onChange(null);
    setSearch("");
  }, [onChange]);

  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      error={error}
      warning={unread === "denied" ? t("field.optionsDenied") : warning}
      description={description}
      required={required}
      disabled={disabled}
      className={className}
      {...variantProps}
    >
      {({ id, labelId, describedBy }) => (
        <Popover open={open} onOpenChange={(v) => { if (disabled) return; setOpen(v); }}>
          <SelectFieldTrigger
            id={id}
            labelId={labelId}
            describedBy={describedBy}
            open={open}
            disabled={disabled}
            error={error}
            clearAction={
              value && !disabled ? (
                <button
                  type="button"
                  onClick={handleClear}
                  className="flex h-5 w-5 shrink-0 items-center justify-center"
                  {...slotAttributes(fieldClearButtonStyle, {})}
                  aria-label={label ? t("filter.clearField", { label }) : t("field.clearSelection")}
                >
                  <ClearIcon />
                </button>
              ) : undefined
            }
          >
            {selectedIcon != null ? <span {...slotAttributes(treeSelectIconStyle, {})}>{selectedIcon}</span> : null}
            <span
              className="flex-1 truncate"
              {...slotAttributes(treeSelectValueStyle, { empty: !value || (!selectedItem && unnamed !== undefined) })}
            >
              {value ? selectedLabel : (placeholder ?? t("field.selectOption"))}
            </span>
          </SelectFieldTrigger>
          <PopoverContent
            flush
            className="w-[var(--radix-popover-trigger-width)]"
            align="start"
            aria-label={label || t("field.optionList")}
            onOpenAutoFocus={focusSearchUnlessTouch}
          >
            <Stack gap="none" onKeyDown={treeKeyDown} {...partAttributes(comboboxPanelStyle, {})}>
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("tree.searchPlaceholder")}
                aria-label={label ? t("field.searchIn", { label }) : t("tree.searchPlaceholder")}
                {...partAttributes(comboboxSearchStyle, {})}
              />
              <div className="max-h-60 overflow-y-auto">
                {isLoading ? (
                  <p {...slotAttributes(comboboxStatusStyle, { kind: "empty" })}>
                    {t("common.loading")}
                  </p>
                ) : filteredData.length === 0 ? (
                  unread === undefined ? (
                    <p {...slotAttributes(comboboxStatusStyle, { kind: "empty" })}>
                      {emptyMessage ?? t("list.noResults")}
                    </p>
                  ) : null
                ) : (
                  filteredData.map((item) => (
                    <TreeSelectItem
                      key={String((item as Record<string, unknown>)[idField])}
                      item={item}
                      depth={0}
                      idField={idField}
                      childrenField={childrenField}
                      getDisplayName={getDisplayName}
                      rules={rules}
                      emptyTip={t("tree.nothingToPick")}
                      expandLabel={t("tree.expand")}
                      collapseLabel={t("tree.collapse")}
                      disabledIds={disabledIds}
                      selectedId={value}
                      expandedIds={expandedIds}
                      named={named}
                      searching={searching}
                      onSelect={handleSelect}
                      onToggleExpand={toggleExpand}
                    />
                  ))
                )}
              </div>
              <SearchedListStatus query={search} count={foundCount} none={emptyMessage ?? t("list.noResults")} unanswered={isLoading || unread !== undefined} />
              {!isLoading && unread === "failed" ? <OptionsFailure onRetry={onRetry} /> : null}
            </Stack>
          </PopoverContent>
        </Popover>
      )}
    </FieldWrapper>
  );
}
