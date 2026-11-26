import { describe, expect, it } from "vitest";

import { formProblems, type ScreenFacts } from "../checks/screen-check.js";

/**
 * A field the create body requires is met by an entry of the form's field table, or by the form's
 * submit writing it: the scope a record belongs to (the site a console reads) is entered by the
 * form, never picked in it.
 */
const facts: ScreenFacts = {
  createRequired: ["name", "siteId"],
  createStructured: [],
  bareKeys: [],
  maxLengths: {},
  booleans: new Set(),
  references: [],
  rowFields: new Set(),
};

const table = (...entries: string[]) => `const BuildingFormFields: readonly ContractField[] = [\n${entries.join("\n")}\n];`;
const name = `  { name: "name", kind: "text", required: true },`;

describe("a form and a required field it has no entry for", () => {
  it("leaves a form whose submit writes the field", () => {
    const text = `${table(name)}\nconst body = editing && row ? { ...row, ...written } : { siteId: scope.siteId, ...written };`;
    expect(formProblems("form.tsx", text, facts)).toEqual([]);
  });

  it("refuses a form that neither has an entry for it nor names it", () => {
    const text = `${table(name)}\nconst body = written;`;
    expect(formProblems("form.tsx", text, facts).map((one) => one.message)).toEqual([
      'the create body requires "siteId" and the form\'s field table has no entry for it, nor does its submit write it, so an unedited form cannot create a record',
    ]);
  });

  it("refuses a form that names the field elsewhere and never writes it into the body", () => {
    const text = `${table(name)}\nconst search = useSiteSearch(row?.siteId);\nconst contract = useRecordContract("building", { searches: { siteId: search } });\nconst body = written;`;
    expect(formProblems("form.tsx", text, facts)).toHaveLength(1);
  });

  it("still asks an entry the table holds to be marked required", () => {
    const text = `${table(name, `  { name: "siteId", kind: "text" },`)}\nconst body = written;`;
    expect(formProblems("form.tsx", text, facts).map((one) => one.message)).toEqual(['"siteId" is required by the create body and its entry lacks `required: true`']);
  });
});
