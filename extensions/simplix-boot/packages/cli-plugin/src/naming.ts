import type {
  OpenApiNamingStrategy,
  EntityNameContext,
  OperationContext,
  ResolvedOperation,
} from "@simplix-react/cli";

/** The entity name in kebab case, the form its words take in an address. */
function toKebabCase(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

function toCamelCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .split(/[-_\s]+/)
    .map((w, i) =>
      i === 0
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
    )
    .join("");
}

/**
 * Spells a name in the plural by its ending, as the collection hooks of an entity are named.
 *
 * @remarks
 * The rule reads the last letters only and keeps no table of irregular words: a consonant and `y`
 * take `ies` (`VisitorCompany` → `VisitorCompanies`); `x`, `ch`, `sh`, `ss`, `us` and `is` take `es`
 * (`Status` → `Statuses`, `Analysis` → `Analysises`); any other `s` is read as a plural already
 * (`SiteSettings`); everything else takes `s`. Appending `s` alone named a collection
 * `VisitorCompanys` and a settings document `SiteSettingss`.
 *
 * @param name - The singular name, in any case style
 * @returns The plural of `name`
 */
export function pluralize(name: string): string {
  if (/[^aeiou]y$/i.test(name)) return `${name.slice(0, -1)}ies`;
  if (/(x|ch|sh|ss|us|is)$/i.test(name)) return `${name}es`;
  if (/s$/i.test(name)) return name;
  return `${name}s`;
}

/**
 * Build a set of entity kebab-name prefixes for fuzzy path matching.
 * When the tag-derived entity name has a qualifier suffix (e.g., "PolicyOverview" → "policy-overview"),
 * the path may only contain the base resource name ("policy").
 * Returns a set containing all progressively shorter prefixes (excluding the full name, which is matched exactly).
 *
 * Example: "policy-overview" → Set{"policy"}
 * Example: "access-control-unit" → Set{"access-control", "access"}
 */
function buildEntityPrefixes(entityKebab: string): Set<string> {
  const parts = entityKebab.split("-");
  const prefixes = new Set<string>();
  for (let len = parts.length - 1; len >= 1; len--) {
    prefixes.add(parts.slice(0, len).join("-"));
  }
  return prefixes;
}

/**
 * Whether a path segment is one the API's own root contributes rather than one naming a resource.
 *
 * Every Boot path opens `/api/v1/…`, so these segments are present under every entity and say
 * nothing about which one. They have to be excluded wherever a segment is read as part of an
 * entity's name: an entity whose own first word is one of them — `apiClient` splits to the prefix
 * `api` — otherwise matches the root, and the rest of the base path is then read as an action on
 * it. The operation loses its `get` role, which takes the detail widget, the CRUD page and the
 * page barrel's only contents with it.
 *
 * @param segment the kebab-case path segment
 * @returns whether the segment belongs to the API root
 */
function isApiRootSegment(segment: string): boolean {
  return segment === "api" || /^v\d+$/.test(segment);
}

/**
 * Whether a path segment spells part of the entity's own name rather than an action.
 *
 * A path may spread the entity across segments — `userSecurityProfile` is served at
 * `/user/security-profile`, whose trailing segment is the entity's tail, not something done to
 * it. Reading that tail as an action gives every operation on the resource the same derived
 * name, and two of them then declare the same response type.
 *
 * @param segment the kebab-case path segment
 * @param entityKebab the entity name in kebab case
 * @returns whether the segment belongs to the entity's name
 */
function isEntityNameSegment(segment: string, entityKebab: string): boolean {
  return (
    segment === entityKebab ||
    entityKebab.startsWith(`${segment}-`) ||
    entityKebab.endsWith(`-${segment}`)
  );
}

/**
 * Scan path segments backwards to find a custom action suffix.
 * Skips params, the entity's kebab-case name, API prefix, and version segments.
 * Returns the camelCase action name, or undefined if no action found.
 *
 * Examples:
 * - /api/v1/access-point/{id}/unpair → "unpair"
 * - /api/v1/access-point/{id}/pair/{targetId} → "pair"
 * - /api/v1/access-point → undefined
 *
 * @remarks
 * One segment names the action, and the hook is `<action><Entity>`. The segments between the entity
 * and that one are not read, so what the action is done to does not reach the name unless the
 * segment itself says it: `POST /access-point/{id}/schedules/{scheduleId}/remove` is
 * `removeAccessPoint`, which reads as removing the access point. An address whose action is done to
 * something other than the entity spells that in its last segment (`.../remove-schedule` is
 * `removeScheduleAccessPoint`). PUT, PATCH and DELETE read their last segment the same way.
 */
function findActionSuffix(segments: string[], entityName: string): string | undefined {
  const entityKebab = toKebabCase(entityName);
  const entityPrefixes = buildEntityPrefixes(entityKebab);
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    if (seg.startsWith("{")) continue;
    if (isEntityNameSegment(seg, entityKebab) || entityPrefixes.has(seg) || isApiRootSegment(seg)) return undefined;
    return toCamelCase(seg);
  }
  return undefined;
}

/**
 * The words of an entity name, and between each two of them whether an address may join them.
 *
 * A word ends where a lower-case letter meets an upper-case one, where a letter meets a digit, and
 * where an acronym meets the word after it (`SSOProvider` is `sso` and `provider`). Two ordinary
 * words are always apart in an address, by a hyphen or a segment. A digit or an acronym is written
 * both ways: the backend generator's lodash kebab case gives `oauth-2-client` for `OAuth2Client`,
 * and a person writes `oauth2-client`, so the words beside one may be joined or apart.
 *
 * A name that holds any other character (`Visit_Type`) is not split: it is one word, its kebab case
 * (`visit_type`), and is found only where an address spells exactly that.
 *
 * @param entityName the entity name, in camel or Pascal case
 * @returns the lower-case words and, for each gap between two of them, whether it may be closed
 */
function entityWords(entityName: string): { words: string[]; joinable: boolean[] } {
  if (/[^A-Za-z0-9]/.test(entityName)) return { words: [toKebabCase(entityName)], joinable: [] };
  const pascal = entityName.charAt(0).toUpperCase() + entityName.slice(1);
  const parts = pascal.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g) ?? [pascal];
  const ordinary = (part: string) => /^[A-Z]?[a-z]+$/.test(part);
  return {
    words: parts.map((part) => part.toLowerCase()),
    joinable: parts.slice(1).map((part, at) => !(ordinary(parts[at]) && ordinary(part))),
  };
}

/**
 * Every spelling of the entity a run of address segments may be, as one pattern.
 *
 * The segments are joined with hyphens before they are tested, so a segment boundary counts as a
 * hyphen. The last word may be in the plural (`/account-events` for `AccountEvent`): a collection is
 * often served under its plural, and without this a sub-path under it (`/account-events/counts`) is
 * read as the collection itself.
 *
 * @param entityName the entity name, in camel or Pascal case
 * @returns a pattern that matches exactly the entity's spellings
 */
function entitySpelling(entityName: string): RegExp {
  const { words, joinable } = entityWords(entityName);
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const last = words[words.length - 1];
  const lastForms = [...new Set([last, pluralize(last), `${last}s`])].map(escape).join("|");
  const leading = words.slice(0, -1).map((word, at) => `${escape(word)}${joinable[at] ? "-?" : "-"}`).join("");
  return new RegExp(`^${leading}(?:${lastForms})$`);
}

/**
 * Finds where the entity's name ends in an address.
 *
 * The entity's words are matched over whole consecutive segments, and a `{param}` segment between
 * them is skipped: an attachment of an agreement document is served at
 * `/agreement/document/{id}/attachment/…`, where the parent's id sits inside the entity's name.
 * Not finding the entity there read the parent's words after the parameter as an action, and the
 * hook repeated them: `getAgreementDocumentAttachmentDocumentAttachmentList`. The last word may be
 * in the plural (`/host/delegating-hosts`), and scope segments before the entity
 * (`/admin/audit/event`) are passed over.
 *
 * Where the name is spelled more than once, the entity is the first occurrence that a parameter
 * segment or the end of the address follows, and the last occurrence where none is. A later
 * spelling after the entity's id is a sub-path under it (`/audit/event/{id}/events` is the
 * sub-path `events`), and an earlier one followed by another segment is a scope
 * (`/user/admin/user/{id}` reads the second `user`).
 *
 * @param segments the address split at `/`
 * @param entityName the entity name, in camel case
 * @returns the index after the last segment of the entity's name, or nothing where the address
 * does not spell it
 */
function locateEntity(segments: string[], entityName: string): { end: number } | undefined {
  const spelling = entitySpelling(entityName);
  let last: number | undefined;
  for (let start = 0; start < segments.length; start++) {
    if (segments[start].startsWith("{") || isApiRootSegment(segments[start])) continue;
    let spelled = "";
    // Segments are added one at a time, a parameter skipped, and the run is tested after each: the
    // entity's words may cover several segments, so a run that does not spell it yet is extended,
    // and the first run that does ends the search from this start.
    for (let at = start; at < segments.length; at++) {
      if (segments[at].startsWith("{")) continue;
      spelled = spelled ? `${spelled}-${segments[at]}` : segments[at];
      if (spelling.test(spelled)) {
        const end = at + 1;
        if (end === segments.length || segments[end].startsWith("{")) return { end };
        last = end;
        break;
      }
    }
  }
  return last === undefined ? undefined : { end: last };
}

/**
 * Build a compound action name from all non-param segments after the entity.
 * Used for GET sub-path operations (e.g. statistics endpoints).
 *
 * Examples:
 * - /api/v1/event/statistics/summary → "summary"
 * - /api/v1/event/statistics/controller-ranking → "controllerRanking"
 * - /api/v1/event/statistics/controller/{id}/timeline → "controllerTimeline"
 * - /api/v1/event → undefined (no sub-path)
 *
 * @param segments the address, read from the entity on where the entity was located in it
 * @param entityName the entity name, in camel case
 * @param located whether {@link locateEntity} found the entity, which then stands first in `segments`
 */
function findGetSubpath(segments: string[], entityName: string, located: boolean): string | undefined {
  const entityKebab = toKebabCase(entityName);

  // Where the entity's segments end; the action parts are the segments after it.
  let entityEndIdx = located ? 0 : -1;

  // Prefix fallback: when entity name from tag has a qualifier suffix.
  //
  // A segment the API root contributes is never the end of the entity's name, however exactly it
  // spells one of its prefixes — see isApiRootSegment. Without that exclusion the fallback reads
  // the root as the entity and everything after it as an action.
  if (entityEndIdx < 0) {
    const prefixes = buildEntityPrefixes(entityKebab);
    for (let i = segments.length - 1; i >= 0; i--) {
      const seg = segments[i];
      if (!seg.startsWith("{") && !isApiRootSegment(seg) && prefixes.has(seg)) {
        entityEndIdx = i;
        break;
      }
    }
  }

  if (entityEndIdx < 0) return undefined;

  const actionParts: string[] = [];
  for (let i = entityEndIdx + 1; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg.startsWith("{")) {
      actionParts.push(toCamelCase(seg));
    }
  }

  if (actionParts.length === 0) return undefined;

  // When the entity match only covered a leading prefix of a compound entity
  // (prefix fallback above), the trailing path segments may simply complete the
  // entity name rather than name a custom action. e.g. entity "policyVersion"
  // with path /policy/{policyId}/version — "version" completes the entity and is
  // not an action. Detect this by checking the action segments against the
  // entity's trailing parts; if they match, there is no sub-path action.
  const entityParts = entityKebab.split("-");
  if (actionParts.length < entityParts.length) {
    const actionKebab = actionParts
      .map(p => p.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase())
      .join("-");
    const entityTail = entityParts.slice(-actionParts.length).join("-");
    if (actionKebab === entityTail) return undefined;
  }

  return actionParts[0] + actionParts.slice(1)
    .map(p => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
}

/**
 * NamingStrategy for simplix-boot style OpenAPI specs.
 *
 * Handles Boot conventions:
 * - Tag format: "scope.crud.EntityName" → camelCase entity name
 * - Auto-generated operationIds with numeric suffixes (get_16, create_16)
 * - CRUD path patterns: /search, /create, /{id}, /{id}/edit, /batch, etc.
 */
export const simplixBootNaming: OpenApiNamingStrategy = {
  resolveEntityName(context: EntityNameContext): string {
    if (!context.tag) return "";

    // Boot tag convention: "scope.crud.EntityName" or "scope.EntityName"
    const segments = context.tag.split(".");
    let entitySegment = segments[segments.length - 1];

    // A controller that declares no @Tag is tagged with its class name, so the suffix reaches the
    // entity and every hook of it — `useUpdateLocaleCurrentUserRestController`. The backend strips
    // the same suffixes when it derives an operation id, and `RestController` goes first: taking
    // `Controller` off `CurrentUserRestController` would leave `CurrentUserRest`.
    entitySegment = entitySegment.replace(/RestController$/, "").replace(/Controller$/, "");

    // PascalCase → camelCase
    return entitySegment.charAt(0).toLowerCase() + entitySegment.slice(1);
  },

  resolveOperation(context: OperationContext): ResolvedOperation {
    const entity = context.entityName;
    const pascal = entity.charAt(0).toUpperCase() + entity.slice(1);
    const method = context.method.toUpperCase();
    const entityKebab = toKebabCase(entity);

    // Read the address from the entity on: the scope before it and a parent's id between its words
    // name no action, so the rules below see the entity as one segment followed by its sub-path.
    const addressSegments = context.path.split("/").filter(Boolean);
    const located = locateEntity(addressSegments, entity);
    const pathSegments = located
      ? [entityKebab, ...addressSegments.slice(located.end)]
      : addressSegments;
    const path = located ? `/${pathSegments.join("/")}` : context.path;
    // Two counts, each for the rules that ask its question. Whether the address names one record
    // (a PATCH that updates it, a tree under it) reads every parameter, a parent's id before the
    // entity included. Whether the sub-path addresses the entity by its own id (a read or delete of
    // one) reads only the parameters after the entity. Every `{...}` counts, as `context.pathParams`
    // counts it: `{userId}-{size}` is two parameters.
    const addressParamCount = context.pathParams.length;
    const pathParamCount = located
      ? pathSegments.join("/").match(/\{[^}]+\}/g)?.length ?? 0
      : context.pathParams.length;
    const hasPathParam = pathParamCount > 0;

    // Extract the path suffix after the entity base path for pattern matching
    const lastParamIdx = path.lastIndexOf("/{");
    const pathAfterParam = lastParamIdx >= 0
      ? path.slice(path.indexOf("}", lastParamIdx) + 1)
      : "";
    const lastSegment = pathSegments[pathSegments.length - 1];

    // --- GET patterns ---
    if (method === "GET") {
      if (lastSegment === "search") {
        return { role: "list", hookName: `list${pluralize(pascal)}` };
      }
      if (pathAfterParam === "/edit") {
        return { role: "getForEdit", hookName: `get${pascal}ForEdit` };
      }
      // Tree pattern: /entity/tree or /entity/tree/{id}
      if (pathSegments.includes("tree")) {
        if (addressParamCount > 0) {
          return { role: "subtree", hookName: `get${pascal}Subtree` };
        }
        return { role: "tree", hookName: `get${pascal}Tree` };
      }
      // Custom GET sub-path: /entity/summary, /entity/controller/{id}/timeline
      // Check BEFORE simple get to avoid collision between GET /{id} and GET /sub-path/{param}
      const getAction = findGetSubpath(pathSegments, entity, located !== undefined);
      if (getAction) {
        const actionPascal = getAction.charAt(0).toUpperCase() + getAction.slice(1);
        // Item-level sub-resource GET (path ends with a path param) must be
        // distinct from its collection sibling (the same sub-path without the
        // trailing param), which otherwise collapses to the same hook name.
        // Disambiguate by the trailing param, mirroring the "...ById" convention.
        if (lastSegment.startsWith("{")) {
          const paramAction = toCamelCase(lastSegment.slice(1, -1));
          const paramPascal = paramAction.charAt(0).toUpperCase() + paramAction.slice(1);
          return {
            role: `${getAction}By${paramPascal}`,
            hookName: `get${pascal}${actionPascal}By${paramPascal}`,
          };
        }
        return { role: getAction, hookName: `get${pascal}${actionPascal}` };
      }
      if (hasPathParam && !pathAfterParam) {
        return { role: "get", hookName: `get${pascal}` };
      }
      // GET /entity (base path, no sub-path, no path param) → getAll
      // Distinct from GET /entity/search which is the paginated "list" role.
      // A read of one record at the base path (a settings document) is named for that record,
      // but keeps the role: `get` means one record by its path id to the mock generator and the
      // screen scaffold, and this read has no id.
      if (context.responseShape === "single") {
        return { role: "getAll", hookName: `get${pascal}` };
      }
      return { role: "getAll", hookName: `getAll${pluralize(pascal)}` };
    }

    // --- POST patterns ---
    if (method === "POST") {
      if (lastSegment === "create") {
        return { role: "create", hookName: `create${pascal}` };
      }
      if (lastSegment === "search") {
        return { role: "search", hookName: `search${pluralize(pascal)}` };
      }
      // Custom POST action: /entity/{id}/unpair, /entity/{id}/pair/{targetId}
      const postAction = findActionSuffix(pathSegments, entity);
      if (postAction) {
        return { role: postAction, hookName: `${postAction}${pascal}` };
      }
      return { role: "create", hookName: `create${pascal}` };
    }

    // --- PUT patterns ---
    if (method === "PUT") {
      // PUT with suffix after entity or param → custom action
      // e.g. /floor/{id}/zones, /floor/{id}/placements
      const entitySegment = entity.toLowerCase();
      const lastSegmentNormalized = toCamelCase(lastSegment).toLowerCase();
      const isEntityOrParam = lastSegment === entitySegment
        || lastSegmentNormalized === entitySegment
        || isEntityNameSegment(lastSegment, entityKebab)
        || lastSegment.startsWith("{");
      if (!isEntityOrParam) {
        const actionSuffix = toCamelCase(lastSegment);
        const actionPascal = actionSuffix.charAt(0).toUpperCase() + actionSuffix.slice(1);
        return {
          role: `update${actionPascal}`,
          hookName: `update${actionPascal}${pascal}`,
        };
      }
      return { role: "update", hookName: `update${pascal}` };
    }

    // --- DELETE patterns ---
    if (method === "DELETE") {
      if (lastSegment === "batch") {
        return { role: "batchDelete", hookName: `batchDelete${pluralize(pascal)}` };
      }
      // Standard DELETE addresses the entity by its own id and nothing else:
      // the path ends in a parameter and carries exactly that one parameter,
      // however many namespace segments precede it (/licensing/products/{productId}).
      if (lastSegment.startsWith("{") && pathParamCount === 1) {
        return { role: "delete", hookName: `delete${pascal}` };
      }
      // Anything else addresses something below the entity — a sub-resource
      // (/entity/{id}/groups/{groupId}) or an owned singleton (/entity/{id}/avatar).
      // The trailing resource segment names it, prefixed with "delete" so it
      // cannot collide with a POST custom action of the same name.
      const resourceSegments = pathSegments.filter(
        s => !s.startsWith("{") && s !== "api" && !/^v\d+$/.test(s),
      );
      if (resourceSegments.length > 1) {
        const action = toCamelCase(resourceSegments[resourceSegments.length - 1]);
        const actionPascal = action.charAt(0).toUpperCase() + action.slice(1);
        return { role: `delete${actionPascal}`, hookName: `delete${actionPascal}${pascal}` };
      }
      return { role: "delete", hookName: `delete${pascal}` };
    }

    // --- PATCH patterns ---
    if (method === "PATCH") {
      if (lastSegment === "batch") {
        return { role: "batchUpdate", hookName: `batchUpdate${pluralize(pascal)}` };
      }
      // PATCH with suffix after entity or param → custom action
      // e.g. /floor/order, /floor/{id}/password
      const entitySegment = entity.toLowerCase();
      const lastSegmentNormalized = toCamelCase(lastSegment).toLowerCase();
      const isEntityOrParam = lastSegment === entitySegment
        || lastSegmentNormalized === entitySegment
        || isEntityNameSegment(lastSegment, entityKebab)
        || lastSegment.startsWith("{");
      if (!isEntityOrParam) {
        const actionSuffix = toCamelCase(lastSegment);
        return {
          role: actionSuffix,
          hookName: `${actionSuffix}${pascal}`,
        };
      }
      // PATCH /entity (no param anywhere in the address) → multiUpdate
      if (addressParamCount === 0) {
        return { role: "multiUpdate", hookName: `multiUpdate${pluralize(pascal)}` };
      }
      return { role: "update", hookName: `update${pascal}` };
    }

    // Fallback
    return { role: context.operationId, hookName: context.operationId };
  },

  entitySpellings(entityName: string): string[] {
    // Every word apart, and every gap a digit or an acronym allows closed.
    const { words, joinable } = entityWords(entityName);
    const apart = words.join("-");
    const joined = words.reduce((text, word, at) => (at === 0 ? word : `${text}${joinable[at - 1] ? "" : "-"}${word}`), "");
    return apart === joined ? [apart] : [apart, joined];
  },

  locatesEntity(context: OperationContext): boolean {
    // The same lookup `resolveOperation` reads the address with, so the check reports exactly the
    // addresses whose names are read from segments that are not the entity's.
    return locateEntity(context.path.split("/").filter(Boolean), context.entityName) !== undefined;
  },
};
