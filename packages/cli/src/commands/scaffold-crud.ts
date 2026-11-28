import { readFile, readdir } from "node:fs/promises";
import { storyFileFor } from "../utils/story-file.js";
import { findModulePaths, moduleDirOf, modulePathOf, ModulePathError, parseModulePath, type ModulePath } from "../utils/module-path.js";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

import { Command } from "commander";
import ora from "ora";

import { cycleThrough, readPackageGraph, type PackageGraph } from "../checks/package-cycles.js";
import { ConfigLoadError } from "../config/config-load-error.js";
import { findCrudConfigForEntity } from "../config/crud-config-loader.js";
import { loadConfig } from "../config/config-loader.js";
import { chooseDefaultSort, withSortKeyShown, type DefaultSortInput } from "../meta/default-sort.js";
import type { MetaHolderSource } from "../meta/scaffold-source.js";
import { withUnmaskedFlagged } from "../meta/personal-data.js";
import { figureTilesOf, withTileFilters } from "../meta/figure-tiles.js";
import { assertOutputDirs } from "../config/output-dirs.js";
import { reportConfigError } from "../config/report-config-error.js";
import {
  crudPageTemplate,
  hubPageTemplate,
  pageIndexTemplate,
  treeCrudPageTemplate,
} from "../templates/ui/index.js";
import type { EntityField, ExtractedEntity, OpenAPISnapshot, QueryParam } from "../openapi/types.js";
import { toEntityName, toKebabCase, toPascalCase } from "../utils/case.js";
import { appFor, templatesFor, templatesOption } from "../utils/app-config.js";
import { noteKeptRender, pathExists, readJsonFile, writeFileWithDir, requireProjectRoot } from "../utils/fs.js";
import {
  GENERATED_PAGE_MARKER,
  resolveKitPackageDir,
  stampFingerprint,
  writeGenerated,
  loadProjectTemplates,
  PAGE_BLOCKS_TEMPLATE,
  STORY_TEMPLATE,
  templateFor,
  type ProjectTemplates,
} from "../utils/project-templates.js";
import { log } from "../utils/logger.js";
import { writeStampedGenerated } from "../utils/generated-merge.js";
import { fixtureRows } from "../utils/story-fixtures.js";
import { formFieldsOf, verbOnlyCreateDefaultsOf } from "../utils/form-fields.js";
import { scaffoldRoles } from "../utils/scaffold-roles.js";
import { renderWidgetBlocks, renderWidgetFiles } from "./scaffold-widgets.js";
import { renderTemplate } from "../utils/template.js";
import { pageKindBlocksTemplate } from "../templates/page-kinds/index.js";
import { runAfterGenerate } from "../utils/generated-after.js";
import { logSubjectWrite, writeRoute } from "../utils/route-files.js";
import { depVersion } from "../versions.js";

// ── Zod type to component mapping ──

/** A reference whose target a sibling field picks: that field, and the peek each of its values opens. */
export interface ReferenceKinds {
  readonly field: string;
  readonly kinds: ReadonlyArray<{ readonly value: string; readonly peekKind: string }>;
}

export interface FieldInfo {
  name: string;
  capitalizedName: string;
  label: string;
  tsType: string;
  formComponent: string;
  inputType: string;
  component: string;
  options: string[];
  defaultValue: string;
  isForeignKey: boolean;
  fkEntityField: string | null;
  isSystemField: boolean;
  isI18nPair: boolean;
  baseFieldName: string | null;
  /** Mandated list-column category, assigned by orderAndCategorizeFields. */
  category?: ColumnCategory;
  /** Whether the field should be hidden by default in scaffolded lists/trees. */
  hideInList?: boolean;
  /**
   * Enum the field's values belong to, taken from the list row type's declared type. Present
   * only on enum fields the row type declares; a badge without it shows the raw constant.
   */
  enumTypeName?: string;
  /**
   * Whether the backend can order a list by this field, as `@SearchableField(sortable)` states.
   *
   * Absent means nothing states it — an OpenAPI document carries no such flag — and the column
   * goes on offering the sort it has always offered. `false` is a statement: the column offers
   * none, because a sort the backend does not implement moves the arrow and leaves the rows.
   */
  sortable?: boolean;
  /**
   * Locale → the field the backend orders this one by in that language (`searchable.sortAlias`):
   * a translated name the server cannot sort directly is sorted through its per-language key.
   */
  sortAlias?: Record<string, string>;
  /** `CrudList.Column`'s `format`, for a field SimpliX Meta types as a moment, a day or a time. */
  columnFormat?: "date" | "datetime" | "time";
  /** `CrudList.Column`'s `display`, for a field whose rendering SimpliX Meta settles. */
  columnDisplay?: "boolean";
  /**
   * What the contract says the field is, for a template that draws and edits by kind: `enum`,
   * `boolean`, `date`, `instant`, `time`, `number`, `reference`, `longText`, `email` or `text`.
   * Set by {@link withContractKinds} from the fields above.
   */
  contractKind?: string;
  /** For a `reference`: the peek kind it opens, the referenced entity's name. */
  peekKind?: string;
  /** For a `reference` by kind: the field whose value picks the peek, and the peek each value opens. */
  peekKinds?: ReferenceKinds;
  /** For a `reference`: the field beside it that carries the referenced record's name. */
  nameField?: string;
  /** The field is a reference's name, drawn by that reference rather than on its own. */
  isReferenceName?: boolean;
  /** One of the audit stamps or the soft-delete flag, which a generated screen never draws (they are the record's metadata). */
  isAuditField?: boolean;
  /** The record also carries a masked form of this field (`scaffold.maskedSuffix`); a generated screen draws the masked one only. */
  isUnmasked?: boolean;
  /** For a key whose record arrives nested beside it: the path to that record's name (`position.name`). */
  referenceNamePath?: string;
  /** For such a key: the peek kind the nested record's type names. */
  referencePeekKind?: string;
  /**
   * How `referenceNamePath` was settled: `declared` when SimpliX Meta names the field (the key's
   * `reference.nameField`, else the referenced entity's `nameFields`), `inferred` when it was
   * guessed from the nested type's field names, which a serializer may not write out.
   */
  referenceNameSource?: "declared" | "inferred";
  /** For a key SimpliX Meta states as a reference by kind: the kind field and the peek of each served kind. */
  referenceKinds?: ReferenceKinds;
  /**
   * SimpliX Meta declares the field as a reference (`reference.entity` or `reference.kindField`):
   * it is drawn as one whether or not anything names its record, and never by the `…Id` name guess.
   */
  referenceDeclared?: boolean;
  /**
   * For a reference: the field of the same record that carries the referenced record's name
   * (`actorName` beside `actorUserId`), as SimpliX Meta's `reference.nameField` states it or as
   * the scaffold paired it (`referenceNameSource`).
   */
  referenceNameField?: string;
  /** The record's own identifier, which a list leaves out and a detail draws with a copy control. */
  isIdentifier?: boolean;
  /** A code the reader types or compares (SimpliX Meta's `format: "code"`), drawn in the monospaced face. */
  isCode?: boolean;
  /** An amount of money (SimpliX Meta's `format: "money"`): its currency and the decimal places its stored whole number carries. */
  money?: { currency: string; scale: number };
  /** A value the client writes and no response returns (SimpliX Meta's `format: "secret"`), such as a provider key. */
  secret?: boolean;
  /**
   * A figure SimpliX Meta's `format` names (`credits`, `bytes`, `duration` on a number, `excerpt` on
   * a text), which the kit draws by that kind rather than as a plain number or text.
   */
  figureKind?: "credits" | "bytes" | "duration" | "excerpt";
  /** A credit amount SimpliX Meta marks `signedCredits`: a ledger amount, drawn as a signed credit or debit. */
  signed?: boolean;
  /**
   * The status tone each value is drawn in, as SimpliX Meta declares it: an enum's value tones, or
   * a boolean's `"true"` / `"false"` tones. Values left out are drawn neutral.
   */
  tones?: Record<string, string>;
  /** A key that is not a reference with a name, which no generated screen draws. */
  isOpaqueId?: boolean;
  /** The referenced field SimpliX Meta's `reference.idField` names, for a key the contract names as a reference. */
  referenceMatch?: string;
  /** For a reference matched on another field of the target than its identifier: that field. */
  peekBy?: string;
  /** The value a new record starts the field with, as a TypeScript literal (SimpliX Meta's `defaultValue`). */
  defaultLiteral?: string;
  /**
   * Only a verb of the entity moves the value (SimpliX Meta's `verbOnly`): the list and the detail
   * draw it, the form leaves it out, a create sends its default and an edit the stored value.
   */
  verbOnly?: boolean;
  /** The longest value the contract allows (`@Size(max)`), where it states one. */
  maxLength?: number;
  /** Whether the DTO the field was read from requires it (`@NotNull`), as SimpliX Meta states. */
  required?: boolean;
}

/**
 * The fields a generated list draws as columns, by name in arrival order: every list field but the
 * ones no generated screen draws (a reference's name, an audit stamp, the unmasked twin of a masked
 * field, an opaque key, a field the list leaves to its reference, the record's own identifier).
 * The list template's field table skips the same ones.
 */
export function columnsOf(fields: readonly FieldInfo[]): string[] {
  return fields
    .filter((f) => !f.isReferenceName && !f.isAuditField && !f.isUnmasked && !f.isOpaqueId && !f.hideInList && !f.isIdentifier)
    .map((f) => f.name);
}

/** The stamps and the soft-delete flag every record carries and no generated field draws. */
export const AUDIT_FIELDS = ["createdBy", "createdAt", "updatedBy", "updatedAt", "deleted", "deletedAt", "deletedTimestamp"];

/** A filter a generated list offers, in the kit's terms, from a searchable field SimpliX Meta declares. */
export interface ContractFilterInfo {
  kind: "choice" | "toggle" | "dateRange" | "number" | "reference" | "text";
  field: string;
  /** For a text: the operators the endpoint accepts on the field, as the search DTO states them, first one the default. */
  operators?: string[];
  enumTypeName?: string;
  options?: string[];
  /** For a period: whether the field is a calendar day rather than a moment. */
  dateOnly?: boolean;
  /** For a number that is an amount of money: its currency and scale, so the filter takes currency units. */
  money?: { currency: string; scale: number };
}

/**
 * The filters over a key of another record, for each entity the project names a facet hook for
 * (`scaffold.referencePickers[kind].facet`): the list is filtered by that record's name, never by
 * its id. A searchable key is the filters the list's search DTO states for it, whatever their
 * component.
 */
export function referenceFiltersOf(
  filters: readonly FilterFieldInfo[],
  fields: readonly FieldInfo[],
  configured: Readonly<Record<string, { readonly hook?: string; readonly from?: string; readonly facet?: string; readonly facetFor?: string }>> | undefined,
): ContractFilterInfo[] {
  if (!configured) return [];
  const seen = new Set<string>();
  const out: ContractFilterInfo[] = [];
  for (const filter of filters) {
    if (seen.has(filter.field)) continue;
    const kind = fields.find((f) => f.name === filter.field)?.referencePeekKind;
    if (kind === undefined || (configured[kind]?.facet === undefined && configured[kind]?.facetFor === undefined)) continue;
    seen.add(filter.field);
    out.push({ kind: "reference", field: filter.field });
  }
  return out;
}

/** The facet hooks a list calls, one per reference filter, as the project names them. */
export interface ListFacet {
  readonly field: string;
  /** The hook the list calls: the project's own, or the one the list declares from `factory`. */
  readonly hook: string;
  /**
   * The factory the list calls once, at module scope, with the filtered column, so the facet
   * resolves a picked record by that column (`createUserFacet("ownerUserId")`).
   */
  readonly factory?: string;
  readonly from: string;
}

/**
 * The facet each reference filter reads. A facet keys the records it has picked on one column of
 * the filtered list, so a project naming a factory (`facetFor`) gets one facet per filtered column;
 * one naming a fixed hook (`facet`) gets that hook for every column, which resolves a picked record
 * only on the column the hook was made for.
 */
export function facetsOf(
  filters: readonly ContractFilterInfo[],
  fields: readonly FieldInfo[],
  configured: Readonly<Record<string, { readonly hook: string; readonly from: string; readonly facet?: string; readonly facetFor?: string }>> | undefined,
): ListFacet[] {
  const out: ListFacet[] = [];
  for (const filter of filters) {
    if (filter.kind !== "reference") continue;
    const kind = fields.find((f) => f.name === filter.field)?.referencePeekKind;
    const picker = kind === undefined ? undefined : configured?.[kind];
    if (picker?.facetFor) {
      const hook = `use${filter.field.charAt(0).toUpperCase()}${filter.field.slice(1)}Facet`;
      out.push({ field: filter.field, hook, factory: picker.facetFor, from: picker.from });
    } else if (picker?.facet) {
      out.push({ field: filter.field, hook: picker.facet, from: picker.from });
    }
  }
  return out;
}

/** The imports a list's facets need: the factory a declared facet is made by, else the project's hook. */
export function facetImportsOf(facets: readonly ListFacet[]): { from: string; hooks: string }[] {
  return pickerImportsOf(facets.map((one) => ({ field: one.field, hook: one.factory ?? one.hook, from: one.from })));
}

const FILTER_KIND: Record<string, ContractFilterInfo["kind"]> = {
  FacetedFilter: "choice",
  ToggleFilter: "toggle",
  DateRangeFilter: "dateRange",
  NumberFilter: "number",
};

/**
 * The searchable fields as the kit's list filters: an enum as a choice, a boolean as a toggle, a
 * moment or a day as a period, a number as a number. One per field, in the order they arrive.
 * The audit stamp named by `keep` (the list's default sort) is offered like any other field.
 */
export function contractFiltersOf(filters: readonly FilterFieldInfo[], fields: readonly FieldInfo[], keep?: string): ContractFilterInfo[] {
  const seen = new Set<string>();
  const out: ContractFilterInfo[] = [];
  for (const filter of filters) {
    const kind = FILTER_KIND[filter.component];
    // The audit stamps and the soft-delete flag are not what an operator searches by, except the
    // stamp the list opens sorted by (`keep`): a log is read by when its rows were written.
    if (!kind || seen.has(filter.field) || (AUDIT_FIELDS.includes(filter.field) && filter.field !== keep)) continue;
    if (kind === "choice" && !(filter.options && filter.options.length > 0)) continue;
    seen.add(filter.field);
    const one: ContractFilterInfo = { kind, field: filter.field };
    const enumTypeName = fields.find((f) => f.name === filter.field)?.enumTypeName;
    if (enumTypeName) one.enumTypeName = enumTypeName;
    if (kind === "choice") one.options = [...(filter.options ?? [])];
    if (kind === "dateRange") one.dateOnly = fields.find((f) => f.name === filter.field)?.columnFormat === "date";
    const money = fields.find((f) => f.name === filter.field)?.money;
    if (kind === "number" && money) one.money = { ...money };
    out.push(one);
  }
  return out;
}

/**
 * The text filters a design names, in the order it names them: a text the reader types a part of
 * (a provider, a plan code). The generator leaves text fields to the keyword search, so a screen
 * whose question is asked by one of them says so (`--text-filter`). A name that is not a
 * searchable text field of the entity is refused rather than dropped, since a filter the design
 * asked for and the list does not offer is a gap nobody would see.
 *
 * @param filters the searchable fields of the entity's list route
 * @param named the field names the design's filters name as text
 * @param entity the entity, for the message
 */
export function textContractFiltersOf(filters: readonly FilterFieldInfo[], named: readonly string[], entity: string): ContractFilterInfo[] {
  const out: ContractFilterInfo[] = [];
  const seen = new Set<string>();
  for (const name of named) {
    if (seen.has(name)) continue;
    seen.add(name);
    const filter = filters.find((candidate) => candidate.component === "TextFilter" && candidate.field === name);
    if (!filter) {
      const offered = filters.filter((candidate) => candidate.component === "TextFilter").map((candidate) => candidate.field);
      throw new Error(`--text-filter names "${name}", which is not a searchable text field of ${entity} (text fields: ${offered.length > 0 ? offered.join(", ") : "none"})`);
    }
    const one: ContractFilterInfo = { kind: "text", field: name };
    if (filter.textOperators && filter.textOperators.length > 0) one.operators = [...filter.textOperators];
    out.push(one);
  }
  return out;
}

/** The names a `--text-filter` value carries: comma separated, blanks dropped. */
export function textFilterNames(value: string | undefined): string[] {
  return (value ?? "").split(",").map((name) => name.trim()).filter((name) => name !== "");
}

/** The contract kind one field is drawn and edited by, read from what codegen already settled. */
export function contractKindOf(field: FieldInfo): string {
  if (field.isForeignKey) return "reference";
  // The map half of an i18n pair: one text per content language, beside the plain field it fills.
  if (field.baseFieldName && field.tsType === "Record<string, string>") return "i18nText";
  // A structured value (a map or an object) is drawn as JSON, never through `String()`.
  if (/^(Record<.*>|object|\{.*\})$/.test(field.tsType)) return "json";
  if (field.component === "Select" && field.options.length > 0) return "enum";
  if (field.columnDisplay === "boolean" || field.tsType === "boolean") return "boolean";
  if (field.columnFormat === "datetime") return "instant";
  if (field.columnFormat === "date") return "date";
  if (field.columnFormat === "time") return "time";
  if (field.secret && field.tsType === "string") return "secret";
  if (field.money && field.tsType === "number") return "money";
  if (field.figureKind) return field.figureKind;
  if (field.tsType === "number") return "number";
  if (field.formComponent === "TextareaField" || field.component === "Textarea") return "longText";
  if (field.inputType === "email") return "email";
  return "text";
}

/**
 * Stamps every field with its contract kind, and a reference with the peek it opens and the
 * sibling field that names its record (`<entity>Name`, or `<entity>DisplayName`), where one exists.
 */
/** The text length of a UUID key, the longest a key's value runs. */
const KEY_LENGTH = 36;

/** What the contract states beyond the fields themselves. */
export interface ContractKindOptions {
  /** Reference stem to peek kind, from `references.peeks` in the project's config. */
  readonly peeks?: Readonly<Record<string, string>>;
  /**
   * The fields SimpliX Meta states are keys of another record (its `holders`), which are keys
   * whatever their name or length.
   */
  readonly relationFields?: ReadonlySet<string>;
}

export function withContractKinds(
  input: readonly FieldInfo[],
  rowIdField?: string,
  options: ContractKindOptions = {},
): FieldInfo[] {
  const { peeks, relationFields } = options;
  // The record's own key ends in `Id` like a foreign key, but it names this record, never another:
  // read as a reference it would draw a peek at itself and swallow `<entity>Name` as its label.
  const fields = input.map((f) => (f.name === rowIdField && f.isForeignKey ? { ...f, isForeignKey: false, fkEntityField: null } : f));
  const names = new Set(fields.map((f) => f.name));
  // The fields a reference draws its name from, and the record nested under its stem. A declared
  // reference claims only the name it was settled with; an undeclared key also claims the siblings
  // its name would be guessed from.
  const referenceNames = new Set(
    fields.flatMap((f) => {
      if (!f.isForeignKey || !f.fkEntityField) return [];
      // The stem is the nested record only where a field of that name is not a text of its own.
      const nested = fields.find((one) => one.name === f.fkEntityField)?.tsType === "string" ? undefined : f.fkEntityField;
      const settled = [nested, f.referenceNameField, f.referenceNamePath?.split(".")[0]].filter((one): one is string => one !== undefined);
      return f.referenceDeclared ? settled : [...settled, f.fkEntityField, `${f.fkEntityField}Name`, `${f.fkEntityField}DisplayName`];
    }),
  );
  return fields.map((f) => {
    const stamped = stampContractKind(f, names, referenceNames, fields, peeks);
    const isIdentifier = f.name === rowIdField;
    // A key nobody reads (an attachment id, a list of role ids, an external key) says nothing on a
    // screen; the record's own identifier is drawn once, in its detail, with a copy control.
    // A key is a relation the contract states, or a value ending in `Id` whose length the contract
    // does not allow past a key's. One it allows longer (a provider's voice id, `@Size(max = 200)`)
    // is a value the operator types, and is text.
    const typedValue = f.maxLength !== undefined && f.maxLength > KEY_LENGTH;
    const isKey = relationFields?.has(f.name) === true || (/[a-z](Id|Ids)$/.test(f.name) && !typedValue);
    const isOpaqueId = !isIdentifier && stamped.contractKind !== "reference" && isKey;
    // A relation is hidden from lists while it is a bare key; one whose record carries the
    // referenced name is a reference column, drawn as that name with the peek it opens. A declared
    // reference nothing names is drawn by its id in a detail and left out of every list, a holder's
    // sub-list included: a column of ids is nothing a reader compares down the rows.
    const reference = stamped.contractKind === "reference";
    const hideInList = reference && stamped.nameField ? false : reference && stamped.referenceDeclared ? true : stamped.hideInList;
    return { ...stamped, isIdentifier, isOpaqueId, ...(hideInList !== undefined ? { hideInList } : {}) };
  });
}

function stampContractKind(
  f: FieldInfo,
  names: ReadonlySet<string>,
  referenceNames: ReadonlySet<string>,
  fields: readonly FieldInfo[],
  peeks?: Readonly<Record<string, string>>,
): FieldInfo {
  {
    const contractKind = contractKindOf(f);
    // A reference's name is drawn by the reference itself, so it is not a field of its own.
    const isReferenceName = referenceNames.has(f.name);
    const isAuditField = AUDIT_FIELDS.includes(f.name);
    if (contractKind !== "reference" || !f.fkEntityField) return { ...f, contractKind, isReferenceName, isAuditField };
    // A reference SimpliX Meta declares is one whether or not its record is named: one nothing names
    // is drawn by its id, still opening its peek. The name guess below is for a source that states no
    // references (an older Meta document, an OpenAPI one): there an `…Id` is a reference only where
    // the record also carries the referenced record's name; any other `…Id` (an external key, the
    // row's own id) is text.
    const settled = f.referenceNamePath ?? f.referenceNameField;
    const nameField =
      settled ??
      (f.referenceDeclared
        ? undefined
        : [`${f.fkEntityField}Name`, `${f.fkEntityField}DisplayName`, f.fkEntityField].find(
            (n) => names.has(n) && fields.find((one) => one.name === n)?.tsType === "string",
          ));
    if (!nameField && !f.referenceDeclared) return { ...f, contractKind: "text", isReferenceName, isAuditField };
    const named = nameField ? { nameField } : {};
    if (f.referenceKinds) {
      const peekKinds = { ...f.referenceKinds, kinds: f.referenceKinds.kinds.map((one) => ({ ...one, peekKind: peeks?.[one.peekKind] ?? one.peekKind })) };
      return { ...f, contractKind, peekKinds, ...named, isReferenceName, isAuditField };
    }
    return { ...f, contractKind, peekKind: peekKindOf(f, peeks), ...named, isReferenceName, isAuditField };
  }
}

/**
 * The peek a reference opens: the entity the contract names (mapped by an entry of `peeks` keyed by
 * that entity's camel-case name, where the app registers it under another kind), else the stem's
 * entry, else the stem itself.
 */
function peekKindOf(f: FieldInfo, peeks: Readonly<Record<string, string>> | undefined): string | undefined {
  if (f.referencePeekKind !== undefined) return peeks?.[f.referencePeekKind] ?? f.referencePeekKind;
  if (f.fkEntityField === null) return undefined;
  return peeks?.[f.fkEntityField] ?? f.fkEntityField;
}

/**
 * The stem entries of `references.peeks` a declared reference does not read although they name
 * another kind than the one it opens, one sentence each: the project registered its peek under the
 * stem's word, and the generated reference opens the entity's.
 */
export function unreadPeekEntriesOf(fields: readonly FieldInfo[], peeks: Readonly<Record<string, string>> | undefined): string[] {
  if (!peeks) return [];
  const out = new Set<string>();
  for (const f of fields) {
    if (!f.referenceDeclared || f.fkEntityField === null || f.contractKind !== "reference") continue;
    const stated = peeks[f.fkEntityField];
    const opened = f.peekKind ?? f.peekKinds?.kinds.map((one) => one.peekKind).join(", ");
    if (stated === undefined || opened === undefined || f.peekKind === stated || f.peekKinds?.kinds.some((one) => one.peekKind === stated)) continue;
    out.add(
      `"${f.name}" opens peek kind "${opened}", the entity SimpliX Meta declares it references; references.peeks maps its stem "${f.fkEntityField}" to "${stated}", which a declared reference does not read. ` +
        `Register the peek as "${opened}", or key the entry by the entity (\`${f.referencePeekKind ?? f.peekKinds?.kinds[0]?.peekKind}: "${stated}"\`).`,
    );
  }
  return [...out];
}

/**
 * The list row's fields, each taking the definition the request body states where it states one.
 * The row alone names a reference by its nested record, so the row's reading of a reference wins.
 */
/**
 * Each field with the length the request body states for it, where its own DTO states none: a
 * read DTO carries no `@Size`, and the length is what tells a typed value from a key.
 */
export function withStatedLengths(fields: readonly FieldInfo[], stated: ReadonlyMap<string, FieldInfo>): FieldInfo[] {
  return fields.map((f) => {
    const length = stated.get(f.name)?.maxLength;
    return f.maxLength === undefined && length !== undefined ? { ...f, maxLength: length } : f;
  });
}

export function projectRowFields(rowFields: readonly FieldInfo[], stated: ReadonlyMap<string, FieldInfo>): FieldInfo[] {
  return rowFields.map((f) => {
    const one = stated.get(f.name);
    if (!one) return f;
    if (!f.isForeignKey) return one;
    const out: FieldInfo = { ...one };
    for (const key of ROW_REFERENCE_KEYS) {
      if (f[key] !== undefined) (out as unknown as Record<string, unknown>)[key] = f[key];
    }
    return out;
  });
}

/** What a row's reading of a reference settles, which wins over the request body's reading of the same key. */
const ROW_REFERENCE_KEYS = [
  "isForeignKey",
  "fkEntityField",
  "referenceNamePath",
  "referenceNameSource",
  "referencePeekKind",
  "referenceKinds",
  "referenceMatch",
  "peekBy",
  "referenceDeclared",
  "referenceNameField",
] as const satisfies readonly (keyof FieldInfo)[];

/** The relation keys a SimpliX Meta source states, or `undefined` for a source that states none. */
export function relationsOf(source: { readonly relationFields?: readonly string[] } | null | undefined): ReadonlySet<string> | undefined {
  return source?.relationFields ? new Set(source.relationFields) : undefined;
}

/** What {@link holdersOf} reads beside the holders: where each lives and the project's settings. */
export interface HolderContextOptions {
  /** The package a holder entity's generated hooks are exported from, or null where none is found. */
  /** The package of a holder: the one of the domain SimpliX Meta names for it. */
  readonly packageOf: (entity: string, domain: string) => Promise<string | null>;
  readonly peeks?: ContractKindOptions["peeks"];
  readonly defaultSortFields?: DefaultSortInput["candidates"];
  readonly maskedSuffix?: string;
}

/**
 * Each entity whose records point back at the scaffolded one, as the template context of the
 * sub-list the detail draws for it: forced to the open record's key, with the holder's own row
 * fields drawn as its list draws them. A holder with no list route, or whose package is not
 * found, has no sub-list and is left out.
 */
export async function holdersOf(metaHolders: readonly MetaHolderSource[], options: HolderContextOptions) {
  const holders = [];
  for (const holder of metaHolders) {
    const holderList = holder.source.roles.list;
    const holderPackage = await options.packageOf(holder.entity, holder.source.domain);
    if (!holderList || !holderPackage) continue;
    const holderFields = withContractKinds(holder.source.rowFields ?? holder.source.fields, holder.source.rowIdField, { peeks: options.peeks, relationFields: relationsOf(holder.source) })
      // The key that points at the open record, and what the holder's own list leaves out of its
      // columns as a reference nothing names.
      .filter((f) => f.name !== holder.field && !(f.contractKind === "reference" && f.hideInList === true));
    const holderSort = chooseDefaultSort({ declared: holder.source.defaultSort, candidates: options.defaultSortFields, fields: holderFields, rowIdField: holder.source.rowIdField });
    holders.push({
      entity: holder.entity,
      EntityPascal: holder.entity.charAt(0).toUpperCase() + holder.entity.slice(1),
      key: `${holder.entity}By${holder.field.charAt(0).toUpperCase()}${holder.field.slice(1)}`,
      // The holder's key that points at the open record, which its tab leaves out of the columns.
      field: holder.field,
      hookList: `use${holderList.charAt(0).toUpperCase()}${holderList.slice(1)}`,
      // The holder's own list rule, so the tab asks only a reader the server will answer.
      accessList: `${holderList}Access`,
      packageName: holderPackage,
      filterKey: `${holder.field}.${holder.operator}`,
      // A holder that names this record by another field than its key (a voice code) is
      // forced to that field of the open record, not to its key.
      matchField: [...(holder.source.rowFields ?? []), ...holder.source.fields, ...(holder.source.detailFields ?? [])].find((f) => f.name === holder.field)?.peekBy,
      rowIdField: holder.source.rowIdField,
      fields: withUnmaskedFlagged(withSortKeyShown(holderFields, holderSort), options.maskedSuffix),
      // The order the holder's own list opens in, so its tab reads the same rows first.
      defaultSort: holderSort,
      // Whether the holder's list route takes a keyword search, which its tab's search box sends.
      hasKeywordSearch: holder.source.keywordSearch,
    });
  }
  return holders;
}

/** Where a holder's list columns come from: its widgets' column hook, the import that reaches it, and its key to this record. */
export interface HolderColumnsHook {
  readonly hook: string;
  readonly from: string;
  readonly field: string;
}

/**
 * The column hook each holder's own list exports, parallel to `holders` (`null` where the holder has
 * no generated list widget), so a detail's holder tab draws the holder's columns from the one place
 * its list draws them instead of a copied field table.
 *
 * <p>The holder's list is found as `src/widgets/<holder>/list.tsx` exporting `use<Holder>Columns` in
 * one of the project's modules. A holder in the open record's own module is imported from its
 * widget folder (`../<holder>`); one in another module from that module's widgets entry
 * (`<package>/widgets` where the package exports it, else the package).
 *
 * @param rootDir the project root
 * @param holders the holders the detail draws, each with its entity and its key to this record
 * @param ownModuleDir the module the detail is written into
 * @param groups the module groups the project declares
 * @returns one entry per holder, in the same order
 */
export async function holderColumnsHooksOf(
  rootDir: string,
  holders: readonly { readonly entity: string; readonly field: string }[],
  ownModuleDir: string | undefined,
  groups: readonly string[] | undefined,
): Promise<(HolderColumnsHook | null)[]> {
  const modules = (await findModulePaths(rootDir, groups)).map((path) => join(rootDir, "modules", ...path.split("/")));
  const found: (HolderColumnsHook | null)[] = [];
  for (const holder of holders) {
    const kebab = toKebabCase(holder.entity);
    const hook = `use${toPascalCase(holder.entity)}Columns`;
    let entry: HolderColumnsHook | null = null;
    for (const moduleDir of modules) {
      const list = join(moduleDir, "src", "widgets", kebab, "list.tsx");
      if (!(await pathExists(list))) continue;
      if (!new RegExp(`export\\s+function\\s+${hook}\\b`).test(await readFile(list, "utf-8"))) continue;
      if (ownModuleDir !== undefined && resolve(moduleDir) === resolve(ownModuleDir)) {
        entry = { hook, from: `../${kebab}`, field: holder.field };
        break;
      }
      const manifestPath = join(moduleDir, "package.json");
      if (!(await pathExists(manifestPath))) continue;
      const manifest = await readJsonFile<{ name?: string; exports?: Record<string, unknown> }>(manifestPath);
      if (!manifest.name) continue;
      const from = manifest.exports && "./widgets" in manifest.exports ? `${manifest.name}/widgets` : manifest.name;
      entry = { hook, from, field: holder.field };
      break;
    }
    found.push(entry);
  }
  return found;
}

/**
 * The holders a screen keeps once `scaffold.holders.<entity>.exclude` is applied: an entry names a
 * holding entity (every holder of it) or one holder as `<entity>.<field>`.
 *
 * @param holders the holders SimpliX Meta declares for the scaffolded entity
 * @param exclude the screen's exclusion list
 * @returns the holders kept, and each exclusion entry that matched no holder (a stale entry)
 */
export function excludeHolders<T extends { readonly entity: string; readonly field: string }>(
  holders: readonly T[],
  exclude: readonly string[] = [],
): { kept: T[]; unmatched: string[] } {
  const named = (holder: T, entry: string) => entry === holder.entity || entry === `${holder.entity}.${holder.field}`;
  return {
    kept: holders.filter((holder) => !exclude.some((entry) => named(holder, entry))),
    unmatched: exclude.filter((entry) => !holders.some((holder) => named(holder, entry))),
  };
}

/** A holder left without a tab because importing its module would close a package dependency cycle. */
export interface CyclicHolder {
  readonly entity: string;
  readonly field: string;
  /** The holder's module package. */
  readonly module: string;
  /** The packages from the holder's module back to the screen's own, which the tab would close into a ring. */
  readonly ring: readonly string[];
}

/**
 * Drops each holder whose tab would import a module that already depends, directly or through
 * other packages, on the module the screen is written into. Such a dependency is usually
 * deliberate (the holder's module fills a slot the screen's module offers), and the import would
 * turn it into a cycle. The two lists stay parallel.
 *
 * @param holders the holders the detail draws
 * @param hooks their column hooks, parallel to `holders`
 * @param ownPackage the package name of the module the detail is written into
 * @param graph the workspace's package graph
 * @returns the holders and hooks kept, and the holders dropped with the ring each would close
 */
export function withoutCyclicHolders<T extends { readonly entity: string; readonly field: string }>(
  holders: readonly T[],
  hooks: readonly (HolderColumnsHook | null)[],
  ownPackage: string | undefined,
  graph: PackageGraph,
): { holders: T[]; hooks: (HolderColumnsHook | null)[]; dropped: CyclicHolder[] } {
  const kept: T[] = [];
  const keptHooks: (HolderColumnsHook | null)[] = [];
  const dropped: CyclicHolder[] = [];
  holders.forEach((holder, at) => {
    const hook = hooks[at] ?? null;
    const module = hook && !hook.from.startsWith(".") ? hook.from.replace(/\/widgets$/, "") : undefined;
    const ring = ownPackage && module ? cycleThrough(graph, ownPackage, module) : undefined;
    if (module && ring) {
      dropped.push({ entity: holder.entity, field: holder.field, module, ring });
      return;
    }
    kept.push(holder);
    keptHooks.push(hook);
  });
  return { holders: kept, hooks: keptHooks, dropped };
}

/**
 * The holders a detail draws a tab for, each with its column hook: the ones SimpliX Meta declares,
 * less those the screen's `scaffold.holders.<entity>.exclude` names, less those whose module
 * already depends on the screen's own module. Each one left out is reported, and an exclusion
 * entry that names no holder is reported as stale.
 */
export async function screenHoldersOf(input: {
  readonly rootDir: string;
  readonly entity: string;
  readonly metaHolders: readonly MetaHolderSource[];
  readonly moduleDir: string | undefined;
  readonly groups: readonly string[] | undefined;
  readonly exclude: readonly string[] | undefined;
  readonly context: HolderContextOptions;
}) {
  const { rootDir, entity, moduleDir } = input;
  // The holders the screen's design left out never come back.
  const excluded = excludeHolders(input.metaHolders, input.exclude);
  for (const entry of excluded.unmatched) {
    log.warn(`scaffold.holders.${entity}.exclude names "${entry}", which is no holder of ${entity}`);
  }
  const all = await holdersOf(excluded.kept, input.context);
  const manifest = moduleDir ? join(moduleDir, "package.json") : undefined;
  const ownPackage = manifest && (await pathExists(manifest)) ? (await readJsonFile<{ name?: string }>(manifest)).name : undefined;
  const acyclic = withoutCyclicHolders(all, await holderColumnsHooksOf(rootDir, all, moduleDir, input.groups), ownPackage, readPackageGraph(rootDir));
  for (const one of acyclic.dropped) {
    log.warn(
      `${entity}'s detail draws no ${one.entity} tab (${one.field}): ${one.module} already depends on ${ownPackage} ` +
        `(${one.ring.join(" -> ")}), so importing it would close a dependency cycle`,
    );
  }
  return { holders: acyclic.holders, holderColumnsHooks: acyclic.hooks, dropped: acyclic.dropped, unmatched: excluded.unmatched };
}

/**
 * The holders a detail's templates are handed: the ones that get a tab, and what their tabs import.
 *
 * <p>A holder whose list exports no column hook gets no tab, so its list hook and its access rule
 * are not imported. The holders keep their positions, which number the bindings a tab is written
 * with (`holder1List`). Where no holder has a hook the record has no tab, and the templates are
 * handed no holder at all.
 *
 * @param holders the holders of the record, in the order SimpliX Meta states them
 * @param hooks the column hook of each holder's own list, parallel to `holders`
 * @returns the holders and hooks the templates iterate, and the holders a tab is drawn for
 */
export function tabHoldersOf<H>(holders: readonly H[], hooks: readonly (HolderColumnsHook | null)[]): { holders: readonly H[]; holderColumnsHooks: readonly (HolderColumnsHook | null)[]; drawn: readonly H[] } {
  const drawn = holders.filter((_, index) => hooks[index] != null);
  return drawn.length === 0 ? { holders: [], holderColumnsHooks: [], drawn } : { holders, holderColumnsHooks: hooks, drawn };
}

/** One import statement of a detail's holder sub-lists: a package and the names taken from it. */
export interface HolderImport {
  readonly packageName: string;
  /** The names, sorted and each once, joined as the braces of the statement hold them. */
  readonly names: string;
}

/**
 * The imports a detail's holder sub-lists need, one per package with each name once.
 *
 * <p>Two holders of the same entity (notes held by their subject and by their author) use the
 * same list hook and the same access rule, and an import per holder names them twice, which is a
 * duplicate binding the compiler refuses. Packages keep the order their first holder comes in;
 * the names inside one are sorted, so the statement does not move when holders are reordered.
 */
export function holderImportsOf(holders: readonly { readonly packageName: string; readonly hookList: string; readonly accessList: string }[]): HolderImport[] {
  const byPackage = new Map<string, Set<string>>();
  for (const holder of holders) {
    const names = byPackage.get(holder.packageName) ?? new Set<string>();
    names.add(holder.accessList);
    names.add(holder.hookList);
    byPackage.set(holder.packageName, names);
  }
  return [...byPackage].map(([packageName, names]) => ({ packageName, names: [...names].sort().join(", ") }));
}

/** A form field edited through a search of the referenced entity. */
export interface FormPicker {
  readonly field: string;
  readonly hook: string;
  readonly from: string;
}

/**
 * The form fields that reference an entity the project names a search hook for
 * (`scaffold.referencePickers`, by peek kind).
 */
export function pickersOf(
  formFields: readonly Pick<FieldInfo, "name" | "contractKind" | "peekKind">[],
  configured: Readonly<Record<string, { readonly hook: string; readonly from: string }>> | undefined,
): FormPicker[] {
  if (!configured) return [];
  const out: FormPicker[] = [];
  for (const f of formFields) {
    const picker = f.contractKind === "reference" && f.peekKind ? configured[f.peekKind] : undefined;
    if (picker) out.push({ field: f.name, hook: picker.hook, from: picker.from });
  }
  return out;
}

/** One import per module, naming each hook once, for the pickers a form uses. */
export function pickerImportsOf(pickers: readonly FormPicker[]): { from: string; hooks: string }[] {
  const byModule = new Map<string, Set<string>>();
  for (const one of pickers) byModule.set(one.from, (byModule.get(one.from) ?? new Set()).add(one.hook));
  return [...byModule].map(([from, hooks]) => ({ from, hooks: [...hooks].sort().join(", ") }));
}

/**
 * A field the form's DTO requires is in the form, a system field (an order) included: left out,
 * every create the form sends is refused for the missing value.
 */
/**
 * The field of each name part, in the order the names give, from the first table that states it;
 * a name no table states is left out rather than drawn as an unknown kind.
 */
export function nameFieldsOf(names: readonly string[], fields: readonly FieldInfo[]): FieldInfo[] {
  return names.map((name) => fields.find((f) => f.name === name)).filter((f): f is FieldInfo => f !== undefined);
}

/**
 * The fields a detail draws as values: every field but the record's own key, which the audit
 * strip carries and which says nothing about what the record is.
 */
export function detailFieldsOf(fields: readonly FieldInfo[], rowIdField: string): FieldInfo[] {
  return fields.filter((f) => f.name !== rowIdField);
}

export function withRequiredInForm(f: FieldInfo): FieldInfo {
  return f.isSystemField && f.required ? { ...f, isSystemField: false } : f;
}

/** Fields that exist in the data model but should not be displayed or edited by users. */
export const SYSTEM_FIELDS = ["id", "displayOrder", "sortOrder"];

// ── Mandated list-column ordering (INV#18) ──

/**
 * Field-column categories in their mandated display order. Template chrome
 * (drag/select/actions columns) is not represented here; this spans the
 * identifier→audit field range only.
 */
const COLUMN_CATEGORY_ORDER = [
  "identifier",
  "relation",
  "type",
  "text",
  "description",
  "attribute",
  "metric",
  "schedule",
  "audit",
] as const;
type ColumnCategory = (typeof COLUMN_CATEGORY_ORDER)[number];

/** Categories hidden by default in scaffolded lists/trees. */
const HIDDEN_CATEGORIES = new Set<ColumnCategory>(["identifier", "relation", "audit"]);

// Audit timestamp/user field name patterns (e.g. createdAt, updatedBy, deletedOn).
const AUDIT_NAME_RE = /^(created|updated|deleted|modified)(At|By|Date|Time|On)$/i;
const AUDIT_USER_RE = /^(createdBy|updatedBy|deletedBy|modifiedBy|owner|author)$/i;
// Generic schedule/timestamp field name pattern.
const SCHEDULE_NAME_RE = /(At|Date|Time)$/;
// Long-form free-text field name pattern.
const DESCRIPTION_RE = /^(description|notes?|remark|comment|memo|summary|content)$/i;

/**
 * Classify a field into a single mandated column category. First match wins,
 * so the ordering of the checks below is significant (e.g. audit/identifier
 * rules must precede the generic date/string rules).
 */
export function categorizeField(f: FieldInfo): ColumnCategory {
  const base = f.baseFieldName ?? f.name;
  if (f.isSystemField || f.name === "id") return "identifier";
  if (f.isForeignKey || f.fkEntityField) return "relation";
  if (AUDIT_NAME_RE.test(base) || AUDIT_USER_RE.test(base)) return "audit";
  if (f.component === "Select" || f.options.length > 0) return "type";
  if (f.component === "Boolean" || f.tsType === "boolean") return "attribute";
  if (f.component === "Number" || f.tsType === "number") return "metric";
  if (f.component === "Date" || f.tsType === "Date" || SCHEDULE_NAME_RE.test(base)) return "schedule";
  if (DESCRIPTION_RE.test(base)) return "description";
  return "text";
}

/**
 * Tag each field with its column category and default visibility, then return
 * a stable sort by the mandated category order. The original field order is the
 * tiebreaker within a category.
 */
export function orderAndCategorizeFields(fields: FieldInfo[]): FieldInfo[] {
  return fields
    .map((f, index) => {
      const category = categorizeField(f);
      return {
        field: { ...f, category, hideInList: HIDDEN_CATEGORIES.has(category) },
        category,
        index,
      };
    })
    .sort((a, b) => {
      const rankDiff =
        COLUMN_CATEGORY_ORDER.indexOf(a.category) - COLUMN_CATEGORY_ORDER.indexOf(b.category);
      return rankDiff !== 0 ? rankDiff : a.index - b.index;
    })
    .map((entry) => entry.field);
}

export function parseZodType(zodExpr: string): Omit<FieldInfo, "name" | "label" | "capitalizedName" | "defaultValue" | "isForeignKey" | "fkEntityField" | "isSystemField" | "isI18nPair" | "baseFieldName"> {
  const trimmed = zodExpr.trim();

  // z.enum([...]) / zod.enum([...])
  const enumMatch = trimmed.match(/(?:z|zod)\.enum\(\[([^\]]+)\]\)/);
  if (enumMatch) {
    const options = enumMatch[1]
      .split(",")
      .map((s) => s.trim().replace(/["']/g, ""));
    return {
      tsType: options.map((o) => `"${o}"`).join(" | "),
      formComponent: "SelectField",
      inputType: "text",
      component: "Select",
      options,
    };
  }

  // z.boolean() / zod.boolean()
  if (/(?:z|zod)\.boolean\(\)/.test(trimmed)) {
    return {
      tsType: "boolean",
      formComponent: "SwitchField",
      inputType: "checkbox",
      component: "Boolean",
      options: [],
    };
  }

  // z.date() / zod.date() or z.coerce.date() / zod.coerce.date() or zod.iso.datetime({})
  if (/(?:z|zod)\.(?:coerce\.)?date\(\)/.test(trimmed) || /(?:z|zod)\.iso\.datetime\(/.test(trimmed)) {
    return {
      tsType: "Date",
      formComponent: "DateField",
      inputType: "date",
      component: "Date",
      options: [],
    };
  }

  // z.number() / zod.number() or z.coerce.number() / zod.coerce.number()
  if (/(?:z|zod)\.(?:coerce\.)?number\(\)/.test(trimmed)) {
    return {
      tsType: "number",
      formComponent: "NumberField",
      inputType: "number",
      component: "Number",
      options: [],
    };
  }

  // z.record(z.string(), z.string()) - i18n map field
  if (/(?:z|zod)\.record\(\s*(?:z|zod)\.string\(\)\s*,\s*(?:z|zod)\.string\(\)\s*\)/.test(trimmed)) {
    return {
      tsType: "Record<string, string>",
      formComponent: "I18nTextField",
      inputType: "text",
      component: "I18nText",
      options: [],
    };
  }

  // z.record(z.string(), any other value) - a structured value, drawn as JSON
  if (/^(?:z|zod)\.record\(\s*(?:z|zod)\.string\(\)\s*,/.test(trimmed)) {
    return {
      tsType: "Record<string, unknown>",
      formComponent: "TextareaField",
      inputType: "text",
      component: "Text",
      options: [],
    };
  }

  // z.string() / zod.string() variants
  if (/(?:z|zod)\.string\(\)/.test(trimmed)) {
    if (trimmed.includes(".email()")) {
      return {
        tsType: "string",
        formComponent: "TextField",
        inputType: "email",
        component: "Text",
        options: [],
      };
    }
    if (trimmed.includes(".url()")) {
      return {
        tsType: "string",
        formComponent: "TextField",
        inputType: "url",
        component: "Text",
        options: [],
      };
    }
    const minMatch = trimmed.match(/\.min\((\d+)\)/);
    if (minMatch && Number(minMatch[1]) >= 100) {
      return {
        tsType: "string",
        formComponent: "TextareaField",
        inputType: "text",
        component: "Text",
        options: [],
      };
    }
    return {
      tsType: "string",
      formComponent: "TextField",
      inputType: "text",
      component: "Text",
      options: [],
    };
  }

  // z.array(z.string()) / zod.array(zod.string()) - string array treated as text
  if (/(?:z|zod)\.array\(\s*(?:z|zod)\.string\(\)\s*\)/.test(trimmed)) {
    return {
      tsType: "string",
      formComponent: "TextField",
      inputType: "text",
      component: "Text",
      options: [],
    };
  }

  // Default fallback
  return {
    tsType: "string",
    formComponent: "TextField",
    inputType: "text",
    component: "Text",
    options: [],
  };
}

export function getDefaultValue(tsType: string): string {
  if (tsType === "number") return "0";
  if (tsType === "boolean") return "false";
  if (tsType === "Date") return "new Date()";
  if (tsType === "Record<string, string>") return "{}";
  return '""';
}

/**
 * Detect i18n field pairs in a list of FieldInfo entries.
 * Mutates fields in place: marks plain fields with isI18nPair=true,
 * sets baseFieldName on i18n fields, and inherits textarea component.
 *
 * <p>The plain half is the field the backend validates (`@NotBlank` on `name`) while the form
 * edits only the i18n half, so the pair is required exactly when its plain half is: the i18n field
 * inherits `required` here, and the generated form marks it from there.
 */
export function detectI18nFieldPairs(fields: FieldInfo[]): void {
  for (const field of fields) {
    if (field.name.endsWith("I18n") && field.tsType === "Record<string, string>") {
      const baseName = field.name.slice(0, -4);
      const plainField = fields.find((f) => f.name === baseName);
      if (plainField) {
        plainField.isI18nPair = true;
        field.baseFieldName = baseName;
        if (plainField.required) field.required = true;
        if (plainField.formComponent === "TextareaField") {
          field.formComponent = "I18nTextareaField";
          field.component = "I18nTextarea";
        }
      }
    }
  }
}

/**
 * Convert snapshot EntityField[] to FieldInfo[] as a fallback when
 * Zod schema parsing fails (e.g., read-only entities with no Body schema).
 */
export function entityFieldsToFieldInfo(fields: EntityField[]): FieldInfo[] {
  const result = fields
    .filter((f) => (f.type !== "object" && f.type !== "array") || (f.type === "object" && f.name.endsWith("I18n")))
    .map((f) => {
      // i18n map fields: object type with I18n suffix
      if (f.type === "object" && f.name.endsWith("I18n")) {
        const capitalizedName = f.name.charAt(0).toUpperCase() + f.name.slice(1);
        return {
          name: f.name,
          capitalizedName,
          label: capitalizedName.replace(/([A-Z])/g, " $1").trim(),
          tsType: "Record<string, string>",
          formComponent: "I18nTextField",
          inputType: "text",
          component: "I18nText",
          options: [],
          defaultValue: getDefaultValue("Record<string, string>"),
          isForeignKey: false,
          fkEntityField: null,
          isSystemField: false,
          isI18nPair: false,
          baseFieldName: fields.some((pf) => pf.name === f.name.slice(0, -4)) ? f.name.slice(0, -4) : null,
        };
      }

      let tsType = "string";
      let formComponent = "TextField";
      let inputType = "text";
      let component = "Text";
      let options: string[] = [];

      if (f.type === "number" || f.type === "integer") {
        tsType = "number";
        formComponent = "NumberField";
        inputType = "number";
        component = "Number";
      } else if (f.type === "boolean") {
        tsType = "boolean";
        formComponent = "SwitchField";
        inputType = "checkbox";
        component = "Boolean";
      } else if (f.format === "date-time" || f.format === "date") {
        tsType = "string";
        formComponent = "DateField";
        inputType = "date";
        component = "Date";
      }

      if (f.enum && f.enum.length > 0) {
        formComponent = "SelectField";
        inputType = "select";
        component = "Select";
        options = f.enum;
      }

      const capitalizedName = f.name.charAt(0).toUpperCase() + f.name.slice(1);
      const isForeignKey = tsType === "string" && f.name.endsWith("Id") && f.name !== "id";
      const fkEntityField = isForeignKey ? f.name.slice(0, -2) : null;
      return {
        name: f.name,
        capitalizedName,
        label: capitalizedName.replace(/([A-Z])/g, " $1").trim(),
        tsType,
        formComponent,
        inputType,
        component,
        options,
        defaultValue: getDefaultValue(tsType),
        isForeignKey,
        fkEntityField,
        isSystemField: SYSTEM_FIELDS.includes(f.name),
        isI18nPair: false,
        baseFieldName: null,
      };
    });

  detectI18nFieldPairs(result);

  return result;
}

export function parseSchemaFields(content: string, entityName: string): FieldInfo[] {
  const EntityPascal = entityName.charAt(0).toUpperCase() + entityName.slice(1);

  // Build multiple patterns: simplix-react style + Orval style.
  // Patterns use \w* infixes to support both standard Orval (UpdatePetBody)
  // and Boot-style naming (AdminUserAccountRestUpdateBody).
  const schemaPatterns = [
    // simplix-react: petSchema = z.object(
    new RegExp(
      `(?:export\\s+)?(?:const|let)\\s+\\w*${entityName}\\w*[Ss]chema\\s*=\\s*(?:z|zod)\\.object\\(`,
      "igs",
    ),
    // Orval Body: UpdatePetBody / AdminUserAccountRestUpdateBody = zod.object(
    // Only match Body (request) types - Response types contain envelope fields
    // (type, message, body, timestamp, errorCode, errorDetail) not entity fields.
    new RegExp(
      `(?:export\\s+)?(?:const|let)\\s+\\w*${EntityPascal}\\w*Body\\s*=\\s*(?:z|zod)\\.object\\(`,
      "igs",
    ),
  ];

  // Try each pattern; find ALL matches and pick the result with the most fields.
  // This ensures we pick the best schema (e.g. UpdateBody with 20 fields over
  // ChangePasswordBody with 2 fields).
  // Skip search/filter request bodies (e.g. EventRestSearchBody) - they contain
  // query parameters (conditions, page, size), not entity fields.
  const searchBodyRe = /Search\w*Body/i;
  let bestFields: FieldInfo[] = [];

  for (const schemaPattern of schemaPatterns) {
    let match: RegExpExecArray | null;
    while ((match = schemaPattern.exec(content)) !== null) {
      if (searchBodyRe.test(match[0])) continue;
      const parsed = parseZodObjectBody(content, match);
      if (parsed.length > bestFields.length) {
        bestFields = parsed;
      }
    }
  }

  return bestFields;
}

function parseZodObjectBody(content: string, match: RegExpExecArray): FieldInfo[] {
  const fields: FieldInfo[] = [];

  const openBrace = content.indexOf("{", match.index + match[0].length - 1);
  if (openBrace === -1) return fields;

  const body = extractBraceBlock(content, openBrace);

  // Parse only top-level fields by tracking nesting depth
  const seen = new Set<string>();
  let i = 0;
  while (i < body.length) {
    // Skip whitespace and commas
    while (i < body.length && /[\s,]/.test(body[i])) i++;
    if (i >= body.length) break;

    // Match field name: identifier (or quoted string) followed by ':'
    const fieldNameMatch = body.slice(i).match(/^(?:"(\w+)"|(\w+))\s*:\s*/);
    if (!fieldNameMatch) {
      const nextLine = body.indexOf("\n", i);
      i = nextLine === -1 ? body.length : nextLine + 1;
      continue;
    }

    const name = fieldNameMatch[1] ?? fieldNameMatch[2];
    i += fieldNameMatch[0].length;

    // Extract the Zod expression, tracking brace/paren/bracket depth.
    // String literals are skipped to avoid counting parentheses inside
    // .describe('...unbalanced ( inside...') as nesting changes.
    const exprStart = i;
    let depth = 0;
    while (i < body.length) {
      const ch = body[i];
      if (ch === "'" || ch === '"' || ch === "`") {
        // Skip string literal contents
        const quote = ch;
        i++;
        while (i < body.length && body[i] !== quote) {
          if (body[i] === "\\" && i + 1 < body.length) i++; // skip escaped char
          i++;
        }
        // i now points at the closing quote (or end of body)
      } else if (ch === "(" || ch === "{" || ch === "[") depth++;
      else if (ch === ")" || ch === "}" || ch === "]") {
        if (depth === 0) break;
        depth--;
      } else if (ch === "," && depth === 0) break;
      i++;
    }
    const zodExpr = body.slice(exprStart, i).trim();
    if (i < body.length && body[i] === ",") i++;

    // Deduplicate fields
    if (seen.has(name)) continue;
    seen.add(name);

    // Skip nested object types - not rendered as scalar fields
    if (/^(?:z|zod)\.object\(/.test(zodExpr) || /(?:z|zod)\.array\(\s*(?:z|zod)\.object\(/.test(zodExpr)) continue;

    const parsed = parseZodType(zodExpr);
    const isForeignKey = parsed.tsType === "string" && name.endsWith("Id") && name !== "id";
    const fkEntityField = isForeignKey ? name.slice(0, -2) : null;
    fields.push({
      ...parsed,
      name,
      capitalizedName: name.charAt(0).toUpperCase() + name.slice(1),
      label: name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, " "),
      defaultValue: parsed.options.length > 0 ? `"${parsed.options[0]}"` : getDefaultValue(parsed.tsType),
      isForeignKey,
      fkEntityField,
      isSystemField: SYSTEM_FIELDS.includes(name),
      isI18nPair: false,
      baseFieldName: null,
    });
  }

  detectI18nFieldPairs(fields);

  return fields;
}

async function searchDir(dir: string): Promise<string[]> {
  const results: string[] = [];
  if (!(await pathExists(dir))) return results;

  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (
      entry.isDirectory() &&
      !entry.name.startsWith(".") &&
      entry.name !== "node_modules" &&
      entry.name !== "dist"
    ) {
      results.push(...(await searchDir(fullPath)));
    } else if (
      entry.isFile() &&
      (entry.name === "schemas.ts" ||
        entry.name === "contract.ts" ||
        entry.name.endsWith(".schema.ts") ||
        entry.name.endsWith(".zod.ts"))
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

interface SchemaResult {
  path: string;
  content: string;
  packageName: string | null;
}

/**
 * What the list projection actually returns, as property name to declared TypeScript type.
 *
 * The scaffold's field set comes from the write schema, which is the union of what a record
 * holds; a list projection is deliberately narrower. Emitting a column for a field the list
 * never returns produces a screen that does not compile, and the author only finds out after
 * the generator has reported success - so the columns are limited to what the row type has.
 *
 * <p>The declared type is kept because it is where an enum field names its enum: the write
 * schema knows only the constants, while the row type says which enum they belong to, and a
 * badge needs that name to show a label rather than the constant.
 *
 * @param rootDir workspace root
 * @param listRowType the list DTO's type name (e.g. `UserAccountListDTO`)
 * @returns the properties, or null when the model file cannot be read
 */
async function readListDtoFieldNames(
  rootDir: string,
  listRowType: string | null,
): Promise<Map<string, string> | null> {
  if (!listRowType) return null;
  const fileBase = listRowType.charAt(0).toLowerCase() + listRowType.slice(1);
  const packagesDir = join(rootDir, "packages");
  let packages: string[];
  try {
    packages = await readdir(packagesDir);
  } catch {
    return null;
  }
  for (const pkg of packages) {
    const modelPath = join(packagesDir, pkg, "src/generated/model", `${fileBase}.ts`);
    if (!(await pathExists(modelPath))) continue;
    const content = await readFile(modelPath, "utf-8");
    const at = content.indexOf(`interface ${listRowType}`);
    if (at < 0) continue;
    const names = new Map<string, string>();
    for (const m of content.slice(at).matchAll(/^ {2}(\w+)\??:\s*([^;]+);/gm)) {
      names.set(m[1], m[2].trim());
    }
    if (names.size > 0) return names;
  }
  return null;
}

export async function findSchemaFile(
  rootDir: string,
  entityName: string,
): Promise<SchemaResult | null> {
  const packagesDir = join(rootDir, "packages");
  const schemaFiles = await searchDir(packagesDir);

  // An entity generated from SimpliX Meta has a schema module of its own, named after it
  // (`generated-meta/schema/userAccount.schema.ts`). Another domain's schema can nest the entity
  // (a role's permission names the account it was granted to), so the entity's own module is
  // taken before any file that only mentions it; the first such file would name another package.
  const ownModule = join("generated-meta", "schema", `${entityName.charAt(0).toLowerCase()}${entityName.slice(1)}.schema.ts`);
  const own = schemaFiles.find((filePath) => filePath.endsWith(`${sep}${ownModule}`));
  if (own !== undefined) {
    return { path: own, content: await readFile(own, "utf-8"), packageName: await resolvePackageName(own) };
  }

  // Build patterns: simplix-react style (petSchema) + Orval style (UpdatePetBody)
  // \w* infixes support Boot-style naming (AdminUserAccountRestUpdateBody)
  const EntityPascal = entityName.charAt(0).toUpperCase() + entityName.slice(1);
  const patterns = [
    // simplix-react: petSchema = z.object(, and petSchema = parentSchema.extend(
    //
    // The `.extend(` alternative is what makes an inherited DTO discoverable. SimpliX Meta-driven
    // generator preserves the Java inheritance chain, so a type with a parent is emitted as
    // `ChildSchema = ParentSchema.extend({ ...own fields... })` and never writes `z.object` under
    // its own name. Without this, an entity whose every DTO extends another - 27 of the capture's
    // 139 - is found by nothing here, and the scaffold falls back to its placeholder field set
    // with no warning, reporting success while emitting an id/name form.
    //
    // Orval's own zod output inlines inheritance and contains no `.extend(` at all, so the
    // alternative cannot change which file is found on the existing path.
    new RegExp(
      `\\w*${entityName}\\w*[Ss]chema\\s*=\\s*(?:(?:z|zod)\\.object|\\w+[Ss]chema\\.extend)`,
      "i",
    ),
    // Orval Body: UpdatePetBody / AdminUserAccountRestUpdateBody = zod.object(
    new RegExp(`\\w*${EntityPascal}\\w*Body\\s*=\\s*(?:z|zod)\\.object`, "i"),
    // Orval Body|Response: GetPetByIdResponse / AdminUserAccountRestGetResponse = zod.object(
    new RegExp(`\\w*${EntityPascal}\\w*(?:Body|Response)\\s*=\\s*(?:z|zod)\\.object`, "i"),
  ];

  for (const filePath of schemaFiles) {
    const content = await readFile(filePath, "utf-8");
    for (const pattern of patterns) {
      if (pattern.test(content)) {
        const packageName = await resolvePackageName(filePath);
        return { path: filePath, content, packageName };
      }
    }
  }

  return null;
}

/**
 * The package a domain generated from SimpliX Meta lives in (`packages/domain-<name>`), by the name
 * its manifest states.
 *
 * <p>SimpliX Meta names the domain of every entity it serves, so the package of such an entity is
 * read here and not searched for among the schema files: a second surface over an entity (the terms
 * among the agreement documents) is written and read as the DTOs of that entity and has no schema
 * module of its own for a search to find.
 */
export async function metaDomainPackageName(rootDir: string, domain: string): Promise<string | null> {
  const manifestPath = join(rootDir, "packages", `domain-${domain}`, "package.json");
  if (!(await pathExists(manifestPath))) return null;
  const manifest = await readJsonFile<{ name?: string }>(manifestPath);
  return manifest.name ?? null;
}

export async function resolvePackageName(
  schemaPath: string,
): Promise<string | null> {
  let dir = resolve(schemaPath, "..");
  const root = resolve("/");
  while (dir !== root) {
    const pkgJsonPath = join(dir, "package.json");
    if (await pathExists(pkgJsonPath)) {
      try {
        const raw = await readFile(pkgJsonPath, "utf-8");
        const pkg = JSON.parse(raw) as { name?: string };
        return pkg.name ?? null;
      } catch {
        return null;
      }
    }
    dir = resolve(dir, "..");
  }
  return null;
}

/** Every module of the project as its `--module` spelling, grouped ones as `<group>/<module>`. */
export async function findModuleDirs(rootDir: string): Promise<string[]> {
  const config = await loadConfig(rootDir);
  return findModulePaths(rootDir, config.modules?.groups);
}

export interface EntityOperations {
  hasList: boolean;
  hasGet: boolean;
  hasCreate: boolean;
  hasUpdate: boolean;
  hasDelete: boolean;
  hasTree: boolean;
}

const CRUD_NAMES = new Set(["list", "get", "create", "update", "delete", "multiUpdate", "batchUpdate", "batchDelete", "search", "tree", "subtree"]);

/** Extract content inside matched braces starting from the `{` at startIndex. */
function extractBraceBlock(content: string, openBraceIndex: number): string {
  let depth = 1;
  let i = openBraceIndex + 1;
  while (i < content.length && depth > 0) {
    if (content[i] === "{") depth++;
    else if (content[i] === "}") depth--;
    i++;
  }
  return content.slice(openBraceIndex + 1, i - 1);
}

/** Find the `{` after a key pattern and extract the brace-balanced block. */
function findBlock(content: string, keyPattern: RegExp): string | null {
  const match = keyPattern.exec(content);
  if (!match) return null;
  const braceIndex = content.indexOf("{", match.index + match[0].length - 1);
  if (braceIndex === -1) return null;
  return extractBraceBlock(content, braceIndex);
}

/** Extract operation names and their roles from an operations block. */
function extractOperationRoles(
  opsBlock: string,
  detectedRoles: Set<string>,
): void {
  const opNamePattern = /^\s*(\w+)\s*:/gm;
  let opMatch: RegExpExecArray | null;
  while ((opMatch = opNamePattern.exec(opsBlock)) !== null) {
    const opName = opMatch[1];
    if (CRUD_NAMES.has(opName)) {
      detectedRoles.add(opName);
    } else {
      const roleMatch = opsBlock
        .slice(opMatch.index)
        .match(
          new RegExp(
            `${opName}\\s*:\\s*\\{[^}]*role\\s*:\\s*["'](\\w+)["']`,
          ),
        );
      if (roleMatch && CRUD_NAMES.has(roleMatch[1])) {
        detectedRoles.add(roleMatch[1]);
      }
    }
  }
}

export async function parseEntityOperations(
  rootDir: string,
  entityName: string,
): Promise<EntityOperations> {
  const allTrue: EntityOperations = {
    hasList: true,
    hasGet: true,
    hasCreate: true,
    hasUpdate: true,
    hasDelete: true,
    hasTree: false,
  };

  // 1. crud.config.ts takes priority
  const crudConfig = await findCrudConfigForEntity(rootDir, entityName);
  if (crudConfig) {
    return {
      hasList: !!crudConfig.list,
      hasGet: !!crudConfig.get,
      hasCreate: !!crudConfig.create,
      hasUpdate: !!crudConfig.update,
      hasDelete: !!crudConfig.delete,
      hasTree: !!crudConfig.tree,
    };
  }

  // 2. Fallback: contract.ts-based detection
  const packagesDir = join(rootDir, "packages");
  const contractFiles = (await searchDir(packagesDir)).filter((f) =>
    f.endsWith("contract.ts"),
  );

  if (contractFiles.length === 0) return allTrue;

  let foundEntity = false;
  const detectedRoles = new Set<string>();

  // Phase 1: Parse generated contract
  for (const contractPath of contractFiles) {
    if (!contractPath.includes("/generated/")) continue;

    const content = await readFile(contractPath, "utf-8");

    const entityKeyPattern = new RegExp(`${entityName}\\s*:\\s*\\{`);
    const entityBlock = findBlock(content, entityKeyPattern);
    if (!entityBlock) continue;
    foundEntity = true;

    const opsBlock = findBlock(entityBlock, /operations\s*:\s*\{/);
    if (!opsBlock) continue;

    extractOperationRoles(opsBlock, detectedRoles);
  }

  // Phase 2: Parse user-owned contract (customizeApi patches)
  for (const contractPath of contractFiles) {
    if (contractPath.includes("/generated/")) continue;

    const content = await readFile(contractPath, "utf-8");
    if (!content.includes("customizeApi")) continue;

    const entityKeyPattern = new RegExp(`${entityName}\\s*:\\s*\\{`);
    const entityBlock = findBlock(content, entityKeyPattern);
    if (!entityBlock) continue;

    const opsBlock = findBlock(entityBlock, /operations\s*:\s*\{/);
    if (!opsBlock) continue;

    foundEntity = true;

    // Parse patch operations: added or removed (null)
    const patchOpPattern = /^\s*(\w+)\s*:\s*(null|\{[^}]*\})/gm;
    let patchOpMatch: RegExpExecArray | null;
    while ((patchOpMatch = patchOpPattern.exec(opsBlock)) !== null) {
      const opName = patchOpMatch[1];
      const opValue = patchOpMatch[2].trim();

      if (opValue === "null") {
        // Remove: delete the role if the op name IS a CRUD name
        if (CRUD_NAMES.has(opName)) {
          detectedRoles.delete(opName);
        }
      } else if (CRUD_NAMES.has(opName)) {
        detectedRoles.add(opName);
      } else {
        const roleMatch = opValue.match(/role\s*:\s*["'](\w+)["']/);
        if (roleMatch && CRUD_NAMES.has(roleMatch[1])) {
          detectedRoles.add(roleMatch[1]);
        }
      }
    }
  }

  if (!foundEntity) return allTrue;

  return {
    hasList: detectedRoles.has("list"),
    hasGet: detectedRoles.has("get"),
    hasCreate: detectedRoles.has("create"),
    hasUpdate: detectedRoles.has("update"),
    hasDelete: detectedRoles.has("delete"),
    hasTree: detectedRoles.has("tree"),
  };
}

// ── Module dependency injection ──

interface PkgJson {
  name?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  [key: string]: unknown;
}

/**
 * Ensure the module's package.json has the required dependencies
 * for scaffold-generated files to compile.
 */
/**
 * The dependency a module needs on the UI kit its templates come from: `workspace:*` where the kit
 * is a package of this workspace, its own version otherwise. None where the setting names a path.
 */
async function kitDependency(rootDir: string, from: string | undefined): Promise<{ name: string; spec: string } | null> {
  if (!from || from.startsWith(".") || from.startsWith("/")) return null;
  const dir = await resolveKitPackageDir(rootDir, from);
  if (!dir) return null;
  const installed = dir.startsWith(join(rootDir, "node_modules"));
  if (!installed) return { name: from, spec: "workspace:*" };
  const manifest = await readJsonFile<{ version?: string }>(join(dir, "package.json"));
  return { name: from, spec: manifest.version ? `^${manifest.version}` : "*" };
}

/** Whether `name` resolves from `dir` the way Node resolves a bare import: a `node_modules/<name>` on the way up. */
export async function resolvesFrom(dir: string, name: string): Promise<boolean> {
  let at = resolve(dir);
  for (;;) {
    if (await pathExists(join(at, "node_modules", name, "package.json"))) return true;
    const up = dirname(at);
    if (up === at) return false;
    at = up;
  }
}

export async function ensureModuleDeps(
  moduleDir: string,
  /** The workspace domain packages the screen's files may import: the entity's own and its holders'. */
  domainPackageNames: readonly string[],
  /** The UI kit whose templates drew the files, which then import it. */
  kit: { readonly name: string; readonly spec: string } | null = null,
  /** What the screen's files hold once this run is done; a dependency is added only for one of them that imports it. */
  held: readonly string[] = [],
  /** The workspace's package graph: a workspace dependency that would close a cycle in it is refused. */
  graph?: PackageGraph,
): Promise<string[]> {
  const pkgPath = join(moduleDir, "package.json");
  if (!(await pathExists(pkgPath))) return [];

  const pkg = await readJsonFile<PkgJson>(pkgPath);
  const deps = pkg.dependencies ?? {};
  const devDeps = pkg.devDependencies ?? {};
  const added: string[] = [];

  // A package the module already resolves (declared, or reached through a declared umbrella and
  // the install's hoisting) is not missing, and adding it would change the lockfile for nothing.
  // One no file of the screen imports is not needed either: a screen drawn from a kit that never
  // reaches the framework package directly must not hand the module a dependency on it.
  const needed = (name: string) => held.some((content) => importsPackage(content, name));
  const missing = async (name: string) => needed(name) && !deps[name] && !(await resolvesFrom(moduleDir, name));

  // @simplix-react/ui
  if (await missing("@simplix-react/ui")) {
    deps["@simplix-react/ui"] = "catalog:";
    added.push(`@simplix-react/ui@catalog:`);
  }

  // @simplix-react/i18n
  if (await missing("@simplix-react/i18n")) {
    deps["@simplix-react/i18n"] = "catalog:";
    added.push(`@simplix-react/i18n@catalog:`);
  }

  if (kit && (await missing(kit.name))) {
    deps[kit.name] = kit.spec;
    added.push(`${kit.name}@${kit.spec}`);
  }

  // Domain packages (workspace:*): the entity's own, and another domain's a holder's sub-list reads.
  for (const name of new Set(domainPackageNames)) {
    if (!needed(name) || deps[name] || devDeps[name]) continue;
    const ring = graph && pkg.name ? cycleThrough(graph, pkg.name, name) : undefined;
    if (ring) {
      log.warn(`${pkg.name} does not take ${name}: ${ring.join(" -> ")} already, so the dependency would close a cycle`);
      continue;
    }
    deps[name] = "workspace:*";
    added.push(`${name}@workspace:*`);
  }

  // @types/react: a file of the screen that draws JSX or imports React needs it, and a module that
  // already resolves it (declared in either list, or hoisted) is left alone.
  const drawsJsx = held.some((content) => importsPackage(content, "react") || /<\/[A-Za-z]|\/>/.test(content));
  if (drawsJsx && !devDeps["@types/react"] && !deps["@types/react"] && !(await resolvesFrom(moduleDir, "@types/react"))) {
    devDeps["@types/react"] = depVersion("@types/react");
    added.push(`@types/react@${devDeps["@types/react"]} (dev)`);
  }

  if (added.length > 0) {
    pkg.dependencies = deps;
    pkg.devDependencies = devDeps;
    await writeFileWithDir(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  }

  return added;
}

/**
 * Update the parent widgets/index.ts to include re-exports from a newly
 * scaffolded entity widget folder.
 */
async function updateWidgetsIndex(
  moduleDir: string,
  entityKebab: string,
  ctx: { EntityPascal: string; hasList: boolean; hasForm: boolean; hasDetail: boolean; hasTree?: boolean },
  /** The entity's own rendered `index.ts`; where given, the module barrel re-exports exactly what it does. */
  featureIndex?: string,
): Promise<void> {
  const widgetsIndexPath = join(moduleDir, "src", "widgets", "index.ts");
  if (!(await pathExists(widgetsIndexPath))) {
    await writeFileWithDir(widgetsIndexPath, "");
  }

  let content = await readFile(widgetsIndexPath, "utf-8");

  // Already has exports for this entity → skip
  if (content.includes(`./${entityKebab}"`)) return;

  // Build export lines
  const lines: string[] = [];
  const rendered = featureIndex
    ?.split("\n")
    .filter((line) => /^export (type )?\{[^}]*\} from "\.\/[^"]+";$/.test(line.trim()))
    .map((line) => line.trim().replace(/from "\.\/[^"]+";$/, `from "./${entityKebab}";`));
  if (rendered && rendered.length > 0) {
    lines.push(...rendered);
  } else if (ctx.hasTree) {
    lines.push(`export { ${ctx.EntityPascal}Tree, use${ctx.EntityPascal}Tree } from "./${entityKebab}";`);
  } else if (ctx.hasList) {
    lines.push(`export { ${ctx.EntityPascal}List, ${ctx.EntityPascal}ListToolbar, use${ctx.EntityPascal}List } from "./${entityKebab}";`);
  }
  if (!rendered?.length && ctx.hasForm) {
    lines.push(`export { ${ctx.EntityPascal}Form } from "./${entityKebab}";`);
    lines.push(`export type { ${ctx.EntityPascal}FormValues } from "./${entityKebab}";`);
  }
  if (!rendered?.length && ctx.hasDetail) {
    lines.push(`export { ${ctx.EntityPascal}Detail } from "./${entityKebab}";`);
  }
  if (lines.length === 0) return;

  // Remove placeholder "export {};" if present
  content = content.replace(/^export \{\};\s*$/m, "");

  // Append new exports
  const trimmed = content.trimEnd();
  const newContent = trimmed + (trimmed.length > 0 ? "\n" : "") + lines.join("\n") + "\n";
  await writeFileWithDir(widgetsIndexPath, newContent);
  log.info(`Updated widgets/index.ts with ${ctx.EntityPascal} exports`);
}

// ── Pages generation ──

/** What one entity's pages run left behind. */
interface GeneratedPages {
  /** Page files written by this run. */
  written: string[];
  /**
   * What the page files hold once this run is done: the render for a file this run wrote, the
   * author's content for a file it kept. The module updates read what the screen needs from
   * these and never from a render that was thrown away, since a kept page that no longer
   * imports a module file must not bring that file back.
   */
  onDisk: string[];
  /**
   * Page files whose template rendered to nothing.
   *
   * A page with no content is not a page, and writing one is how a scaffold reports success over
   * an entity it generated no screen for: the module gets a zero-byte barrel nothing imports, the
   * run prints a file count, and the first thing to notice is a dev server failing to resolve it.
   * These are named to the caller instead, which fails the run.
   */
  empty: string[];
}

/**
 * Whether an entity that offers a list and no record of its own gets a page: its rows open a
 * record another screen draws, and the page's blocks supply it.
 *
 * <p>The page template has to say it draws that shape (it reads `recordInBlocks`), since a
 * template that does not would import a detail widget the entity never gets. The blocks file has
 * to be asked for or be on disk, since without it the page's rows would open nothing.
 *
 * @param ops what the entity offers
 * @param pageTemplate the page template the project resolves
 * @param blocks whether the page has, or is being given, a blocks file
 */
export function listOnlyPage(ops: { hasList?: boolean; hasDetail?: boolean; hasTree?: boolean }, pageTemplate: string, blocks: boolean): boolean {
  return ops.hasList === true && ops.hasDetail !== true && ops.hasTree !== true && blocks && pageTemplate.includes("recordInBlocks");
}

async function generatePages(
  rootDir: string,
  moduleDir: string,
  entityKebab: string,
  ctx: Record<string, unknown>,
  /** What the project has taken over; empty where it has taken nothing over. */
  templates: ProjectTemplates = new Map(),
  /** The arguments that reproduce this render, recorded after each fingerprint. */
  origin?: string,
  /** Lay down a page.blocks.tsx departure file, once, because the author asked for one. */
  withBlocks = false,
): Promise<GeneratedPages> {
  const pagesDir = join(moduleDir, "src", "pages", entityKebab);
  const generated: string[] = [];
  const empty: string[] = [];

  const pageFiles: Record<string, string> = {};

  // CrudPage (list/tree + detail + new + edit in one component)
  if (ctx.hasTree && ctx.hasDetail) {
    pageFiles["crud-page.tsx"] = renderTemplate(templateFor(templates, "tree-crud-page", treeCrudPageTemplate), ctx);
  } else if (ctx.hasList && (ctx.hasDetail || ctx.recordInBlocks)) {
    pageFiles["crud-page.tsx"] = renderTemplate(templateFor(templates, "crud-page", crudPageTemplate), ctx);
  } else if (!ctx.hasList && !ctx.hasTree && ctx.hasCreate) {
    // Hub page for creation-only entities (no list operation)
    pageFiles["list-page.tsx"] = renderTemplate(templateFor(templates, "hub-page", hubPageTemplate), ctx);
  }

  // Index barrel
  pageFiles["index.ts"] = renderTemplate(templateFor(templates, "page-index", pageIndexTemplate), ctx);

  // The page's blocks, rendered from the kit's blocks template only where the page template itself
  // imports them, and then tracked as the page is. Where the page template lays down the whole
  // screen, a blocks file beside it is the screen's own departure, written by hand, and is left
  // alone even when the customised page reads it.
  const blocks = templates.get(PAGE_BLOCKS_TEMPLATE);
  const pageImportsBlocks = Object.values(pageFiles).some((content) => content.includes(`./${PAGE_BLOCKS_TEMPLATE}"`));
  if (blocks !== undefined && pageImportsBlocks) {
    pageFiles[`${PAGE_BLOCKS_TEMPLATE}.tsx`] = renderTemplate(blocks, ctx);
  } else if (withBlocks || pageImportsBlocks) {
    // Asked for by the author, or imported by the page while no template renders it: a hand-written
    // departure file, laid down once and never rendered again.
    pageFiles[`${PAGE_BLOCKS_TEMPLATE}.tsx`] = renderTemplate(pageKindBlocksTemplate, { ...ctx, NamePascal: `${String(ctx.EntityPascal)}Crud` });
  }

  const onDisk: string[] = [];

  for (const [fileName, content] of Object.entries(pageFiles)) {
    const filePath = join(pagesDir, fileName);
    const stamped = content.includes(GENERATED_PAGE_MARKER) ? stampFingerprint(content, origin) : content;
    if (stamped.trim().length === 0) {
      empty.push(fileName);
      continue;
    }
    if (stamped !== content) {
      // A page is scaffolded and then written on, so carrying the marker proves only where the
      // file came from. Untouched, it is rewritten; edited, the template change is merged into it
      // three-way against the render last written, and a conflict leaves it alone.
      const { outcome, held } = await writeStampedGenerated(rootDir, filePath, stamped);
      if (outcome === "written" || outcome === "merged") generated.push(fileName);
      if (outcome !== "written") log.warn(`pages/${entityKebab}/${fileName}: ${outcome}`);
      onDisk.push(held);
      continue;
    }
    if (await pathExists(filePath)) {
      noteKeptRender(filePath, stamped);
      onDisk.push(await readFile(filePath, "utf-8"));
      log.warn(`Skipping pages/${entityKebab}/${fileName} - file already exists`);
      continue;
    }
    await writeFileWithDir(filePath, stamped);
    generated.push(fileName);
    onDisk.push(stamped);
  }

  return { written: generated, empty, onDisk };
}

/** Whether a file imports the module's hand-kept permission map. */
export function importsSubjects(content: string): boolean {
  return content.includes("shared/auth/subjects");
}

/** Whether a file reads the module's own widgets catalog (`<namespace>/widgets`). */
export function readsWidgetsNamespace(content: string, moduleNamespace: string): boolean {
  return content.includes(`"${moduleNamespace}/widgets"`);
}

/**
 * Whether a file translates a key under the entity's block of the widgets catalogue
 * (`t("<entity>.save<Entity>")`), the keys the bundled templates read and
 * {@link updateLocaleJsons} defaults.
 */
export function readsEntityKeys(content: string, entity: string): boolean {
  const escaped = entity.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\bt\\(\\s*["'\`]${escaped}\\.`).test(content);
}

/** Whether a file imports package `name` or a subpath of it. */
export function importsPackage(content: string, name: string): boolean {
  const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  return new RegExp(`(?:from\\s+|import\\s+|import\\(\\s*)["']${escaped}(?:["']|\\/)`).test(content);
}

/** The module paths a permission map import `../../shared/auth/subjects` resolves to. */
const SUBJECTS_CANDIDATES = ["subjects.ts", "subjects.tsx", join("subjects", "index.ts"), join("subjects", "index.tsx")];

/**
 * Guarantees the module has a permission-subject map for a generated page to read.
 *
 * Called only when a file the screen holds after this run imports the map, and then only when no
 * file the import can resolve to exists: a module that keeps its map as `subjects.tsx` or in a
 * folder is not handed a second, empty one.
 *
 * The page gates its create action on `useCan("create", SUBJECTS.<entity>)`, and only the
 * backend knows which group guards the entity's endpoints - so the map is declared, never
 * guessed. Creating it empty makes the missing entry a compile error on the generated page,
 * which is where the author is already looking.
 */
async function ensureSubjectsFile(moduleDir: string): Promise<void> {
  const authDir = join(moduleDir, "src", "shared", "auth");
  for (const candidate of SUBJECTS_CANDIDATES) {
    if (await pathExists(join(authDir, candidate))) return;
  }
  const subjectsPath = join(authDir, "subjects.ts");
  await writeFileWithDir(
    subjectsPath,
    [
      "/**",
      " * Permission group guarding each screen in this module, mirroring the backend's",
      " * `hasPermission('<group>', '<action>')`. A screen reads its group from here so the affordances",
      " * it offers and the rule the server enforces are changed in one place.",
      " */",
      "export const SUBJECTS = {",
      "} as const;",
      "",
    ].join("\n"),
  );
  log.info("Created shared/auth/subjects.ts - add the entity's permission group to it");
}

async function updatePagesIndex(
  moduleDir: string,
  entityKebab: string,
  ctx: Record<string, unknown>,
): Promise<void> {
  const pagesIndexPath = join(moduleDir, "src", "pages", "index.ts");

  // Create pages/index.ts when absent, carrying the locale side-effect import
  if (!(await pathExists(pagesIndexPath))) {
    await writeFileWithDir(
      pagesIndexPath,
      '// Side-effect: register module translations\nimport "../locales";\n',
    );
  }

  let content = await readFile(pagesIndexPath, "utf-8");
  if (content.includes(`./${entityKebab}"`)) return;

  // Build export lines
  const exports: string[] = [];
  if ((ctx.hasList || ctx.hasTree) && (ctx.hasDetail || ctx.recordInBlocks)) {
    exports.push(`${ctx.EntityPascal}CrudPage`);
  } else if (!ctx.hasList && !ctx.hasTree && ctx.hasCreate) {
    exports.push(`${ctx.EntityPascal}ListPage`);
  }
  if (exports.length === 0) return;

  const line = `export { ${exports.join(", ")} } from "./${entityKebab}";`;
  content = content.replace(/^export \{\};\s*$/m, "");
  const trimmed = content.trimEnd();
  await writeFileWithDir(pagesIndexPath, trimmed + (trimmed.length > 0 ? "\n" : "") + line + "\n");
  log.info("Updated pages/index.ts");
}

async function updateModuleIndex(moduleDir: string): Promise<void> {
  const indexPath = join(moduleDir, "src", "index.ts");
  if (!(await pathExists(indexPath))) return;

  const content = await readFile(indexPath, "utf-8");
  if (content.includes('"./pages"')) return;

  await writeFileWithDir(indexPath, content.trimEnd() + '\nexport * from "./pages";\n');
  log.info("Updated src/index.ts with pages export");
}

/**
 * Makes a page that `add-page --module` wrote importable: the module's `./pages` export and tsup
 * entry, and a line in `pages/index.ts` naming the page's component.
 *
 * <p>`scaffold` does the same for a crud page. Without it a page of any other kind was written
 * into a module whose package exposes no `./pages`, so the route that has to mount it could not
 * import it, and the only way on was to hand-edit the package the generator owns.
 *
 * @param moduleDir the module that owns the page
 * @param pageKebab the page's directory under `src/pages/`
 * @param componentName the component `page.tsx` exports
 */
export async function ensurePageEntrypoints(moduleDir: string, pageKebab: string, componentName: string): Promise<void> {
  const pagesIndexPath = join(moduleDir, "src", "pages", "index.ts");
  // The text written is carried on rather than read back, since a run in capture mode writes nothing.
  let content = '// Side-effect: register module translations\nimport "../locales";\n';
  if (await pathExists(pagesIndexPath)) content = await readFile(pagesIndexPath, "utf-8");
  else await writeFileWithDir(pagesIndexPath, content);
  if (!content.includes(`"./${pageKebab}/page"`) && !content.includes(`"./${pageKebab}"`)) {
    const trimmed = content.replace(/^export \{\};\s*$/m, "").trimEnd();
    const line = `export { ${componentName} } from "./${pageKebab}/page";`;
    await writeFileWithDir(pagesIndexPath, trimmed + (trimmed.length > 0 ? "\n" : "") + line + "\n");
    log.info("Updated pages/index.ts");
  }
  await ensureTsupPagesEntry(moduleDir);
  await ensurePackageJsonPagesExport(moduleDir);
}

/** Source text with its block and line comments removed, for a check that reads code and not prose. */
export function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
}

async function ensureWidgetsLocaleFiles(moduleDir: string, locales: string[]): Promise<void> {
  for (const locale of locales) {
    const jsonPath = join(moduleDir, "src", "locales", "widgets", `${locale}.json`);
    if (!(await pathExists(jsonPath))) await writeFileWithDir(jsonPath, "{}\n");
  }
}

async function updateLocalesIndex(
  moduleDir: string,
  locales: string[],
): Promise<void> {
  const localesIndexPath = join(moduleDir, "src", "locales", "index.ts");
  if (!(await pathExists(localesIndexPath))) return;

  let content = await readFile(localesIndexPath, "utf-8");

  // widgets mapping already exists → skip (check both quoted and unquoted key forms). A comment
  // that names the catalogue (`widgets: ...`) is not a registration, so the code is read without it.
  if (/\bwidgets\s*[:{]/.test(withoutComments(content))) return;

  // Build lazy import lines for each locale
  const importLines = locales.map(
    (l) => `      ${l}: () => import("./widgets/${l}.json"),`,
  ).join("\n");
  const widgetsEntry = `    widgets: {\n${importLines}\n    },`;

  // Find `components: {` and insert widgets entry using brace-counting
  const componentsMatch = content.match(/components:\s*\{/);
  if (!componentsMatch || componentsMatch.index == null) return;

  const openBrace = content.indexOf("{", componentsMatch.index + "components".length);
  if (openBrace === -1) return;

  // Find matching closing brace using depth counting
  let depth = 1;
  let i = openBrace + 1;
  while (i < content.length && depth > 0) {
    if (content[i] === "{") depth++;
    else if (content[i] === "}") depth--;
    i++;
  }
  const closeBrace = i - 1;

  // Insert widgets entry before the closing brace of `components`
  const innerContent = content.slice(openBrace + 1, closeBrace);
  const newInner = innerContent.trimEnd() + "\n" + widgetsEntry + "\n  ";
  content = content.slice(0, openBrace + 1) + newInner + content.slice(closeBrace);

  await writeFileWithDir(localesIndexPath, content);
  log.info("Updated locales/index.ts with widgets component");
}

async function updateLocaleJsons(
  moduleDir: string,
  entityName: string,
  EntityPascal: string,
  locales: string[],
  ops: EntityOperations,
  hasTree = false,
): Promise<void> {
  for (const locale of locales) {
    const jsonPath = join(moduleDir, "src", "locales", "widgets", `${locale}.json`);
    if (!(await pathExists(jsonPath))) continue;

    const raw = await readFile(jsonPath, "utf-8");
    const json = JSON.parse(raw || "{}") as Record<string, Record<string, string>>;

    // Entity key already exists → skip
    if (json[entityName]) continue;

    // Entity-specific default keys
    const entityPlural = `${entityName}s`;
    const EntityPluralPascal = `${EntityPascal}s`;
    const entityKeys: Record<string, string> = {};
    if (!ops.hasList && !hasTree) {
      entityKeys.title = EntityPluralPascal;
      entityKeys.description = `Create or manage ${entityPlural}.`;
    } else {
      entityKeys[entityPlural] = EntityPluralPascal;
      entityKeys[`${entityPlural}Description`] = `Create or manage ${entityPlural}.`;
      entityKeys.searchPlaceholder = `Search ${entityName}...`;
      entityKeys.view = "View";
      entityKeys.edit = "Edit";
      entityKeys.delete = "Delete";
      entityKeys.back = "Back";
    }
    // Form/detail Section headers reference `<entity>.sectionTitle` for every entity.
    entityKeys.sectionTitle = `${EntityPascal} Information`;
    if (ops.hasCreate) entityKeys[`new${EntityPascal}`] = `New ${EntityPascal}`;
    if (ops.hasCreate) entityKeys[`addNew${EntityPascal}`] = `Add New ${EntityPascal}`;
    if (ops.hasCreate || ops.hasUpdate) entityKeys[`save${EntityPascal}`] = `Save ${EntityPascal}`;
    if (ops.hasUpdate) entityKeys[`edit${EntityPascal}`] = `Edit ${EntityPascal}`;
    if (ops.hasDelete) {
      entityKeys[`delete${EntityPascal}Title`] = `Delete ${EntityPascal}`;
      entityKeys[`delete${EntityPascal}Desc`] = `Are you sure you want to delete "{{name}}"? This action cannot be undone.`;
      entityKeys[`delete${EntityPascal}DescSimple`] = `Are you sure you want to delete this ${entityName}? This action cannot be undone.`;
    }
    if (ops.hasGet) {
      entityKeys[`${entityName}Detail`] = `${EntityPascal} Detail`;
      entityKeys.notFound = `${EntityPascal} not found.`;
      entityKeys.detailHeader = `detail: {{id}}`;
    }
    if (ops.hasCreate) entityKeys.newHeader = "new";
    if (ops.hasUpdate) entityKeys.editHeader = `edit: {{id}}`;
    entityKeys.cancel = "Cancel";
    entityKeys.emptyTitle = `No ${entityPlural} found`;
    entityKeys.emptyDescription = `Create a new ${entityName} to get started.`;
    entityKeys.yes = "Yes";
    entityKeys.no = "No";

    json[entityName] = entityKeys;
    await writeFileWithDir(jsonPath, JSON.stringify(json, null, 2) + "\n");
  }
  log.info("Updated locale JSON files with entity translations");
}

async function ensureTsupPagesEntry(moduleDir: string): Promise<void> {
  const tsupPath = join(moduleDir, "tsup.config.ts");
  if (!(await pathExists(tsupPath))) return;

  let content = await readFile(tsupPath, "utf-8");
  if (content.includes('"pages/index"')) return;

  content = content.replace(
    '"widgets/index": "src/widgets/index.ts"',
    '"widgets/index": "src/widgets/index.ts",\n    "pages/index": "src/pages/index.ts"',
  );
  await writeFileWithDir(tsupPath, content);
  log.info("Updated tsup.config.ts with pages entry");
}

async function ensurePackageJsonPagesExport(moduleDir: string): Promise<void> {
  const pkgPath = join(moduleDir, "package.json");
  if (!(await pathExists(pkgPath))) return;

  const pkg = await readJsonFile<Record<string, unknown>>(pkgPath);
  const exports = (pkg.exports ?? {}) as Record<string, unknown>;
  if (exports["./pages"]) return;

  // `source` first, and first in the object. A dev server resolves a workspace package through
  // `resolve.conditions: ["source"]`, so an entry without it falls through to `import` - the built
  // output - and every source edit under `./pages` is invisible in the browser while HMR reports a
  // successful update. Nothing errors; the screen simply goes on showing the code as it was at the
  // last build. The module's own three entries are written with it by the template, so a module
  // acquires exactly one entry that is wrong at the moment somebody scaffolds its first page.
  exports["./pages"] = {
    source: "./src/pages/index.ts",
    types: "./src/pages/index.ts",
    import: "./dist/pages/index.js",
  };
  pkg.exports = exports;
  await writeFileWithDir(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  log.info("Updated package.json with pages export");
}

/**
 * Resolves a `--module` value against the project's `modules.groups`, ending the run with the
 * reason when it names an undeclared group or a group itself.
 */
export async function resolveModuleOption(rootDir: string, value: string): Promise<ModulePath> {
  const config = await loadConfig(rootDir);
  try {
    return parseModulePath(value, config.modules?.groups);
  } catch (error) {
    if (!(error instanceof ModulePathError)) throw error;
    log.error(error.message);
    process.exit(1);
    throw error;
  }
}

export async function resolveModuleNamespace(moduleDir: string): Promise<string> {
  const pkgPath = join(moduleDir, "package.json");
  if (!(await pathExists(pkgPath))) return "unknown";
  const pkg = await readJsonFile<{ name: string }>(pkgPath);
  // "@sample-petstore/sample-petstore-petstore" → "sample-petstore-petstore"
  return pkg.name.replace(/^@[^/]+\//, "");
}

/**
 * Parse the Orval-generated mutation function to find path parameter names.
 * Searches for `const { ...fields } = props` in the mutation options function
 * and returns the first field that isn't "data" or "params".
 *
 * @example
 * - `const { data } = props` → returns null (body-only mutation)
 * - `const { petId } = props` → returns "petId" (path-param-only mutation)
 * - `const { username, data } = props` → returns "username" (path-param + body)
 */
export async function findMutationPathParam(
  rootDir: string,
  operationId: string,
): Promise<string | null> {
  const capitalizedOp = operationId.charAt(0).toUpperCase() + operationId.slice(1);
  const mutOptsFn = `get${capitalizedOp}MutationOptions`;

  // Search all packages for the generated mutation
  const packagesDir = join(rootDir, "packages");
  if (!(await pathExists(packagesDir))) return null;

  const packages = await readdir(packagesDir, { withFileTypes: true });
  for (const pkg of packages) {
    if (!pkg.isDirectory()) continue;
    const endpointsDir = join(packagesDir, pkg.name, "src", "generated", "endpoints");
    if (!(await pathExists(endpointsDir))) continue;

    const entries = await readdir(endpointsDir, { withFileTypes: true, recursive: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".ts")) continue;
      if (entry.name.endsWith(".msw.ts") || entry.name.endsWith(".zod.ts")) continue;

      const filePath = join(entry.parentPath ?? endpointsDir, entry.name);
      const content = await readFile(filePath, "utf-8");
      if (!content.includes(mutOptsFn)) continue;

      const idx = content.indexOf(mutOptsFn);
      const slice = content.slice(idx, idx + 2000);
      const match = slice.match(/const\s*\{\s*([^}]+)\}\s*=\s*props/);
      if (!match) continue;

      const fields = match[1]
        .split(",")
        .map((f) => f.trim().split(":")[0].trim())
        .filter((f) => f !== "data" && f !== "params");

      return fields.length > 0 ? fields[0] : null;
    }
  }

  return null;
}

// ── Snapshot-based entity lookup ──

export async function findEntityFromSnapshot(
  rootDir: string,
  entityName: string,
): Promise<ExtractedEntity | null> {
  const packagesDir = join(rootDir, "packages");
  if (!(await pathExists(packagesDir))) return null;

  const entries = await readdir(packagesDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const snapshotPath = join(packagesDir, entry.name, ".openapi-snapshot.json");
    if (!(await pathExists(snapshotPath))) continue;

    const snapshot = await readJsonFile<OpenAPISnapshot>(snapshotPath);
    const entity = snapshot.entities?.find((e) => e.name === entityName);
    if (entity) return entity;
  }
  return null;
}

// ── Filter parameter analysis ──

export interface FilterFieldInfo {
  /** Filter key used in CrudList.filters.values, e.g. "name.contains" */
  filterKey: string;
  /** Component to use: TextFilter, NumberFilter, etc. */
  component: string;
  /** Display label for the filter */
  label: string;
  /** Base field name (e.g. "name", "status") */
  field: string;
  /** Operator suffix (e.g. "contains", "equals") */
  operator: string;
  /** For FacetedFilter: enum options */
  options?: string[];
  /** For DateRangeFilter: the paired gte/lte keys */
  pairedKey?: string;
  /** Value type for type-safe casting */
  valueType: "string" | "number" | "boolean" | "date" | "dateRange" | "array";
  /** All available text operators for this field (used by UnifiedTextFilter grouping) */
  textOperators?: string[];
}

/** Text filter field info for UnifiedTextFilter grouping */
export interface TextFilterFieldInfo {
  field: string;
  operators: string[];
  defaultOperator: string;
}

// Operator suffixes that are valid for text search
const TEXT_OPERATOR_SUFFIXES = ["contains", "notContains", "equals", "notEquals", "startsWith", "endsWith"];

// Map operator suffix to SearchOperator enum key.
// Every suffix a filter can carry needs an entry: a miss is substituted downstream rather than
// left empty (the NumberFilter branch falls back to GREATER_THAN_OR_EQUAL), so an absent operator
// queries the other direction while compiling and reporting nothing.
const SUFFIX_TO_ENUM_KEY: Record<string, string> = {
  contains: "CONTAINS",
  notContains: "NOT_CONTAINS",
  equals: "EQUALS",
  notEquals: "NOT_EQUALS",
  startsWith: "STARTS_WITH",
  endsWith: "ENDS_WITH",
  greaterThan: "GREATER_THAN",
  lessThan: "LESS_THAN",
  greaterThanOrEqualTo: "GREATER_THAN_OR_EQUAL",
  lessThanOrEqualTo: "LESS_THAN_OR_EQUAL",
  in: "IN",
  notIn: "NOT_IN",
  between: "BETWEEN",
  notBetween: "NOT_BETWEEN",
  isNull: "IS_NULL",
  isNotNull: "IS_NOT_NULL",
};

// System params to exclude from filter generation
const SYSTEM_PARAMS = new Set(["ids", "page", "size", "sort"]);
// Audit field prefixes to exclude by default
const AUDIT_PREFIXES = ["createdBy.", "updatedBy.", "deletedTimestamp."];

export function parseFilterParams(
  queryParams: QueryParam[],
  entityFields: EntityField[],
): FilterFieldInfo[] {
  const result: FilterFieldInfo[] = [];
  const fieldMap = new Map(entityFields.map((f) => [f.name, f]));
  const processed = new Set<string>();

  // Pre-process: group params by base field
  const paramsByField = new Map<string, QueryParam[]>();
  for (const qp of queryParams) {
    // Skip system params
    if (SYSTEM_PARAMS.has(qp.name)) continue;
    // Skip id sub-params
    if (qp.name.startsWith("id.")) continue;
    // Skip audit fields
    if (AUDIT_PREFIXES.some((prefix) => qp.name.startsWith(prefix))) continue;

    const dotIdx = qp.name.indexOf(".");
    const baseField = dotIdx > 0 ? qp.name.slice(0, dotIdx) : qp.name;
    const existing = paramsByField.get(baseField) ?? [];
    existing.push(qp);
    paramsByField.set(baseField, existing);
  }

  for (const [baseField, params] of paramsByField) {
    if (processed.has(baseField)) continue;
    processed.add(baseField);

    const entityField = fieldMap.get(baseField);
    const operatorNames = params.map((p) => {
      const dot = p.name.indexOf(".");
      return dot > 0 ? p.name.slice(dot + 1) : "";
    });

    // Capitalize first letter for label
    const label = baseField.charAt(0).toUpperCase() + baseField.slice(1);

    // Rule 1: Boolean field
    if (entityField?.type === "boolean") {
      const equalsParam = params.find((p) => p.name.endsWith(".equals"));
      if (equalsParam) {
        result.push({
          filterKey: equalsParam.name,
          component: "ToggleFilter",
          label,
          field: baseField,
          operator: "equals",
          valueType: "boolean",
        });
      }
      continue;
    }

    // Rule 2a: Country field with .in → CountryFilter
    const isCountryField = /(?:country|countryCode)$/i.test(baseField);
    const inParam = params.find((p) => p.name.endsWith(".in"));
    if (isCountryField && inParam) {
      result.push({
        filterKey: inParam.name,
        component: "CountryFilter",
        label,
        field: baseField,
        operator: "in",
        valueType: "array",
      });
      continue;
    }

    // Rule 2b: Timezone field with .in or .contains → TimezoneFilter
    const isTimezoneField = /(?:timezone|timeZone)$/i.test(baseField);
    if (isTimezoneField && (inParam || params.find((p) => p.name.endsWith(".contains")))) {
      const tzParam = inParam ?? params.find((p) => p.name.endsWith(".contains"))!;
      result.push({
        filterKey: tzParam.name,
        component: "TimezoneFilter",
        label,
        field: baseField,
        operator: inParam ? "in" : "contains",
        valueType: inParam ? "array" : "string",
      });
      continue;
    }

    // Rule 2c: Has .in operator → FacetedFilter
    if (inParam) {
      result.push({
        filterKey: inParam.name,
        component: "FacetedFilter",
        label,
        field: baseField,
        operator: "in",
        options: entityField?.enum,
        valueType: "array",
      });
      continue;
    }

    // Rule 3: Date field with gte+lte pair → DateRangeFilter
    const isDateField =
      entityField?.format === "date-time" ||
      baseField.endsWith("At") ||
      baseField.endsWith("Date") ||
      baseField.endsWith("Time");
    const hasGte = operatorNames.includes("greaterThanOrEqualTo");
    const hasLte = operatorNames.includes("lessThanOrEqualTo");
    if (isDateField && hasGte && hasLte) {
      const gteParam = params.find((p) => p.name.endsWith(".greaterThanOrEqualTo"));
      const lteParam = params.find((p) => p.name.endsWith(".lessThanOrEqualTo"));
      if (gteParam && lteParam) {
        result.push({
          filterKey: gteParam.name,
          component: "DateRangeFilter",
          label,
          field: baseField,
          operator: "greaterThanOrEqualTo",
          pairedKey: lteParam.name,
          valueType: "dateRange",
        });
      }
      continue;
    }

    // Rule 4: Number field with comparison operators → NumberFilter
    const isNumericField =
      entityField?.type === "number" ||
      entityField?.type === "integer" ||
      entityField?.format === "int32" ||
      entityField?.format === "int64" ||
      entityField?.format === "double" ||
      entityField?.format === "float";
    const hasComparison = operatorNames.some((op) =>
      ["greaterThan", "lessThan", "greaterThanOrEqualTo", "lessThanOrEqualTo"].includes(op),
    );
    if (isNumericField && hasComparison) {
      const firstParam = params.find((p) =>
        p.name.endsWith(".greaterThanOrEqualTo") || p.name.endsWith(".equals"),
      ) ?? params[0];
      result.push({
        filterKey: firstParam.name,
        component: "NumberFilter",
        label,
        field: baseField,
        operator: firstParam.name.slice(firstParam.name.indexOf(".") + 1),
        valueType: "number",
      });
      continue;
    }

    // Rule 5: Has .contains → TextFilter with .contains
    const containsParam = params.find((p) => p.name.endsWith(".contains"));
    if (containsParam) {
      // Collect all text-applicable operators for this field
      const textOps = operatorNames
        .filter((op) => TEXT_OPERATOR_SUFFIXES.includes(op))
        .sort((a, b) => TEXT_OPERATOR_SUFFIXES.indexOf(a) - TEXT_OPERATOR_SUFFIXES.indexOf(b));
      result.push({
        filterKey: containsParam.name,
        component: "TextFilter",
        label,
        field: baseField,
        operator: "contains",
        valueType: "string",
        textOperators: textOps.length > 0 ? textOps : ["contains"],
      });
      continue;
    }

    // Rule 6: .equals + entity has enum → FacetedFilter
    const equalsParam = params.find((p) => p.name.endsWith(".equals"));
    if (equalsParam && entityField?.enum) {
      result.push({
        filterKey: equalsParam.name,
        component: "FacetedFilter",
        label,
        field: baseField,
        operator: "equals",
        options: entityField.enum,
        valueType: "string",
      });
      continue;
    }

    // Rule 7: .equals only → TextFilter
    if (equalsParam) {
      // Collect all text-applicable operators for this field
      const textOps = operatorNames
        .filter((op) => TEXT_OPERATOR_SUFFIXES.includes(op))
        .sort((a, b) => TEXT_OPERATOR_SUFFIXES.indexOf(a) - TEXT_OPERATOR_SUFFIXES.indexOf(b));
      result.push({
        filterKey: equalsParam.name,
        component: "TextFilter",
        label,
        field: baseField,
        operator: "equals",
        valueType: "string",
        textOperators: textOps.length > 0 ? textOps : ["equals"],
      });
      continue;
    }
  }

  return result;
}

const PLACEHOLDER_FIELDS: FieldInfo[] = [
  {
    name: "id",
    capitalizedName: "Id",
    label: "ID",
    tsType: "string",
    formComponent: "TextField",
    inputType: "text",
    component: "Text",
    options: [],
    defaultValue: '""',
    isForeignKey: false,
    fkEntityField: null,
    isSystemField: true,
    isI18nPair: false,
    baseFieldName: null,
  },
  {
    name: "name",
    capitalizedName: "Name",
    label: "Name",
    tsType: "string",
    formComponent: "TextField",
    inputType: "text",
    component: "Text",
    options: [],
    defaultValue: '""',
    isForeignKey: false,
    fkEntityField: null,
    isSystemField: false,
    isI18nPair: false,
    baseFieldName: null,
  },
];

/** How a generated list can draw its rows: as a table, or as a grid of cards. */
const LIST_PRESENTATIONS = ["table", "cards"] as const;

export const scaffoldCrudCommand = new Command("scaffold")
  .description("Generate CRUD widgets into an FSD module's widgets/ layer")
  .argument("<entity>", "Entity name (e.g., product, user)")
  .option(
    "--module <dir>",
    "Target FSD module directory (relative to modules/)",
  )
  .option(
    "--output <dir>",
    "Custom output directory (overrides --module, relative to cwd)",
  )
  .option(
    "--native",
    "Generate the mobile entity screen set (EntityList / push detail / full-screen form + expo-router routes)",
  )
  .option(
    "--app <dir>",
    "Target Expo app under apps/ for route files (with --native)",
  )
  .option("--blocks", "Also lay down a page.blocks.tsx departure file beside the page, once, for the author to write")
  .option("--menu-group <key>", "The menu group the screen's entry joins (its key in the menu file), at the end of the group; default: before the menu marker")
  .option("--menu-icon <name>", "The icon the screen's menu entry draws; imported into the menu file when it is not yet")
  .option("--list-presentation <kind>", `How the list draws its rows, as its design decided it: ${LIST_PRESENTATIONS.join(" or ")} (default table)`)
  .option("--view-toggle", "Offer a table list the reader's switch to the cards, as the design decided it (a cards list always has its switch and refuses the flag)")
  .option("--card-title <column>", "The key of the column that titles a card, as the design decided it; default the first column")
  .option("--status-badge <field>", "The enum or boolean field the detail header draws as the record's badge, as the design decided it; default the field named status, state or standing")
  .option("--text-filter <fields>", "Comma separated text fields the design's filters name; each gets a filter the reader types a part of (the generator otherwise leaves text fields to the keyword search)")
  .action(reportConfigError(scaffoldAction));

/** The options `simplix-react scaffold` takes. */
export interface ScaffoldOptions {
  /** Draw no progress spinner: the run is observed in capture mode. */
  quiet?: boolean;
  module?: string;
  output?: string;
  native?: boolean;
  app?: string;
  /** Lay down a page.blocks.tsx departure file beside the page, once, at the author's request. */
  blocks?: boolean;
  /** The menu group the screen's entry joins, as its design decided it. */
  menuGroup?: string;
  /** The icon the screen's menu entry draws, as its design decided it. */
  menuIcon?: string;
  /** How the list draws its rows, as its design decided it; the template reads `listCards`. */
  listPresentation?: string;
  /** Whether the list offers the reader a switch between the table and the cards. */
  viewToggle?: boolean;
  /** The key of the column that titles a card; the first column when absent. */
  cardTitle?: string;
  /** Comma separated text fields the design's filters name, each offered as a filter the reader types a part of. */
  textFilter?: string;
  /** The enum field the detail header draws as the record's badge; the status-named enum when absent. */
  statusBadge?: string;
}

/**
 * The scaffold options an origin command records: the module or output the files go to, the
 * list's design decisions and the menu placement.
 *
 * <p>The menu placement renders no generated file, and replaying it changes nothing while the
 * screen's entry is in the menu file. It is recorded so the origin is the whole command that laid
 * the screen down: a regeneration that finds the entry gone puts it back in the group and with the
 * icon the design decided, not before the marker with the configured icon.
 *
 * @param args the tokens of the origin command after `scaffold`, the entity first
 */
export function scaffoldOptionsFromOrigin(args: readonly string[]): ScaffoldOptions {
  const at = (name: string) => (args.indexOf(name) >= 0 ? args[args.indexOf(name) + 1] : undefined);
  return {
    module: at("--module"),
    output: at("--output"),
    listPresentation: at("--list-presentation"),
    viewToggle: args.includes("--view-toggle") ? true : undefined,
    cardTitle: at("--card-title"),
    textFilter: at("--text-filter"),
    statusBadge: at("--status-badge"),
    menuGroup: at("--menu-group"),
    menuIcon: at("--menu-icon"),
  };
}

/**
 * The origin flags that carry the menu placement. An origin is read back split on whitespace, so a
 * value holding a space would be recorded as something no regeneration reads back.
 *
 * @param options the scaffold options as typed or as an origin records them
 * @throws Error when a menu value holds whitespace
 */
export function menuOriginFlags(options: ScaffoldOptions): string {
  const flags: [string, string | undefined][] = [["--menu-group", options.menuGroup], ["--menu-icon", options.menuIcon]];
  return flags
    .map(([flag, value]) => {
      if (value === undefined || value === "") return "";
      if (/\s/.test(value)) throw new Error(`${flag} takes one word (a menu group key or an icon name), not "${value}"`);
      return ` ${flag} ${value}`;
    })
    .join("");
}

/**
 * What the list's design decisions come to once the standard is applied: a list drawn as cards
 * always offers the switch to the table, so the switch is a decision only for a table list.
 *
 * @param options the scaffold options as typed or as an origin records them
 */
export function listDecision(options: ScaffoldOptions): { readonly listCards: boolean; readonly viewToggle: boolean } {
  const listCards = options.listPresentation === "cards";
  return { listCards, viewToggle: listCards || options.viewToggle === true };
}

/**
 * Refuses the combination the standard leaves no room for: `--view-toggle` on a cards list, whose
 * switch is not a decision. An origin recorded before the standard may carry both flags and is
 * replayed without this check.
 *
 * @param options the scaffold options as typed on the command line
 * @throws Error when the list is drawn as cards and the switch is asked for as well
 */
export function assertListFlags(options: ScaffoldOptions): void {
  if (options.listPresentation === "cards" && options.viewToggle === true) {
    throw new Error("--view-toggle is for a table list: a list drawn as cards always offers the switch to the table, so leave the flag out");
  }
}

/**
 * The field the design names for the detail header's badge, checked against the record: it must be
 * one of the detail's enum or boolean fields, since the badge draws a value by its label and tone (a
 * boolean by the entity catalog's `values.<field>.true` / `.false` and the tones Meta declares).
 *
 * @param named the `--status-badge` value, or undefined when the design names none
 * @param detailFields the detail's fields with their contract kinds
 * @returns the field name, or undefined when none is named
 * @throws Error when the named field is not an enum field of the record
 */
export function statusBadgeFieldOf(named: string | undefined, detailFields: readonly FieldInfo[]): string | undefined {
  if (named === undefined || named === "") return undefined;
  const field = detailFields.find((f) => f.name === named);
  if (field?.contractKind !== "enum" && field?.contractKind !== "boolean") {
    const drawable = detailFields.filter((f) => f.contractKind === "enum" || f.contractKind === "boolean").map((f) => f.name);
    throw new Error(`--status-badge ${named}: the badge draws one of the record's enum or boolean fields (${drawable.join(", ") || "it has none"})`);
  }
  return named;
}

/** The origin flags that carry the list's design decisions, so a regeneration renders the same list. */
export function listOriginFlags(options: ScaffoldOptions): string {
  const { listCards, viewToggle } = listDecision(options);
  return [
    listCards ? " --list-presentation cards" : "",
    viewToggle && !listCards ? " --view-toggle" : "",
    options.cardTitle ? ` --card-title ${options.cardTitle}` : "",
    textFilterNames(options.textFilter).length > 0 ? ` --text-filter ${textFilterNames(options.textFilter).join(",")}` : "",
    options.statusBadge ? ` --status-badge ${options.statusBadge}` : "",
  ].join("");
}

/**
 * `simplix-react scaffold <entity>`: generates the entity's files, then runs the project's
 * `generated.after` commands. The commands belong here and not in {@link runScaffold}, which the
 * generated-state report runs in capture mode and a regeneration runs once per origin.
 */
async function scaffoldAction(entityArg: string, options: ScaffoldOptions): Promise<void> {
  assertListFlags(options);
  await runScaffold(entityArg, options);
  const rootDir = await requireProjectRoot(process.cwd());
  // The files are judged against SimpliX Meta before the project's steps run: a name path that
  // draws a key, a form that cannot create, or long text drawn on one line compiles and renders.
  if (!options.native) {
    const { runScreenCheck } = await import("./check-screen.js");
    await runScreenCheck(rootDir, [toKebabCase(toEntityName(entityArg))]);
  }
  await runAfterGenerate(rootDir);
}

/**
 * Generates one entity's widgets and pages: the body of `simplix-react scaffold <entity>`.
 *
 * <p>Exported so the generated-state report can run the same render in capture mode.
 */
export async function runScaffold(entityArg: string, options: ScaffoldOptions): Promise<void> {
  // Every source below is keyed by the entity's canonical spelling: the crud config's key, the
  // contract's key, the snapshot's `name`, the tag the meta source resolves. Normalising here is
  // what makes the argument's case a matter of taste rather than a matter of which half of the
  // output comes out wired.
  const entity = toEntityName(entityArg);
  if (options.listPresentation !== undefined && !(LIST_PRESENTATIONS as readonly string[]).includes(options.listPresentation)) {
    throw new Error(`--list-presentation takes ${LIST_PRESENTATIONS.join(" or ")}, not "${options.listPresentation}"`);
  }
  // Refused before anything is written, as the origin would record a value it cannot read back.
  menuOriginFlags(options);
  if (options.native) {
    // Dynamic import keeps the module graph acyclic (scaffold-native reuses
    // the metadata pipeline exported from this file).
    const { runNativeScaffold } = await import("./scaffold-native.js");
    await runNativeScaffold(entity, { module: options.module, app: options.app });
    return;
  }
  const rootDir = await requireProjectRoot(process.cwd());
  // Refused before anything is written: the screen's story goes to the configured directory.
  const scaffoldConfig = await loadConfig(rootDir);
  await assertOutputDirs(rootDir, scaffoldConfig);
  const referencePeeks = scaffoldConfig.references?.peeks;
  const entityKebab = toKebabCase(entity);
  const EntityPascal = toPascalCase(entity);

  // Resolve output directory
  let outputDir: string;
  let relativeOutput: string;
  let moduleDir: string | null = null;

  if (options.output) {
    // Explicit output overrides everything
    outputDir = resolve(rootDir, options.output);
    relativeOutput = options.output;
  } else if (options.module) {
    // FSD module specified → features/<entity>/; a grouped path's group comes from the config.
    const module = await resolveModuleOption(rootDir, options.module);
    moduleDir = moduleDirOf(rootDir, module);
    outputDir = resolve(moduleDir, "src", "widgets", entityKebab);
    relativeOutput = join("modules", ...module.path.split("/"), "src", "widgets", entityKebab);
  } else {
    // Auto-detect: find available modules
    const moduleDirs = await findModuleDirs(rootDir);
    if (moduleDirs.length === 1) {
      // Single module → use it
      moduleDir = resolve(rootDir, "modules", ...moduleDirs[0].split("/"));
      outputDir = resolve(moduleDir, "src", "widgets", entityKebab);
      relativeOutput = join("modules", ...moduleDirs[0].split("/"), "src", "widgets", entityKebab);
      log.info(`Auto-detected module: ${moduleDirs[0]}`);
    } else if (moduleDirs.length > 1) {
      log.error("Multiple modules found. Specify --module <dir>:");
      for (const dir of moduleDirs) {
        log.step(dir);
      }
      process.exit(1);
      return;
    } else {
      log.error(
        "No modules/ directory found. Create a module first:\n" +
        "  simplix-react add-module <name>",
      );
      process.exit(1);
      return;
    }
  }

  const spinner = ora({ text: `Searching for ${entity} schema...`, isSilent: options.quiet === true }).start();

  try {
    // A domain whose package exports the DTO meta output is read from SimpliX Meta, which states what
    // the emitted zod text cannot: which DTO a form is, what a parent contributes to it, and
    // whether the backend can order a list by a column. The dynamic import keeps the module
    // graph acyclic: the source is written against the contracts declared here.
    const { loadMetaScaffoldSource } = await import("../meta/scaffold-source.js");
    const metaSource = await loadMetaScaffoldSource(rootDir, entity);
    const contractOptions: ContractKindOptions = { peeks: referencePeeks, relationFields: relationsOf(metaSource) };
    const { loadMetaHolders } = await import("../meta/scaffold-source.js");
    const metaHolders = metaSource ? await loadMetaHolders(rootDir, entity) : [];

    const schemaResult = await findSchemaFile(rootDir, entity);

    // Load snapshot early so it can serve as field fallback
    const extractedEntity = await findEntityFromSnapshot(rootDir, entity);

    let fields: FieldInfo[];
    let packageName: string | null = null;
    if (metaSource) {
      spinner.text = `Read ${entity} from SimpliX Meta (${metaSource.domain})`;
      fields = metaSource.fields;
      packageName = (await metaDomainPackageName(rootDir, metaSource.domain)) ?? schemaResult?.packageName ?? null;

      if (fields.length === 0) {
        // A placeholder id/name pair here would be a widget set built on two invented fields,
        // reported as a successful scaffold. SimpliX Meta states what the entity holds, and for these
        // it states nothing a screen can render.
        spinner.fail(`No renderable fields for ${entity}`);
        log.error(
          `SimpliX Meta states no scalar field for "${entity}" (${metaSource.tag}): it ` +
          "carries no request body and answers with no record. Write the screen by hand, or " +
          "add the DTO the entity is read and written as.",
        );
        process.exit(1);
        return;
      }
    } else if (schemaResult) {
      spinner.text = `Found schema at ${schemaResult.path}`;
      fields = parseSchemaFields(schemaResult.content, entity);
      packageName = schemaResult.packageName;

      if (fields.length === 0 && extractedEntity?.fields.length) {
        // Fallback: use snapshot fields (covers read-only entities with no Body schema)
        fields = entityFieldsToFieldInfo(extractedEntity.fields);
      }
      if (fields.length === 0) {
        log.warn(
          "Could not parse fields from schema. Generating with placeholder fields.",
        );
        fields = PLACEHOLDER_FIELDS;
      }
    } else {
      spinner.text = "No schema found, generating with placeholder fields...";
      fields = PLACEHOLDER_FIELDS;
    }

    // Apply mandated list-column ordering + visibility (INV#18). Run before
    // any downstream consumer of `fields` (tree display fields, ctx) so the
    // category/hideInList tags are available everywhere.
    fields = orderAndCategorizeFields(fields);

    // Resolve actual hook names from crud.config.ts, and from SimpliX Meta for a meta domain that
    // has none: a hand-written entry wins for every role it names, and a figure role it leaves out
    // comes from Meta.
    const crudConfig = await findCrudConfigForEntity(rootDir, entity);
    const roles = scaffoldRoles(crudConfig, metaSource?.roles);

    const ops =
      !crudConfig && metaSource
        ? metaSource.operations
        : await parseEntityOperations(rootDir, entity);

    const toHookName = (opId: string) =>
      `use${opId.charAt(0).toUpperCase()}${opId.slice(1)}`;
    const hookList = roles?.list ? toHookName(roles.list) : null;
    const hookGet = roles?.get ? toHookName(roles.get) : null;
    const hookGetForEdit = roles?.getForEdit ? toHookName(roles.getForEdit) : null;
    const hookCreate = roles?.create
      ? toHookName(roles.create)
      : null;
    const hookUpdate = roles?.update
      ? toHookName(roles.update)
      : null;
    const hookDelete = roles?.delete
      ? toHookName(roles.delete)
      : null;
    const hookOrder = roles?.order
      ? toHookName(roles.order as string)
      : null;
    const hookTree = roles?.tree
      ? toHookName(roles.tree)
      : null;

    const fieldNameList = fields.map((f) => f.name).join(", ");
    const hasEnumFields = fields.some((f) => f.component === "Select");
    const hasDateFields = fields.some((f) => f.component === "Date");
    const hasBooleanFields = fields.some((f) => f.component === "Boolean");
    const hasTextareaFields = fields.some((f) => f.component === "Textarea");

    // Detect path param names for update/delete mutations. SimpliX Meta states them outright; the
    // Orval path reads them back out of the generated mutation.
    const updatePathParam = metaSource
      ? metaSource.updatePathParam ?? null
      : crudConfig?.update
        ? await findMutationPathParam(rootDir, crudConfig.update)
        : null;
    const deletePathParam = metaSource
      ? metaSource.deletePathParam ?? `${entity}Id`
      : crudConfig?.delete
        ? await findMutationPathParam(rootDir, crudConfig.delete)
        : `${entity}Id`;

    // Resolve row ID field from the entity's get operation path param.
    // e.g. "/sites/:id" → "id", "/users/:username" → "username"
    const getOp = extractedEntity?.operations.find((o) => o.role === "get");
    const pathParamMatch = getOp?.path.match(/:(\w+)(?:\/|$)/);
    const rowIdField = metaSource?.rowIdField ?? pathParamMatch?.[1] ?? "id";
    const filterFields = metaSource
      ? metaSource.filters
      : extractedEntity
        ? parseFilterParams(extractedEntity.queryParams, extractedEntity.fields)
        : [];

    // Detect orderField from the order operation's own body
    let orderField: string | null = metaSource?.orderField ?? null;
    if (!orderField && hookOrder && extractedEntity) {
      const orderOp = extractedEntity.operations.find(
        (o) => o.role === "order",
      );
      // bodySchema is { type: "array", items: { properties: { id, displayOrder } } }
      const itemProps = orderOp?.bodySchema?.items?.properties;
      if (itemProps) {
        const nonIdField = Object.keys(itemProps).find(
          (k) => k !== "id" && k !== rowIdField,
        );
        orderField = nonIdField ?? null;
      }
    }

    // Separate text filters for UnifiedTextFilter grouping (legacy Toolbar)
    const textFilters = filterFields.filter((f) => f.component === "TextFilter");
    const nonTextFilters = filterFields.filter((f) => f.component !== "TextFilter");

    // Build UnifiedTextFilter field definitions (legacy Toolbar)
    const textFilterFields: TextFilterFieldInfo[] = textFilters.map((f) => {
      const ops = (f.textOperators ?? [f.operator]).map((op) => SUFFIX_TO_ENUM_KEY[op] ?? op);
      const defaultOp = SUFFIX_TO_ENUM_KEY[f.operator] ?? f.operator;
      return { field: f.field, operators: ops, defaultOperator: defaultOp };
    });

    // Build unified FilterBar definitions
    interface FilterBarDefItem {
      type: string;
      field: string;
      operators?: string[];
      defaultOperator?: string;
      options?: string[];
      isText?: boolean;
      isNumber?: boolean;
      isFaceted?: boolean;
      isToggle?: boolean;
      isDateRange?: boolean;
      isCountry?: boolean;
      isTimezone?: boolean;
    }

    const filterBarDefs: FilterBarDefItem[] = [];
    for (const f of filterFields) {
      switch (f.component) {
        case "TextFilter": {
          const ops = (f.textOperators ?? [f.operator]).map((op) => SUFFIX_TO_ENUM_KEY[op] ?? op);
          const defaultOp = SUFFIX_TO_ENUM_KEY[f.operator] ?? f.operator;
          filterBarDefs.push({ type: "text", field: f.field, operators: ops, defaultOperator: defaultOp, isText: true });
          break;
        }
        case "NumberFilter": {
          const op = SUFFIX_TO_ENUM_KEY[f.operator] ?? "GREATER_THAN_OR_EQUAL";
          filterBarDefs.push({ type: "number", field: f.field, operators: [op], defaultOperator: op, isNumber: true });
          break;
        }
        case "FacetedFilter":
          filterBarDefs.push({ type: "faceted", field: f.field, options: f.options, isFaceted: true });
          break;
        case "ToggleFilter":
          filterBarDefs.push({ type: "toggle", field: f.field, isToggle: true });
          break;
        case "DateRangeFilter":
          filterBarDefs.push({ type: "dateRange", field: f.field, isDateRange: true });
          break;
        case "CountryFilter":
          filterBarDefs.push({ type: "country", field: f.field, isCountry: true });
          break;
        case "TimezoneFilter":
          filterBarDefs.push({ type: "timezone", field: f.field, isTimezone: true });
          break;
      }
    }

    // ── Display name field detection (for all entities) ──
    // The delete confirmation names the record with it, so a positional guess puts a foreign
    // key (identical on every row) into the dialog. A field SimpliX Meta pairs with an `…I18n`
    // sibling is the human-facing text by construction, and the meta source answers with it.
    const commonNameFields = ["name", "title", "label", "displayName"];
    const displayNameField = metaSource?.displayNameField
      ?? fields.find((f) =>
        commonNameFields.includes(f.name) && f.tsType === "string",
      )?.name
      ?? fields.find((f) =>
        f.tsType === "string" && f.name !== rowIdField,
      )?.name
      ?? null;

    const nameFieldNames = metaSource?.displayNameFields ?? (displayNameField ? [displayNameField] : []);

    // ── Tree entity detection ──
    const hasTree = ops.hasTree || !!hookTree;

    let treeParentIdField: string | null = null;
    let treeSortOrderField: string | null = null;
    let treeDisplayNameField: string | null = null;
    let treeSearchFields: string[] = [];
    let treeDisplayFields: FieldInfo[] = [];

    if (hasTree) {
      // Detect parentId field
      treeParentIdField = fields.find((f) => f.name === "parentId")?.name
        ?? fields.find((f) => f.name.toLowerCase().includes("parent") && f.name.toLowerCase().endsWith("id"))?.name
        ?? "parentId";

      // Detect sort order field
      treeSortOrderField = orderField
        ?? fields.find((f) => ["sortOrder", "displayOrder", "orderIndex"].includes(f.name))?.name
        ?? "sortOrder";

      // Display name field: prefer common name fields, then the field SimpliX Meta pairs with an
      // `…I18n` sibling, and fall back to the first string field only when neither answers.
      const commonNameFields = ["name", "title", "label", "displayName"];
      treeDisplayNameField = metaSource?.displayNameField
        ?? fields.find((f) =>
          commonNameFields.includes(f.name) && f.tsType === "string",
        )?.name
        ?? fields.find((f) =>
          f.tsType === "string" && f.name !== rowIdField && f.name !== treeParentIdField,
        )?.name
        ?? "name";

      // Search fields: string fields excluding id and parentId
      treeSearchFields = fields
        .filter((f) => f.tsType === "string" && f.name !== rowIdField && f.name !== treeParentIdField)
        .map((f) => f.name);

      // Display fields: fields for tree columns (exclude id, parentId, sortOrder
      // and any field hidden by the mandated column ordering pass so that
      // @first resolves to the first VISIBLE tree column)
      const filteredFields = fields.filter((f) =>
        f.name !== rowIdField &&
        f.name !== treeParentIdField &&
        f.name !== treeSortOrderField &&
        !f.hideInList,
      );
      const displayNameIdx = filteredFields.findIndex((f) => f.name === treeDisplayNameField);
      if (displayNameIdx > 0) {
        const [nameField] = filteredFields.splice(displayNameIdx, 1);
        filteredFields.unshift(nameField);
      }
      treeDisplayFields = filteredFields;
    }

    const hasTreeReorder = hasTree && !!hookUpdate && !!treeSortOrderField;
    const hasTreeMove = hasTree && !!hookUpdate && !!treeParentIdField;
    const updateMutationKey = updatePathParam ?? rowIdField;

    // ── List/tree row DTO resolution (INV#30) ──
    // The list row is the per-operation response DTO (e.g. CompanyListDTO),
    // NOT the entity's detail modelType. Resolve from the snapshot by role and
    // only emit a DTO import when we can both name the type AND import it.
    const listOp =
      extractedEntity?.operations?.find((o) => o.role === "list") ??
      extractedEntity?.operations?.find((o) => o.role === "search");
    const treeOp = extractedEntity?.operations?.find((o) => o.role === "tree");
    const metaListRowType = metaSource?.listRowType ?? null;
    const metaTreeRowType = metaSource?.treeRowType ?? null;
    const listRowType = metaSource
      ? (packageName && metaListRowType ? metaListRowType : null)
      : packageName && listOp?.responseEntityType ? listOp.responseEntityType : null;
    const treeRowType = metaSource
      ? (packageName && metaTreeRowType ? metaTreeRowType : null)
      : packageName && (treeOp?.responseEntityType ?? listOp?.responseEntityType)
        ? (treeOp?.responseEntityType ?? listOp?.responseEntityType)
        : null;

    const entityPlural = `${entity}s`;
    // Columns and card lines render the list row, so they are limited to what the list
    // projection returns; the full set stays available to the form and detail templates.
    const listDtoFields = metaSource
      ? metaSource.rowProperties ?? null
      : await readListDtoFieldNames(rootDir, listRowType);
    // An enum column shows a translated label only if it can name its enum, and the row type
    // is where that name is written. Fields the row type does not declare keep no name, so
    // their badge falls back to the constant rather than asking for a key nothing defines.
    const withEnumType = (f: FieldInfo) => {
      if (f.component !== "Select") return f;
      const declared = listDtoFields?.get(f.name)?.replace(/\[\]|\s|\|\s*null|\|\s*undefined/g, "");
      return declared && /^[A-Z]\w*$/.test(declared) ? { ...f, enumTypeName: declared } : f;
    };
    // A plain field is left out of the columns because its `…I18n` twin renders it. A list
    // projection that returns the resolved text and not the map leaves neither, so the row loses
    // the column it is named by, and the table then shows everything about a record except
    // which record it is.
    // A row the contract states is drawn from its own DTO, which carries what the server derives
    // for a row (a standing, a last-seen time, a referenced record's name) and no request body states.
    // A field the request body also states keeps that definition, which carries its format.
    const byName = new Map(fields.map((f) => [f.name, f]));
    const projected = metaSource?.rowFields
      ? projectRowFields(metaSource.rowFields, byName)
      : listDtoFields ? fields.filter((f) => listDtoFields.has(f.name)) : fields;
    const projectedNames = new Set(projected.map((f) => f.name));
    const namesRow = (f: FieldInfo) =>
      f.name === displayNameField || (f.fkEntityField != null && [`${f.fkEntityField}Name`, `${f.fkEntityField}DisplayName`].includes(displayNameField ?? ""));
    const listFields = projected
      .map((f) => (f.isI18nPair && !projectedNames.has(`${f.name}I18n`) ? { ...f, isI18nPair: false } : f))
      .map(withEnumType)
      // The first column names the row and is the card's title on a phone, so the record's
      // display name leads and the order of the rest is kept.
      // A reference drawn by the display name (`ownerId` shown as `ownerName`) is that column.
      .sort((a, b) => Number(namesRow(b)) - Number(namesRow(a)));
    // Each entity whose records point back at this one is a sub-list in the detail, forced to the
    // open record's key. Its columns are the holder's own row fields, drawn as its list draws them.
    const maskedSuffix = scaffoldConfig.scaffold?.maskedSuffix;
    const { holders, holderColumnsHooks } = await screenHoldersOf({
      rootDir,
      entity,
      metaHolders,
      moduleDir: moduleDir ?? undefined,
      groups: scaffoldConfig.modules?.groups,
      exclude: scaffoldConfig.scaffold?.holders?.[entity]?.exclude,
      context: {
        packageOf: async (holderEntity, domain) =>
          (await metaDomainPackageName(rootDir, domain)) ?? (await findSchemaFile(rootDir, holderEntity))?.packageName ?? null,
        peeks: referencePeeks,
        defaultSortFields: scaffoldConfig.scaffold?.defaultSortFields,
        maskedSuffix,
      },
    });
    const tabHolders = tabHoldersOf(holders, holderColumnsHooks);
    // The order the list opens in when no reorder owns it: never the row's key. A stamp it names
    // keeps its column and its period filter (see withSortKeyShown).
    const defaultSort = chooseDefaultSort({ declared: metaSource?.defaultSort, candidates: scaffoldConfig.scaffold?.defaultSortFields, fields: listFields, rowIdField });
    const filterSourceFields = [...fields, ...(metaSource?.detailFields ?? [])];
    const referencePickers = scaffoldConfig.scaffold?.referencePickers;
    // A reference leads: relations come right after the identifier in the mandated column order,
    // and the record a list is read by is the first thing an operator narrows to.
    const contractFilters = [
      ...referenceFiltersOf(filterFields, filterSourceFields, referencePickers),
      ...contractFiltersOf(nonTextFilters, filterSourceFields, defaultSort?.field),
      ...textContractFiltersOf(filterFields, textFilterNames(options.textFilter), entity),
    ];
    const listFacets = facetsOf(contractFilters, filterSourceFields, referencePickers);
    // The generated access rule of each operation a control leads to (`createJobPositionAccess`),
    // which the domain barrel exports from SimpliX Meta. Absent where the domain is not on meta.
    const accessOf = (opId: string | undefined) => (metaSource && opId ? `${opId}Access` : null);
    const listContractFields = withUnmaskedFlagged(withSortKeyShown(withContractKinds(listFields, rowIdField, contractOptions), defaultSort), maskedSuffix);
    const ctx = {
      accessCreate: accessOf(roles?.create),
      accessUpdate: accessOf(roles?.update),
      accessOrder: accessOf(roles?.order as string | undefined),
      accessDelete: accessOf(roles?.delete),
      holders: tabHolders.holders,
      // The column hook of each holder's own list, parallel to `holders`; a holder without one keeps no tab.
      holderColumnsHooks: tabHolders.holderColumnsHooks,
      // One import per package naming each hook and access rule once, however many tabs use it.
      holderImports: holderImportsOf(tabHolders.drawn),
      // Whether any holder's tab sends a keyword search, which is what imports the search key.
      holdersKeywordSearch: tabHolders.drawn.some((one) => one.hasKeywordSearch),
      EntityPascal,
      entityKebab,
      entity,
      entityPlural,
      fields: withContractKinds(fields.map(withRequiredInForm), rowIdField, contractOptions),
      // A detail draws what the get route answers with, which holds what the server derives
      // (a standing, a display name, a last-seen time) and no request body states.
      detailFields: withUnmaskedFlagged(withContractKinds(withStatedLengths(detailFieldsOf(metaSource?.detailFields ?? fields, rowIdField), byName), rowIdField, contractOptions), maskedSuffix),
      // The enum the detail header draws as the record's standing.
      statusField: withContractKinds(metaSource?.detailFields ?? fields, undefined, contractOptions).find(
        (f) => f.contractKind === "enum" && /(^|[a-z])(status|state|standing)$/i.test(f.name),
      )?.name,
      // The enum field the design names for the header badge instead, where it names one.
      statusBadgeField: statusBadgeFieldOf(options.statusBadge, withContractKinds(metaSource?.detailFields ?? fields, undefined, contractOptions)),
      listFields: listContractFields,
      // The columns the list draws, by name in the order the fields arrive; a hand edit reorders or trims the list's COLUMNS.
      columns: columnsOf(listContractFields),
      // The default figure tiles, from what the entity's Meta says it counts and sums.
      figureTiles: figureTilesOf({
        statusCounts: metaSource?.statusCounts,
        aggregates: metaSource?.aggregates,
        hooks: { statusCounts: roles?.statusCounts ? toHookName(roles.statusCounts) : null, aggregates: roles?.aggregates ? toHookName(roles.aggregates) : null },
        fields: withContractKinds([...listFields, ...(metaSource?.detailFields ?? fields)], rowIdField, contractOptions),
        rowIdField,
      }),
      // The time range counts, wired by the page template wherever the blocks switch the region on.
      timeBuckets: metaSource?.timeBuckets,
      packageName,
      listRowType,
      treeRowType,
      hookList,
      hookGet,
      hookGetForEdit,
      hookCreate,
      hookUpdate,
      hookDelete,
      hookOrder,
      hookTree,
      // The edit read as a request function, for a write made outside the form (a tree row moved
      // under another parent sends the whole record back with one field changed).
      fetchGetForEdit: roles?.getForEdit ?? null,
      treeTakesParams: metaSource?.treeTakesParams === true,
      treeOrderParentParam: metaSource?.treeOrderParentParam ?? null,
      orderField,
      defaultSort,
      // A list that reorders by drag owns the order: the form leaves the field out and a create
      // sends the default, an edit the record's own.
      formOrderField: hookOrder && orderField ? orderField : undefined,
      updatePathParam,
      updateMutationKey,
      deletePathParam,
      entityPath: metaSource?.entityPath ?? extractedEntity?.path ?? `/api/v1/${entity}`,
      // The name the Meta domain exports that path under, which a template imports rather than typing the route.
      entityPathExport: metaSource?.entityPathExport,
      fieldNameList,
      rowIdField,
      // The detail panel names the two stamps outright, and a record that declares neither does
      // not compile with them. Four of this application's detail DTOs are such records.
      // Read off the fields the detail is drawn from: a create DTO never carries the stamps.
      hasAuditFields:
        (metaSource?.detailFields ?? fields).some((f) => f.name === "createdAt") &&
        (metaSource?.detailFields ?? fields).some((f) => f.name === "updatedAt"),
      hasList: ops.hasList,
      hasForm: ops.hasCreate || ops.hasUpdate,
      hasDetail: ops.hasGet,
      hasCreate: ops.hasCreate,
      hasUpdate: ops.hasUpdate,
      hasDelete: ops.hasDelete,
      hasTree,
      hasTreeReorder,
      hasTreeMove,
      treeParentIdField,
      treeSortOrderField,
      displayNameField,
      // Every part of the record's name in order; one field when the entity declares no more.
      displayNameFields: nameFieldNames,
      // The same parts with their contract kinds, so a screen draws an enum by its label and a
      // time in the installation's zone when it names the record.
      nameContractFields: withContractKinds(nameFieldsOf(nameFieldNames, [...(metaSource?.detailFields ?? []), ...fields, ...listFields]), rowIdField, contractOptions),
      treeDisplayNameField,
      treeSearchFields,
      treeDisplayFields,
      hasEnumFields,
      hasDateFields,
      hasBooleanFields,
      hasTextareaFields,
      filters: nonTextFilters,
      contractFilters,
      hasMoneyFilter: contractFilters.some((filter) => filter.money !== undefined),
      hasFilters: filterFields.length > 0,
      // The list's search box sends its text as the keyword search, which only a route whose
      // search DTO marks keyword fields accepts; any other route answers it with a parse error.
      hasKeywordSearch: metaSource?.keywordSearch ?? false,
      // The list's design decisions: cards instead of a table, the table/cards switch, and the
      // column that titles a card.
      ...listDecision(options),
      cardTitle: options.cardTitle ?? "",
      listFacets,
      listFacetImports: facetImportsOf(listFacets),
      filterBarDefs,
      textFilterFields,
      hasTextFilters: textFilterFields.length > 0,
      firstTextField: textFilterFields[0]?.field ?? "",
      firstTextDefaultOp: textFilterFields[0]?.defaultOperator ?? "CONTAINS",
    };

    // Resolve module namespace early (needed by tree/form templates)
    const moduleNamespace = moduleDir ? await resolveModuleNamespace(moduleDir) : entity;
    const hasListDetail = (hasTree || ctx.hasList) && ctx.hasDetail;
    const moduleName = moduleDir ? basename(moduleDir) : entity;
    // Detect i18n field presence and build pairs array for template
    const i18nFieldPairs: { i18nFieldName: string; plainFieldName: string }[] = [];
    for (const f of fields) {
      if (f.baseFieldName !== null) {
        i18nFieldPairs.push({ i18nFieldName: f.name, plainFieldName: f.baseFieldName });
      }
    }
    const hasI18nFields = i18nFieldPairs.length > 0;
    const projectConfig = await loadConfig(rootDir);
    const i18nLocales = projectConfig.i18n?.locales ?? ["en", "ko", "ja"];
    // Every field a figure tile narrows is a filter of the list too, so the bar shows the press.
    ctx.contractFilters = withTileFilters(ctx.contractFilters, ctx.figureTiles);
    // The fields a form writes, read by the form widget and by the story's form panel alike.
    const formFields = formFieldsOf(ctx.fields, ctx.formOrderField);
    // A field only a verb moves is not in the form; a create still sends the default Meta states for it.
    const verbOnlyCreateDefaults = verbOnlyCreateDefaultsOf(ctx.fields, metaSource?.createFields, metaSource?.createRequired);
    // A reference the form edits is picked from a search of the referenced entity, where the
    // project names one for that entity; a key it names none for is a typed id, which
    // `simplix-react check-screen` reports.
    const formPickers = pickersOf(formFields, scaffoldConfig.scaffold?.referencePickers);
    // Sample rows a generated story draws, shared through the context so the story template
    // reads the same fields the screen templates do.
    const fixtureRowsJson = JSON.stringify(fixtureRows([...ctx.detailFields, ...ctx.listFields, ...formFields], rowIdField, entityKebab, 3, i18nLocales), null, 2);
    const fullCtx = { ...ctx, formFields, verbOnlyCreateDefaults, formPickers, formPickerImports: pickerImportsOf(formPickers), moduleNamespace, moduleName, entityIcon: "FileTextIcon", hasListDetail, hasI18nFields, i18nFieldPairs, i18nLocales, fixtureRowsJson };

    // The project's own templates win where it has written any, for the widgets as for the pages.
    // A module in a group an app claims is drawn from that app's templates; any other from the top-level ones.
    const modulePath = moduleDir ? modulePathOf(rootDir, moduleDir) : undefined;
    const scaffoldApp = appFor(projectConfig, { moduleGroup: modulePath?.includes("/") ? modulePath.split("/")[0] : undefined });
    const templateSettings = templatesFor(projectConfig, scaffoldApp);
    const projectTemplates = await loadProjectTemplates(rootDir, templateSettings.from, scaffoldApp, templatesOption(projectConfig, "from", scaffoldApp));
    const files = renderWidgetFiles(ops, hasTree, fullCtx, projectTemplates);
    // The arguments that lay these files down again, recorded after each fingerprint so the
    // generated-state report can re-render them and tell an untouched file from a stale one.
    const origin =
      (moduleDir ? `scaffold ${entityKebab} --module ${modulePathOf(rootDir, moduleDir)}` : `scaffold ${entityKebab} --output ${relativeOutput}`) +
      listOriginFlags(options) +
      menuOriginFlags(options);
    // A widget is laid down whole; its blocks files are written only when the author asks.
    const widgetBlocks = options.blocks ? renderWidgetBlocks(files, fullCtx, projectTemplates) : {};

    spinner.text = "Generating CRUD widgets...";

    // What the screen's widget files hold once this run is done: a render this run wrote, or the
    // author's file where it kept one. The module-level support files (dependencies, the subjects
    // map, the widgets catalogue) are judged against this and never against a render that was
    // thrown away, so an edited widget that no longer needs one cannot bring it back.
    const held: string[] = [];
    for (const [fileName, content] of Object.entries(files)) {
      const filePath = join(outputDir, fileName);
      // A widget whose template stamps it is rewritten while nobody has touched it, as a page is.
      const stamped = content.includes(GENERATED_PAGE_MARKER) ? stampFingerprint(content, origin) : content;
      if (stamped !== content) {
        const outcome = await writeStampedGenerated(rootDir, filePath, stamped);
        if (outcome.outcome !== "written") log.warn(`${fileName}: ${outcome.outcome}`);
        held.push(outcome.held);
        continue;
      }
      if (await pathExists(filePath)) {
        held.push(await readFile(filePath, "utf-8"));
        log.warn(`Skipping ${fileName} - file already exists`);
        continue;
      }
      await writeFileWithDir(filePath, stamped);
      held.push(stamped);
    }
    for (const [fileName, content] of Object.entries(widgetBlocks)) {
      const filePath = join(outputDir, fileName);
      // Widget blocks are tracked like the widget: a stamped template is rewritten while untouched
      // and merged once edited; an unstamped project template is still laid down once.
      const stamped = content.includes(GENERATED_PAGE_MARKER) ? stampFingerprint(content, origin) : content;
      if (stamped !== content) {
        const outcome = await writeStampedGenerated(rootDir, filePath, stamped);
        if (outcome.outcome !== "written") log.warn(`${fileName}: ${outcome.outcome}`);
        held.push(outcome.held);
      } else if (!(await pathExists(filePath))) {
        await writeFileWithDir(filePath, content);
        held.push(content);
      } else {
        noteKeptRender(filePath, content);
        held.push(await readFile(filePath, "utf-8"));
      }
    }

    // The design reference's frame for this screen, from the story template beside the page
    // template, rendered with the same context. Tracked like a screen file: rewritten while
    // untouched, kept once customised.
    const storyTemplate = projectTemplates.get(STORY_TEMPLATE);
    const storiesDir = templateSettings.storiesDir;
    if (storyTemplate !== undefined && storiesDir) {
      const storyPath = resolve(rootDir, storiesDir, storyFileFor(templateSettings.story, entityKebab, `${entityKebab}.stories.tsx`));
      const named = (pattern: string | undefined) => pattern?.replaceAll("{entity}", entityKebab).replaceAll("{Entity}", EntityPascal);
      const storyCtx = { ...fullCtx, storyId: named(templateSettings.story?.id), storyTitle: named(templateSettings.story?.title) ?? `Generated/${EntityPascal}` };
      const outcome = await writeGenerated(rootDir, storyPath, renderTemplate(storyTemplate, storyCtx), origin);
      log.info(`${outcome} story ${relative(rootDir, storyPath)}`);
    }

    // The route the list is reached through, where the module's group names an app to route it in.
    const routeGroup = moduleDir ? modulePathOf(rootDir, moduleDir).split("/")[0] : undefined;
    const routeTarget = routeGroup !== undefined && modulePathOf(rootDir, moduleDir!).includes("/") ? projectConfig.routes?.[routeGroup] : undefined;
    if (moduleDir && routeTarget && ctx.hasList && !routeTarget.except?.includes(entityKebab)) {
      const route = await writeRoute({
        rootDir,
        moduleDir,
        target: routeTarget,
        templates: projectTemplates,
        ctx: fullCtx,
        entityKebab,
        entityPlural: ctx.entityPlural,
        accessList: accessOf((roles?.list ?? roles?.search) as string | undefined) ?? undefined,
        listAccess: metaSource?.listAccess,
        plural: metaSource?.plural,
        origin,
        menu: { group: options.menuGroup, icon: options.menuIcon },
      });
      log.info(`${route.outcome} route ${relative(rootDir, route.file)}${route.menuInserted ? ", menu entry added" : ""}`);
      if (route.subject) logSubjectWrite(route.subject);
    }

    if (moduleDir) {
      // Auto-update widgets/index.ts with entity exports
      await updateWidgetsIndex(moduleDir, entityKebab, fullCtx, files["index.ts"]);

      // Pages generation (reuse i18nLocales loaded above)
      const locales = i18nLocales;

      // A list with no record of its own is still a page where its rows open a record another
      // screen draws: the page is the list, and its blocks supply the record beside it.
      const blocksOnDisk = await pathExists(join(moduleDir, "src", "pages", entityKebab, `${PAGE_BLOCKS_TEMPLATE}.tsx`));
      const recordInBlocks = listOnlyPage(ctx, templateFor(projectTemplates, "crud-page", crudPageTemplate), options.blocks === true || blocksOnDisk);
      const pageCtx = recordInBlocks ? { ...fullCtx, recordInBlocks: true, hasListDetail: true } : fullCtx;
      const pages = await generatePages(rootDir, moduleDir, entityKebab, pageCtx, projectTemplates, origin, options.blocks === true);
      if (pages.written.length > 0) {
        log.info(`Generated ${pages.written.length} page files`);
      }
      if (pages.empty.length > 0) {
        // The widgets are on disk and are what they should be; what does not exist is a screen
        // to reach them through. Saying so here is the difference between a scaffold a person
        // finishes by hand and one they discover when the dev server cannot resolve the import.
        const active = Object.entries(ops)
          .filter(([, on]) => on)
          .map(([role]) => role.replace("has", "").toLowerCase());
        spinner.fail(`No page generated for ${EntityPascal}`);
        log.error(
          `${pages.empty.map((one) => `pages/${entityKebab}/${one}`).join(", ")} rendered ` +
          `empty and was not written. A generated page is a list with a detail panel or a ` +
          `creation hub, and ${entity} offers neither: its operations are ` +
          `${active.length > 0 ? active.join(", ") : "none"}. The widgets in ` +
          `${relativeOutput} are generated - write the page against them by hand, or give the ` +
          `entity the get operation its detail panel reads.`,
        );
        process.exit(1);
        return;
      }

      // Module-level updates
      await updatePagesIndex(moduleDir, entityKebab, pageCtx);
      await updateModuleIndex(moduleDir);

      // Everything the module holds beside the screen's own files is judged against what the
      // screen's files hold after this run (see `held`), and is touched only where it is missing.
      const screenFiles = [...held, ...pages.onDisk];

      // Dependencies the screen's files import and the module does not yet resolve.
      // The entity's own domain package and every domain package a holder's sub-list imports.
      // A holder tab drawn by another module's column hook imports that module's package too.
      const holderModules = holderColumnsHooks.flatMap((one) => (one && !one.from.startsWith(".") ? [one.from.replace(/\/widgets$/, "")] : []));
      const domainPackages = [packageName, ...holders.map((one) => one.packageName), ...holderModules].filter((one): one is string => one !== null);
      const addedDeps = await ensureModuleDeps(moduleDir, domainPackages, await kitDependency(rootDir, templateSettings.from), screenFiles, readPackageGraph(rootDir));
      if (addedDeps.length > 0) {
        log.info("Added dependencies:");
        for (const dep of addedDeps) {
          log.step(dep);
        }
      }

      // The subjects map is laid down only for a file that imports it: a page gated on the
      // generated access rules reads no hand-kept permission map, and a module that keeps its own
      // elsewhere is not handed an empty second one.
      if (screenFiles.some(importsSubjects)) {
        await ensureSubjectsFile(moduleDir);
      }

      // The widgets catalogue is registered, and its files laid down, only where a file reads it:
      // a registration naming files nobody wrote fails the module's translation load, and one
      // nobody reads is an entry the author has to take out again after every run.
      if (screenFiles.some((content) => readsWidgetsNamespace(content, moduleNamespace))) {
        await ensureWidgetsLocaleFiles(moduleDir, locales);
        await updateLocalesIndex(moduleDir, locales);
      }
      // The entity's default keys go into the catalogue only for a file that reads them. A file that
      // reads the catalogue for keys of its own (`page.note`) leaves the entity's block out, and
      // putting it in is a change to a file the author keeps.
      if (screenFiles.some((content) => readsEntityKeys(content, entity))) {
        await updateLocaleJsons(moduleDir, entity, EntityPascal, locales, ops, hasTree);
      }
      await ensureTsupPagesEntry(moduleDir);
      await ensurePackageJsonPagesExport(moduleDir);
    }

    spinner.succeed(`CRUD widgets + pages generated for ${EntityPascal}`);

    const activeOps = Object.entries(ops)
      .filter(([, v]) => v)
      .map(([k]) => k.replace("has", "").toLowerCase());
    log.info(`Operations: ${activeOps.join(", ")}`);

    if (metaSource && metaSource.unreachableRoles.length > 0) {
      // No generated screen offers a multi-select, so nothing sends these requests. They are
      // named here rather than left to be discovered as endpoints nobody calls.
      log.warn(
        `${entity}: the backend offers ${metaSource.unreachableRoles.join(", ")}, which no ` +
        "generated screen reaches - a multi-select toolbar is written by hand.",
      );
    }

    const skipped: string[] = [];
    if (!ops.hasList) skipped.push("list (no list operation)");
    if (!ops.hasCreate && !ops.hasUpdate) skipped.push("form (no create/update)");
    if (!ops.hasGet) skipped.push("detail (no get operation)");
    if (skipped.length > 0) {
      log.info(`Skipped: ${skipped.join(", ")}`);
    }

    log.info("");
    log.info("Generated files (FSD widgets/ layer):");
    for (const fileName of Object.keys(files)) {
      log.step(`${relativeOutput}/${fileName}`);
    }
    if (packageName) {
      log.info("");
      log.info(`Domain package: ${packageName}`);
    }
    log.info(`Fields detected: ${fields.map((f) => f.name).join(", ")}`);
    if ((metaSource?.createStructured ?? []).length > 0) {
      log.warn(
        `${entity}: the create body requires ${metaSource?.createStructured?.map((one) => `"${one}"`).join(", ")}, which no generated control draws. ` +
          "The form file must build it in its submit; `check-screen` fails until it names it.",
      );
    }
    for (const [key, path] of Object.entries(metaSource?.inferredReferenceNames ?? {})) {
      // Loud on purpose: the path resolves against the model, but nothing says the serializer writes it.
      log.warn(
        `${entity}: "${key}" is drawn by "${path}", guessed from the nested record's field names. ` +
        "The referenced entity declares no `nameFields`; declare them in the backend so the name is not a guess.",
      );
    }
    for (const [key, name] of Object.entries(metaSource?.inferredReferenceNameFields ?? {})) {
      log.warn(
        `${entity}: "${key}" is drawn by "${name}", the field its referenced entity is named by: the reference states no \`nameField\`. ` +
          "Declare it on the reference in the backend so the pairing is not a guess.",
      );
    }
    const contractFields = [...fullCtx.listFields, ...fullCtx.detailFields, ...fullCtx.fields, ...holders.flatMap((one) => one.fields)];
    for (const note of unreadPeekEntriesOf(contractFields, referencePeeks)) log.warn(`${entity}: ${note}`);
    for (const [key, name] of Object.entries(metaSource?.undeclaredReferences ?? {})) {
      log.warn(
        `${entity}: "${key}" is drawn as a reference by "${name}", although SimpliX Meta declares no reference for it. ` +
          "Declare the reference in the backend (`@References`), so its target and its peek are stated rather than guessed from the name.",
      );
    }
    log.info("");
    log.info("FSD Architecture:");
    log.step("packages/            → domain logic (schemas, hooks) - no UI");
    log.step("modules/src/widgets/ → CRUD widgets");
    log.step("modules/src/pages/   → page components (auto-generated)");
    log.step("modules/src/shared/  → shared UI, lib, config");
    log.info("");
    if (!routeTarget) log.info("Next: wire up routes in your app to use the generated pages");
  } catch (err) {
    spinner.fail(`Failed to scaffold CRUD for ${entity}`);
    // A config file that cannot be loaded is the project's to fix: reportConfigError prints it once.
    if (err instanceof ConfigLoadError) throw err;
    log.error(String(err));
    process.exit(1);
  }
}
