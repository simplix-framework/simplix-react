/*
 * Judges a generated screen's files against what SimpliX Meta states for its entity: the form carries
 * and marks what the create body requires, long text follows its length, and every name path a
 * reference draws is the one the referenced entity declares. Each of these compiles, lints and
 * renders, and is wrong only on the screen (a UUID drawn as a name, a first save the server refuses),
 * so it is read from the files and the Meta rather than found in a browser.
 */

/** The longest a single-line text may allow before the contract calls it long text. */
export const LONG_TEXT_MIN_LENGTH = 500;

/** What SimpliX Meta settles for one reference on an entity: the nested record and the path that names it. */
export interface ReferenceFact {
  /** The key field (`userId`). */
  readonly key: string;
  /** The nested record's field (`user`), the first segment of the name path. */
  readonly nested: string;
  /** The name path the screen must draw (`user.username`). */
  readonly path: string;
  /** `declared` when Meta states the name field, `inferred` when it was guessed from field names. */
  readonly source: "declared" | "inferred";
}

/** The facts a screen's files are judged against. */
export interface ScreenFacts {
  /** The fields the create body requires and a form can carry, less the order a list's drag owns. */
  readonly createRequired: readonly string[];
  /** The fields the create body requires that no generated control draws (a list of records, a nested record). */
  readonly createStructured: readonly string[];
  /** Fields of the list row that hold another record's key (`...Id`), that the create body requires, and that Meta declares no reference for. */
  readonly bareKeys: readonly string[];
  /** Field → the longest value the contract allows, where it states one. */
  readonly maxLengths: Readonly<Record<string, number>>;
  /** Field → whether it is a boolean, which a switch always holds a value for. */
  readonly booleans: ReadonlySet<string>;
  readonly references: readonly ReferenceFact[];
  /** Every field the list and detail rows carry, for a flat name field. */
  readonly rowFields: ReadonlySet<string>;
  /**
   * Field → the contract kind SimpliX Meta's `format` settles for it (`credits`, `bytes`,
   * `duration`, `excerpt`, `money`) and whether a credit amount is signed. Optional: a caller that
   * states none judges no figure.
   */
  readonly figures?: ReadonlyMap<string, FigureFact>;
  /**
   * The fields only a verb of the entity moves (SimpliX Meta's `verbOnly`): a form never draws them,
   * and a create body that requires one is sent its default by the form's submit. Optional: a caller
   * that states none judges none.
   */
  readonly verbOnly?: ReadonlySet<string>;
  /**
   * The multilingual fields whose plain half the entity's DTO requires, which the form must mark
   * `required: true` on its own entry. Read from the entity's fields, so it holds for an entity with
   * no create operation (an update-only form) as well. Optional: a caller that states none judges
   * only what the create body requires.
   */
  readonly requiredMultilingual?: ReadonlySet<string>;
}

/** What Meta's `format` settles for one field: the kind a screen draws it by, and a ledger amount's sign. */
export interface FigureFact {
  readonly kind: string;
  readonly signed: boolean;
}

/** One finding. An error fails the check; a warning is printed. */
export interface ScreenProblem {
  readonly file: string;
  readonly severity: "error" | "warning";
  readonly message: string;
}

/** One line of a form's field table. */
export interface FormEntry {
  readonly name: string;
  readonly kind: string;
  readonly required: boolean;
  /** For a multilingual entry: the plain field the request carries the base language's text in. */
  readonly plainField?: string;
}

const FIELD_TABLE = /FormFields\b[^=\n]*=\s*\[([\s\S]*?)\n\];/;
const ENTRY = /\{\s*name:\s*"([^"]+)"\s*,\s*kind:\s*"([^"]+)"([^\n]*?)\}\s*,?\s*$/;

/** The field table of a form file: one entry per `{ name, kind, ... }` line. */
export function formEntriesOf(text: string): FormEntry[] {
  const table = FIELD_TABLE.exec(text)?.[1];
  if (table === undefined) return [];
  const out: FormEntry[] = [];
  for (const line of table.split("\n")) {
    const match = ENTRY.exec(line.trim());
    if (!match) continue;
    const rest = match[3] ?? "";
    const plain = /\bplainField:\s*"([^"]+)"/.exec(rest)?.[1];
    out.push({ name: match[1]!, kind: match[2]!, required: /\brequired:\s*true\b/.test(rest), ...(plain ? { plainField: plain } : {}) });
  }
  return out;
}

const NAMED_KIND = /\bname:\s*"([^"]+)"\s*,\s*kind:\s*"([^"]+)"([^}\n]*)/g;

/**
 * Every field-table entry of a screen file whose kind contradicts the `format` SimpliX Meta
 * declares for the field: a credit amount drawn as a bare `number`, a ledger amount without its
 * sign, a machine message drawn as plain text. Each compiles and renders, and is wrong only on
 * screen (「500」 where the sibling screen says 「500 credits」), so it is read from the files.
 *
 * @param file the file, for the finding
 * @param text the file's text
 * @param facts what Meta settles for the entity
 * @returns one error per contradicting entry
 */
export function figureKindProblems(file: string, text: string, facts: ScreenFacts): ScreenProblem[] {
  const problems: ScreenProblem[] = [];
  if (!facts.figures || facts.figures.size === 0) return problems;
  for (const match of text.matchAll(NAMED_KIND)) {
    const [, name, kind, rest] = match;
    const fact = facts.figures.get(name!);
    if (!fact) continue;
    if (kind !== fact.kind) {
      problems.push({ file, severity: "error", message: `${name} is drawn as kind "${kind}", but SimpliX Meta declares it as ${fact.kind}${fact.signed ? " (signed)" : ""}; regenerate the screen or write kind: "${fact.kind}"` });
    } else if (fact.signed && !/\bsigned:\s*true\b/.test(rest ?? "")) {
      problems.push({ file, severity: "error", message: `${name} is a ledger amount SimpliX Meta declares signed, drawn without signed: true` });
    }
  }
  return problems;
}

/** The statement of a form that builds the request body (`const body = ...;`), or nothing where the file has none. */
function bodyStatementOf(text: string): string {
  const start = text.indexOf("const body =");
  if (start < 0) return "";
  const end = text.indexOf(";", start);
  return text.slice(start, end < 0 ? undefined : end);
}

/** What a form's field table must hold for the create body, and how it must draw it. */
export function formProblems(file: string, text: string, facts: ScreenFacts): ScreenProblem[] {
  const problems: ScreenProblem[] = [];
  const error = (message: string) => problems.push({ file, severity: "error", message });
  // A required list of records or nested record has no generated control, so the form writes it by hand
  // and the file names it where it builds the request; a file that never names it cannot send it.
  for (const name of facts.createStructured) {
    if (!new RegExp(`\\b${name}\\b`).test(text)) {
      error(
        `the create body requires "${name}", a list or nested record that no generated control draws, and the form never names it, so the server refuses every save; build it in the form's submit`,
      );
    }
  }
  const entries = formEntriesOf(text);
  if (entries.length === 0) return problems;
  const verbOnly = facts.verbOnly ?? new Set<string>();
  // A value only a verb moves is changed with that verb's confirmation and reason, never by a control
  // in the edit form (frontend invariant #74).
  for (const entry of entries) {
    if (verbOnly.has(entry.name)) {
      error(`"${entry.name}" moves only through a verb of the entity, as SimpliX Meta states, and the form draws it; leave it out of the form's field table and let the create send its default`);
    }
  }
  const reported = new Set<string>();
  for (const name of facts.createRequired) {
    // The form leaves it out and its submit sends the default; a file that never names it sends nothing.
    if (verbOnly.has(name)) {
      if (!new RegExp(`\\b${name}\\b`).test(text)) {
        error(`the create body requires "${name}", which only a verb moves, and the form never sends it; regenerate the form so its create sends the default`);
      }
      continue;
    }
    const entry = entries.find((one) => one.name === name);
    // A multilingual entry carries the plain field it fills, so it is the entry the create body's
    // requirement lands on and it is marked on its own field: a blank plain half is refused by the
    // server, and an unmarked entry gives the operator no sign before the save.
    const twin = entry ? undefined : entries.find((one) => one.plainField === name);
    if (twin) {
      if (!twin.required) {
        error(`"${twin.name}" is the multilingual entry of "${name}", which the create body requires, and its entry lacks \`required: true\``);
        reported.add(twin.name);
      }
      continue;
    }
    if (!entry) {
      // A field the form enters itself (the scope a record belongs to) is no control: the statement
      // that builds the request body writes it. Naming it anywhere else in the file sends nothing.
      if (!new RegExp(`\\b${name}\\s*:`).test(bodyStatementOf(text))) {
        error(`the create body requires "${name}" and the form's field table has no entry for it, nor does its submit write it, so an unedited form cannot create a record`);
      }
    } else if (!entry.required && !facts.booleans.has(name)) {
      error(`"${name}" is required by the create body and its entry lacks \`required: true\``);
    }
  }
  // An entity with no create operation has no create body to read the requirement from; its fields
  // state it, and the multilingual entry carries the mark all the same.
  for (const entry of entries) {
    if (entry.plainField && facts.requiredMultilingual?.has(entry.name) && !entry.required && !reported.has(entry.name)) {
      error(`"${entry.name}" is the multilingual entry of "${entry.plainField}", which the DTO requires, and its entry lacks \`required: true\``);
    }
  }
  for (const entry of entries) {
    const length = facts.maxLengths[entry.name];
    if (entry.kind === "text" && length !== undefined && length >= LONG_TEXT_MIN_LENGTH) {
      error(`"${entry.name}" allows ${length} characters and is drawn as single-line text; its kind is longText from ${LONG_TEXT_MIN_LENGTH}`);
    }
  }
  const references = entries.filter((one) => one.kind === "reference");
  if (references.length > 0 && !/\bsearches\s*:/.test(text)) {
    // A form that draws the reference with a control of its own hands that control over by the field's
    // name (`{ hostId: hosts }`): the field table and the request body name the field too, and draw nothing.
    const drawing = text.replace(FIELD_TABLE, "").replace(bodyStatementOf(text), "");
    const typed = references.filter((one) => !new RegExp(`(?<![.\\w])${one.name}\\s*:`).test(drawing));
    if (typed.length > 0) {
      error(
        "the form edits a reference and passes the contract no `searches`, so the key is typed as text; " +
          "name the picker for that entity in `scaffold.referencePickers` and regenerate, or pass the search",
      );
    }
  }
  return problems;
}

/**
 * A list row field that holds another record's key (`userAccountId`) and has no reference Meta declares:
 * the scaffold draws no name for it, so the list shows no column for it (or shows the key as text).
 * A column is a `key:` or `name:` entry of the file; a filter alone (`field:`) does not draw the value.
 */
export function listProblems(file: string, text: string, facts: ScreenFacts): ScreenProblem[] {
  const problems: ScreenProblem[] = [];
  for (const name of facts.bareKeys) {
    if (new RegExp(`\\b(?:key|name):\\s*"${name}"`).test(text)) continue;
    problems.push({
      file,
      severity: "warning",
      message: `the list row carries "${name}", another record's key, and Meta declares no reference (nested record and name field) for it, so the list draws no column for it; raise the reference in the backend, or draw its name through a lookup`,
    });
  }
  return problems;
}

const NAME_FIELD = /nameField:\s*"([^"]+)"/g;

/** Every name path a file draws a reference by. */
export function nameFieldsIn(text: string): string[] {
  return [...text.matchAll(NAME_FIELD)].map((match) => match[1]!);
}

/** A name path the reference does not settle on, or one that draws nothing. */
export function nameFieldProblems(file: string, text: string, facts: ScreenFacts): ScreenProblem[] {
  const problems: ScreenProblem[] = [];
  const reported = new Set<string>();
  for (const path of nameFieldsIn(text)) {
    if (reported.has(path)) continue;
    reported.add(path);
    const [head] = path.split(".");
    if (!path.includes(".")) {
      if (!facts.rowFields.has(path)) {
        problems.push({ file, severity: "error", message: `name field "${path}" is not a field of the record the screen reads` });
      }
      continue;
    }
    const reference = facts.references.find((one) => one.nested === head);
    if (!reference) {
      problems.push({ file, severity: "error", message: `name path "${path}" names a nested record "${head}" that no reference of this entity carries` });
    } else if (reference.path !== path) {
      problems.push({
        file,
        severity: "error",
        message: `name path "${path}" is not the name Meta settles for "${reference.key}" ("${reference.path}"); the nested record lists every property of the entity and the serializer may write out fewer, so a path that merely resolves can draw the key`,
      });
    } else if (reference.source === "inferred") {
      problems.push({
        file,
        severity: "warning",
        message: `name path "${path}" was guessed from field names: the referenced entity declares no name fields. Declare \`nameFields\` on it (or \`reference.nameField\` on "${reference.key}") in the backend`,
      });
    }
  }
  return problems;
}

/** A frame's sample row that spells a nested name path as one flat key, which no reader of the contract resolves. */
export function flatKeyProblems(file: string, text: string, facts: ScreenFacts): ScreenProblem[] {
  const problems: ScreenProblem[] = [];
  for (const reference of facts.references) {
    if (text.includes(`"${reference.path}":`)) {
      problems.push({
        file,
        severity: "error",
        message: `a sample row spells "${reference.path}" as one flat key; write the nested record (\`${reference.nested}: { ... }\`)`,
      });
    }
  }
  return problems;
}
