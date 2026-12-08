// The conventions a tag and its addresses keep so that every hook name is read from them alone.
//
// The naming strategy derives an entity from the tag and each hook name from the address. A tag
// that is a class name, an address that does not spell the entity, or two operations that read as
// one name all still generate, but under names nobody chose; the check names each such place so
// the backend can fix the source instead of the frontend living with the name.

import type { OpenApiNamingStrategy } from "../openapi/naming/naming-strategy.js";
import type { OperationMeta } from "./types.js";
import { toKebabCase } from "../utils/case.js";
import type { ResolvedMeta } from "./resolve.js";
import { entityNameOf, operationContext, resolveEndpoints } from "./generation/endpoint-gen.js";

/**
 * A convention the check holds a tag to.
 *
 * - `tag-form`: the tag is `<namespace>(.<namespace>)*.<Entity>`, with at least one namespace
 *   segment, the entity in PascalCase, and not a controller class name.
 * - `entity-in-address`: every operation's address spells the entity the tag names.
 * - `hook-name-collision`: no two operations of one tag resolve to one hook name.
 * - `base-single-read-beside-id-read`: a tag does not hold both a parameterless read of one record
 *   at its base and a read by id, which both want `get<Entity>`.
 */
export type ConventionRule =
  | "tag-form"
  | "entity-in-address"
  | "hook-name-collision"
  | "base-single-read-beside-id-read";

/** One place a tag breaks a {@link ConventionRule}. */
export interface ConventionViolation {
  rule: ConventionRule;
  tag: string;
  /** The operation's method, where the violation is one operation's. */
  method?: string;
  /** The operation's address, where the violation is one operation's. */
  path?: string;
  /** What is wrong, with the tag and the operations it concerns, and what to change. */
  message: string;
}

/** A namespace segment, then the entity: `visitor.self.HostSelf`. */
const TAG_FORM = /^[a-z][A-Za-z0-9]*(\.[a-z][A-Za-z0-9]*)*\.[A-Z][A-Za-z0-9]*$/;

/**
 * Check every tag SimpliX Meta states against the naming conventions.
 *
 * `tag-form` and `entity-in-address` read the tag and its addresses alone, so they cover the tags
 * no domain claims as well; a tag out of form is not read for `entity-in-address`, since it names
 * no entity to look for. `hook-name-collision` and `base-single-read-beside-id-read` are read
 * from the names the endpoint generator resolves, so they cover the domains the run generates
 * (`generated`) and no other: resolving a domain the run leaves alone could refuse the run.
 *
 * @param meta - SimpliX Meta sliced per domain, as `simplix-react meta` holds it after reading it
 * @param naming - The spec profile's naming strategy; one without `locatesEntity` skips
 *   `entity-in-address`
 * @param ignored - Whether `meta.ignoreTags` names a tag; such a tag is not checked
 * @param generated - The domains this run generates, whose hook names are checked
 * @returns every violation, ordered by tag and then by rule
 */
export function checkConventions(
  meta: ResolvedMeta,
  naming: OpenApiNamingStrategy,
  ignored: (tag: string) => boolean,
  generated: readonly string[],
): ConventionViolation[] {
  const violations: ConventionViolation[] = [];
  const tags: { tag: string; operations: OperationMeta[] }[] = [];

  for (const domain of meta.domains.values()) {
    for (const entity of domain.entities) tags.push({ tag: entity.tag, operations: entity.operations });
  }
  for (const name of generated) {
    const domain = meta.domains.get(name);
    if (!domain) continue;
    for (const entity of resolveEndpoints(domain, naming)) {
      if (ignored(entity.tag)) continue;
      for (const collision of entity.collisions) {
        const later = collision.later[0]!.operation;
        const outcomes = collision.later.map((one) =>
          one.ownName === undefined
            ? `${spell(one.operation)} gets no hook, since its operation id gives no free name`
            : `${spell(one.operation)} is named '${one.ownName}' from its operation id`,
        );
        violations.push({
          rule: "hook-name-collision",
          tag: entity.tag,
          method: later.method,
          path: later.path,
          message:
            `Tag '${entity.tag}': ${[collision.first, ...collision.later.map((one) => one.operation)].map(spell).join(", ")} ` +
            `resolve to one hook name, '${collision.name}'. ${spell(collision.first)} keeps it; ${outcomes.join("; ")}. ` +
            "Give each operation an address of its own.",
        });
      }
      const byId = entity.targets.filter((one) => one.role === "get").map((one) => spell(one.operation));
      for (const base of entity.targets.filter((one) => one.singleShapeWithheld && one.role === "getAll")) {
        violations.push({
          rule: "base-single-read-beside-id-read",
          tag: entity.tag,
          method: base.operation.method,
          path: base.operation.path,
          message:
            `Tag '${entity.tag}' holds a parameterless read of one record, ${spell(base.operation)}, beside the ` +
            `read by id ${byId.join(", ")}. Both want get<Entity>, so the base read is named '${base.name}'; ` +
            "split them: declare the base read a list, give it a sub-path, or merge the two.",
        });
      }
    }
  }
  for (const one of meta.unmatched) tags.push({ tag: one.tag, operations: one.operations });

  for (const { tag, operations } of tags) {
    if (ignored(tag)) continue;
    const form = tagFormProblem(tag);
    if (form) {
      // A tag out of form names no entity to look for, so its addresses are not read against one.
      violations.push({ rule: "tag-form", tag, message: `Tag '${tag}' ${form}; declare @Tag(name = "<namespace>.<Entity>") on the controller.` });
      continue;
    }
    if (!naming.locatesEntity) continue;
    const entity = entityNameOf(tag);
    const spellings = naming.entitySpellings?.(entity) ?? [toKebabCase(entity)];
    const kebab = spellings[0];
    const named = spellings.map((one) => `'${one}'`).join(" or ");
    const notes: string[] = [];
    if (spellings.length > 1) notes.push("or a spelling between them");
    if (kebab.includes("-")) notes.push(`or its words over consecutive segments, \`${kebab.replace(/-/g, "/")}\``);
    const split = notes.length > 0 ? ` (${notes.join(", ")})` : "";
    for (const operation of operations) {
      if (naming.locatesEntity(operationContext(operation, entity, undefined))) continue;
      violations.push({
        rule: "entity-in-address",
        tag,
        method: operation.method,
        path: operation.path,
        message:
          `Tag '${tag}': the address of ${spell(operation)} does not contain the entity ${named}${split}, so its ` +
          "hook name is read from segments that are not the entity's. Serve it under an address that contains the " +
          "entity, or move it to the tag of the entity its address names.",
      });
    }
  }

  return violations.sort(
    (left, right) =>
      (left.tag < right.tag ? -1 : left.tag > right.tag ? 1 : 0) || RULES.indexOf(left.rule) - RULES.indexOf(right.rule),
  );
}

/** The rules in the order a tag's violations are listed. */
const RULES: readonly ConventionRule[] = [
  "tag-form",
  "entity-in-address",
  "hook-name-collision",
  "base-single-read-beside-id-read",
];

/** What is wrong with a tag's form, or nothing where it keeps it. */
function tagFormProblem(tag: string): string | undefined {
  if (/Controller$/.test(tag)) {
    return (
      "is read as a controller class name rather than <namespace>.<Entity>: the generator strips the suffix " +
      "`Controller` from an entity name, so an entity whose own name ends in it is renamed"
    );
  }
  if (!tag.includes(".")) return "has no namespace segment before the entity";
  if (!TAG_FORM.test(tag)) {
    return "is not <namespace>.<Entity>: each namespace segment opens in lower case and the entity is in PascalCase";
  }
  return undefined;
}

/** An operation as a reader finds it in the controller: its method and address. */
function spell(operation: OperationMeta): string {
  return `${operation.method} ${operation.path}`;
}
