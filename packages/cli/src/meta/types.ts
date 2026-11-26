// TypeScript mirror of SimpliX Meta served by `GET /dev/meta/dto`.
//
// This file has no logic — it is a structural mirror of the Java records under
// `dev.simplecore.simplix.web.meta.model` in spring-boot-starter-simplix. Every record there
// is annotated `@JsonInclude(NON_NULL)`, which drops a member from the wire only when its Java
// value is `null`. An unboxed primitive (`boolean`, `int`) is never `null`, so it is always
// present; a `List`/`Map` member is always constructed non-null by the generator, so it is
// always present too (as `[]` or `{}` when empty). Only a genuinely absent object or boxed
// value is dropped, and that is what the `?` below marks.

/**
 * Discriminated type reference. `kind` selects which other members are meaningful; unlisted
 * members are absent from the wire, mirroring `TypeRef`'s `@JsonInclude(NON_NULL)` fields.
 *
 * - `string` / `boolean` / `unknown` / `instant` / `date` / `file` / `binary` — `kind` only.
 * - `number` — integer vs. floating-point, per `integral`.
 * - `time` — a `LocalTime`-shaped value; `pattern` carries its format string when constrained.
 * - `enum` — `name` is the key into `DtoMeta.enums`.
 * - `ref` — `name` is the key into `DtoMeta.types`; `args` carries generic type arguments
 *   when the referenced type is itself generic.
 * - `param` — `name` is a type parameter of the enclosing generic type (see `TypeMeta.typeParams`).
 * - `container` — a built-in generic wrapper (`List`, `Map`, `Page`, `SimpliXApiResponse`);
 *   `args` holds its type arguments.
 * - `pick` — a structural subset of the type named by `of`, restricted to `fields`.
 */
export type TypeRef =
  | { kind: "string" | "boolean" | "unknown" | "instant" | "date" | "file" | "binary" }
  | { kind: "number"; integral: boolean }
  | { kind: "time"; pattern?: string }
  | { kind: "enum"; name: string }
  | { kind: "ref"; name: string; args?: TypeRef[] }
  | { kind: "param"; name: string }
  | { kind: "container"; name: string; args: TypeRef[] }
  | { kind: "pick"; of: string; fields: string[] };

/**
 * One jakarta validation constraint on a field.
 *
 * `value` is a JSON number for a numeric-bound `kind` sourced from `@Min`/`@Max`
 * (integral bounds), but a JSON **string** for the same `min`/`max` kind sourced from
 * `@DecimalMin`/`@DecimalMax` (arbitrary-precision decimal bounds) — the two annotations
 * share a `kind`, so the wire type of `value` is the only way to tell them apart.
 * `name` is populated only for `kind: "custom"`, carrying the annotation's simple name.
 */
export interface ConstraintMeta {
  kind: string;
  value?: number | string;
  name?: string;
}

/** Search capability of a field, read from `@SearchableField`. */
export interface SearchableMeta {
  operators: string[];
  sortable: boolean;
  entityField?: string;
  sortField?: string;
  /** Locale → the field the list is ordered by when this one is sorted in that language. */
  sortAlias?: Record<string, string>;
  /** Whether the route's keyword search matches this field; absent when it does not. */
  keyword?: boolean;
}

/** One serialized property of a DTO. `name` is the wire name after Jackson. */
export interface FieldMeta {
  name: string;
  type: TypeRef;
  required: boolean;
  nullable: boolean;
  /**
   * The entity the field points at, and the field of it the value matches (its identifier unless
   * stated). A reference by kind (`@ReferencesByKind`) states no `entity`: `kindField` names the
   * sibling field whose value picks the target, and `kinds` maps each value to an entity name.
   */
  reference?: {
    entity?: string;
    idField?: string;
    many: boolean;
    kindField?: string;
    kinds?: Record<string, string>;
    /**
     * Where a screen reads the referenced record's name, as a path from the holding DTO the
     * reference sits on: a property beside the key (`actorName`), or a path through a record the
     * DTO nests (`plan.name`). Emitted on the response DTOs that resolve it; absent elsewhere.
     */
    nameField?: string;
  };
  /** The value a new record starts the field with: a scalar, or an enum constant by name. */
  defaultValue?: string | number | boolean;
  description?: string;
  labelKey?: string;
  label?: string;
  /** The text `labelKey` resolves to per language code, for the locales the server declares it in. */
  labels?: Record<string, string>;
  constraints?: ConstraintMeta[];
  searchable?: SearchableMeta;
  /**
   * How a screen draws the value beyond its type: `"code"` for a field marked `@CodeValue`,
   * `"money"` for one marked `@MoneyValue`, `"secret"` for one a client writes and no response
   * returns (`@JsonProperty(access = WRITE_ONLY)`).
   */
  format?: string;
  /** For a `"money"` field: the currency and the decimal places its stored whole number carries. */
  money?: { currency: string; scale: number };
  /** For a boolean field: the status tone each of its values is drawn in (`"true"`, `"false"`). */
  tones?: Record<string, string>;
  /**
   * The value moves only through a verb of the entity (an enable, a withdraw) with its confirmation,
   * never through the edit form: a screen draws it and a form leaves it out.
   */
  verbOnly?: boolean;
}

/**
 * One DTO type. `fields` carries ONLY this type's own fields — inherited fields live on the
 * type named by `extends` and are not repeated here.
 */
export interface TypeMeta {
  javaClass: string;
  extends?: string;
  typeParams: string[];
  description?: string;
  fields: FieldMeta[];
}

export interface EnumValueMeta {
  name: string;
  labelKey?: string;
  /** The status tone a badge draws the value in (`success`, `danger`, ...), where the enum declares one. */
  tone?: string;
}

/** Enum registry entry. `labeled` marks the `{ value, label }` wire shape used by the UI layer. */
export interface EnumMeta {
  labeled: boolean;
  values: EnumValueMeta[];
}

/** One `hasPermission('GROUP', 'action')` term SimpliX Meta found inside an access expression. */
export interface PermissionTermMeta {
  group: string;
  action: string;
}

/**
 * Structured `@PreAuthorize` so the frontend never parses SpEL.
 *
 * An expression that is a flat chain of one operator also carries that `operator`, the
 * `permissions` terms in it, and `residual` when another term (a bean call, say) is left for the
 * server to decide.
 */
export type AccessMeta =
  | { kind: "permission"; group: string; action: string }
  | { kind: "authenticated" }
  | { kind: "public" }
  | {
      kind: "expression";
      raw: string;
      operator?: "or" | "and";
      permissions?: PermissionTermMeta[];
      residual?: boolean;
    };

/** A query or path parameter of an operation. */
export interface ParamMeta {
  name: string;
  type: TypeRef;
  required: boolean;
  description?: string;
}

/**
 * Request side of an operation. `searchDto` names the DTO whose `@SearchableField`s define
 * this operation's flattened search params.
 *
 * `body` is a `TypeRef` rather than a type name because a body is frequently a generic container —
 * `Set<XUpdateDTO>` for a multi-update, `List<XOrderDTO>` for a reorder. A bare name erases the
 * element type, leaving nothing to emit.
 */
export interface RequestMeta {
  body?: TypeRef;
  contentType?: string;
  query: ParamMeta[];
  path: ParamMeta[];
  searchDto?: string;
}

/** One handler method. `response` is the full container-wrapped `TypeRef`; absent means `void`. */
export interface OperationMeta {
  id: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  tag: string;
  summary?: string;
  response?: TypeRef;
  access: AccessMeta;
  request: RequestMeta;
  /** The order this operation's list opens in, as its own controller declares it. */
  defaultSort?: { field: string; direction?: "asc" | "desc" };
  /** The field this search operation's `GET <base>/counts` slices a window on, as its controller declares it. */
  timeAxis?: string;
}

/** Root SimpliX Meta document served by `GET /dev/meta/dto`. */
/** A record a field of another entity points back at this one through (an account's `positionId`). */
export interface EntityHolderMeta {
  entity: string;
  field: string;
  operators: string[];
  searchOperation?: string;
}

/** What SimpliX Meta says about one entity beyond its DTOs: what it is called and who holds it. */
export interface EntityMeta {
  javaClass?: string;
  idField?: string;
  /** The fields a record is named by on a screen, in the order the entity declares them; absent when it declares none. */
  nameFields?: string[];
  labelKey?: string;
  pluralKey?: string;
  /** Locale → the entity's name, singular. */
  label?: Record<string, string>;
  /** Locale → the entity's name, plural. */
  plural?: Record<string, string>;
  descriptionKey?: string;
  /** Locale → one sentence saying what the screen over this entity is for (the page description). */
  description?: Record<string, string>;
  holders?: EntityHolderMeta[];
  /** The order the entity's list opens in, where its backend declares one. */
  defaultSort?: { field: string; direction?: "asc" | "desc" };
  /** The fields GET <base>/status-counts?field= accepts, where the entity counts any. */
  statusCounts?: string[];
  /** The figures GET <base>/aggregates answers with, in its order, where the entity computes any. */
  aggregates?: { field: string; op: string }[];
}

/** The display name of an operation tag that is not named after an entity: a second surface over one. */
export interface TagMeta {
  labelKey?: string;
  pluralKey?: string;
  descriptionKey?: string;
  /** Locale → the surface's name, singular. */
  label?: Record<string, string>;
  /** Locale → the surface's name, plural. */
  plural?: Record<string, string>;
  /** Locale → one sentence saying what the screen over this surface is for. */
  description?: Record<string, string>;
}

export interface DtoMeta {
  version: number;
  enums: Record<string, EnumMeta>;
  types: Record<string, TypeMeta>;
  operations: OperationMeta[];
  /** Keyed by the entity's simple name, the last segment of its tag. */
  entities?: Record<string, EntityMeta>;
  /** Keyed by the tag. Only the tags the server names apart from their entity are listed. */
  tags?: Record<string, TagMeta>;
  extensions?: Record<string, unknown>;
}
