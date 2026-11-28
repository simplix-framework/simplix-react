import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OpenApiNamingStrategy } from "../openapi/naming/naming-strategy.js";
import { smartSafetyDomains } from "../meta/__fixtures__/smart-safety-domains.js";

vi.mock("../utils/logger.js", () => ({
  log: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), success: vi.fn(), step: vi.fn() },
}));

const fixturePath = fileURLToPath(
  new URL("../meta/__fixtures__/smart-safety-meta.json", import.meta.url),
);

const namingModule = fileURLToPath(
  new URL("../../../../extensions/simplix-boot/packages/cli-plugin/src/naming.ts", import.meta.url),
);
const { simplixBootNaming } = (await import(namingModule)) as {
  simplixBootNaming: OpenApiNamingStrategy;
};

/** One spec the test rewrites between cases: with an OpenAPI `spec` or without, and what it exports. */
const spec: { domains: typeof smartSafetyDomains; naming: OpenApiNamingStrategy; spec?: string; meta: { source: string; export?: string[] } } = {
  domains: smartSafetyDomains,
  naming: simplixBootNaming,
  meta: { source: fixturePath },
};

vi.mock("../config/config-loader.js", () => ({
  loadConfig: vi.fn(async () => ({ i18n: { locales: ["en", "ko"] }, openapi: [spec] })),
}));

const { metaCommand } = await import("../commands/meta.js");

const ORVAL_BARREL = [
  "// Re-export all generated zod schemas.",
  'export * from "./generated/endpoints/index.zod";',
  "",
  "// Custom schema overrides and additions:",
  'export const kept = "a schema somebody wrote";',
  "",
].join("\n");

let projectDir: string;
let originalCwd: string;
let schemasPath: string;

beforeEach(async () => {
  originalCwd = process.cwd();
  projectDir = await mkdtemp(join(tmpdir(), "meta-command-schemas-"));
  await writeFile(join(projectDir, "simplix.config.ts"), "export default {};\n");
  schemasPath = join(projectDir, "packages/domain-site/src/schemas.ts");
  await mkdir(join(projectDir, "packages/domain-site/src"), { recursive: true });
  await writeFile(schemasPath, ORVAL_BARREL);
  delete spec.spec;
  delete spec.meta.export;
  process.chdir(projectDir);
});

afterEach(async () => {
  process.chdir(originalCwd);
  await rm(projectDir, { recursive: true, force: true });
});

async function run(): Promise<void> {
  metaCommand.setOptionValue("offline", undefined);
  await metaCommand.parseAsync(["node", "simplix-react", "-d", "site"]);
}

describe("simplix-react meta and src/schemas.ts", () => {
  it("moves the zod barrel of a meta-only project onto the meta schemas, keeping what somebody wrote", async () => {
    await run();

    const schemas = await readFile(schemasPath, "utf-8");
    expect(schemas).toContain('export * from "./generated-meta/schema";');
    expect(schemas).not.toContain("./generated/");
    expect(schemas).toContain('export const kept = "a schema somebody wrote";');
  });

  it("moves it for a domain meta.export lists beside an OpenAPI spec", async () => {
    spec.spec = "http://localhost:8080/api-docs";
    spec.meta.export = ["site"];

    await run();

    expect(await readFile(schemasPath, "utf-8")).toContain('export * from "./generated-meta/schema";');
  });

  it("leaves it alone for a domain whose entry is still the Orval output", async () => {
    spec.spec = "http://localhost:8080/api-docs";
    spec.meta.export = ["worker"];

    await run();

    expect(await readFile(schemasPath, "utf-8")).toBe(ORVAL_BARREL);
  });
});
