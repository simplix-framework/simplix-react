import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

import { loadMetaScaffoldSource } from "../meta/scaffold-source.js";
import type { OpenApiNamingStrategy } from "../openapi/naming/naming-strategy.js";
import type { ContainerMapping } from "../openapi/orchestration/spec-profile.js";
import { registerSpecProfile } from "../openapi/plugin-registry.js";

/**
 * The note about an account again, with the account nested under a record whose type is not named
 * after the entity (`UserAccountInfo`), the way a backend names a summary it nests. The key still
 * declares its reference to `UserAccount`, which declares `username` as its name.
 */
vi.mock("../config/config-loader.js", async () => {
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { mkdtempSync, readFileSync, writeFileSync } = await import("node:fs");
  const { fileURLToPath: toPath } = await import("node:url");
  const document = JSON.parse(readFileSync(toPath(new URL("../meta/__fixtures__/user-note-meta.json", import.meta.url)), "utf8"));
  document.types.UserAccountInfo = { ...document.types.UserAccount, name: "UserAccountInfo" };
  delete document.types.UserAccount;
  for (const type of Object.values(document.types) as { fields?: { type?: { kind?: string; name?: string } }[] }[]) {
    for (const field of type.fields ?? []) if (field.type?.kind === "ref" && field.type.name === "UserAccount") field.type.name = "UserAccountInfo";
  }
  const snapshot = join(mkdtempSync(join(tmpdir(), "nested-record-name-")), "meta.json");
  writeFileSync(snapshot, JSON.stringify(document));
  return {
    loadConfig: vi.fn(async () => ({
      openapi: [{ profile: "nested-record-name-test", domains: { user: ["user.admin.UserNote"] }, meta: { snapshot } }],
    })),
  };
});

const containerTypes: Record<string, ContainerMapping> = {
  SimpliXApiResponse: { unwrap: true },
  Page: { ts: "SpringPage", zod: "pageOf", import: "@simplix-react-ext/simplix-boot-auth" },
  List: { ts: "Array", zod: "z.array" },
  Map: { ts: "Record", zod: "z.record", keyType: "string" },
};

const namingModule = fileURLToPath(
  new URL("../../../../extensions/simplix-boot/packages/cli-plugin/src/naming.ts", import.meta.url),
);
const { simplixBootNaming } = (await import(namingModule)) as { simplixBootNaming: OpenApiNamingStrategy };
registerSpecProfile("nested-record-name-test", { naming: simplixBootNaming, responseAdapter: "raw", containerTypes });

describe("a declared reference whose record arrives nested under a type of another name", () => {
  it("opens the entity the reference declares, not one named after the nested type", async () => {
    const source = await loadMetaScaffoldSource("/unused", "userNote");
    const key = source?.rowFields?.find((one) => one.name === "userId");
    expect(key?.referencePeekKind).toBe("userAccount");
  });

  it("is drawn by the name field that entity declares, as a declared path", async () => {
    const source = await loadMetaScaffoldSource("/unused", "userNote");
    const key = source?.rowFields?.find((one) => one.name === "userId");
    expect(key?.referenceNamePath).toBe("user.username");
    expect(key?.referenceNameSource).toBe("declared");
    expect(source?.inferredReferenceNames).toEqual({});
  });
});
