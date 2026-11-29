import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathExists } from "../utils/fs.js";
import { readTestConditions } from "./vitest-config-reader.js";

// Mock prompts
vi.mock("prompts", () => ({
  default: vi.fn().mockResolvedValue({
    enableI18n: true,
  }),
}));

// Mock ora
vi.mock("ora", () => ({
  default: () => ({
    start: vi.fn().mockReturnThis(),
    succeed: vi.fn().mockReturnThis(),
    fail: vi.fn().mockReturnThis(),
    text: "",
  }),
}));

// Mock logger
vi.mock("../utils/logger.js", () => ({
  log: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    success: vi.fn(),
    step: vi.fn(),
  },
}));

// Mock versions
vi.mock("../versions.js", () => ({
  withVersions: vi.fn((ctx: Record<string, unknown>) => ({
    ...ctx,
    fw: { cli: "^0.1.0", contract: "^0.2.0", react: "^0.3.0", form: "^0.4.0", mock: "^0.5.0", i18n: "^0.6.0", testing: "^0.7.0", ui: "^0.8.0", api: "^0.9.0" },
    fwExact: { cli: "0.1.0", contract: "0.2.0", react: "0.3.0" },
    deps: { zod: "^4.0.0", typescript: "^5.9.0", tanstackReactQuery: "^5.64.0", react: "^19.0.0", typesReact: "^19.0.0" },
  })),
  depVersion: vi.fn().mockReturnValue("^19.0.0"),
}));

// Mock config-loader
vi.mock("../config/config-loader.js", () => ({
  loadConfig: vi.fn().mockResolvedValue({
    i18n: { locales: ["en", "ko", "ja"] },
    packages: { prefix: "myapp" },
  }),
}));

let tempDir: string;
let originalCwd: string;
let originalExit: typeof process.exit;

beforeEach(async () => {
  tempDir = await mkdtemp(join(tmpdir(), "add-module-action-test-"));
  originalCwd = process.cwd();
  originalExit = process.exit;
  process.exit = vi.fn((code?: number) => {
    throw new Error(`process.exit(${code})`);
  }) as never;

  // Create a valid project root
  await writeFile(
    join(tempDir, "package.json"),
    JSON.stringify({ name: "@test/test-monorepo", private: true }),
  );
  await writeFile(join(tempDir, "pnpm-workspace.yaml"), "packages:\n  - modules/*\n");
  await mkdir(join(tempDir, "modules"), { recursive: true });

  process.chdir(tempDir);
});

afterEach(async () => {
  process.chdir(originalCwd);
  process.exit = originalExit;
  await rm(tempDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe("addModuleCommand action (non-interactive)", () => {
  it("creates module directory with required files", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y"]);

    const targetDir = join(tempDir, "modules/myapp-editor");
    expect(await pathExists(targetDir)).toBe(true);
    expect(await pathExists(join(targetDir, "package.json"))).toBe(true);
    expect(await pathExists(join(targetDir, "tsup.config.ts"))).toBe(true);
    expect(await pathExists(join(targetDir, "tsconfig.json"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/index.ts"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/manifest.ts"))).toBe(false);
  });

  it("writes a test config that resolves a linked package to its source in both test environments", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y"]);

    // Vitest resolves a node test with the server list and a jsdom test with the client list, and
    // neither default carries `source`, so a test would import a linked package's last build.
    const conditions = await readTestConditions(join(tempDir, "modules/myapp-editor/vitest.config.ts"));
    expect(conditions.client).toEqual(["source", "module", "browser", "development|production"]);
    expect(conditions.server).toEqual(["source", "module", "node", "development|production"]);
  });

  it("declares source on every export and publishes the source it names", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y"]);

    const targetDir = join(tempDir, "modules/myapp-editor");
    const pkgJson = JSON.parse(await readFile(join(targetDir, "package.json"), "utf-8"));

    // Two halves of one contract. `source` is what a dev server resolves through, so an entry
    // without it serves `dist` and swallows every source edit under that subpath in silence.
    // `files` is what a publish carries, so a `source` naming a path outside it resolves in the
    // checkout that wrote it and throws ERR_MODULE_NOT_FOUND for anyone installing the package —
    // a failure no amount of local testing can produce.
    for (const [subpath, entry] of Object.entries(pkgJson.exports as Record<string, unknown>)) {
      if (typeof entry !== "object" || entry === null) continue;
      const source = (entry as { source?: string }).source;
      expect(source, `${subpath} declares no source condition`).toBeDefined();
      expect(pkgJson.files, `${subpath} names ${source}, which files does not publish`).toContain(
        source!.replace(/^\.\//, "").split("/")[0],
      );
    }
  });

  it("creates FSD layers", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y"]);

    const targetDir = join(tempDir, "modules/myapp-editor");
    expect(await pathExists(join(targetDir, "src/features/index.ts"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/widgets/index.ts"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/shared/lib/.gitkeep"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/shared/ui/.gitkeep"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/shared/config/.gitkeep"))).toBe(true);
  });

  it("creates i18n locale files when enableI18n is true", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y"]);

    const targetDir = join(tempDir, "modules/myapp-editor");
    expect(await pathExists(join(targetDir, "src/locales/index.ts"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/locales/features/en.json"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/locales/features/ko.json"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/locales/features/ja.json"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/locales/widgets/en.json"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/locales/widgets/ko.json"))).toBe(true);
    expect(await pathExists(join(targetDir, "src/locales/widgets/ja.json"))).toBe(true);
  });

  it("skips i18n files when --no-i18n is passed", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y", "--no-i18n"]);

    const targetDir = join(tempDir, "modules/myapp-editor");
    expect(await pathExists(join(targetDir, "src/locales/index.ts"))).toBe(false);
  });

  it("exits with error if module already exists", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await mkdir(join(tempDir, "modules/myapp-existing"), { recursive: true });

    await expect(
      addModuleCommand.parseAsync(["node", "simplix-react", "existing", "-y"]),
    ).rejects.toThrow("process.exit(1)");
  });

  it("exits with error if no package.json found", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    const emptyDir = await mkdtemp(join(tmpdir(), "no-pkg-"));
    process.chdir(emptyDir);

    await expect(
      addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y"]),
    ).rejects.toThrow("process.exit(1)");

    process.chdir(originalCwd);
    await rm(emptyDir, { recursive: true, force: true });
  });

  it("renders package.json with correct module package name", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y"]);

    const targetDir = join(tempDir, "modules/myapp-editor");
    const pkgJson = JSON.parse(await readFile(join(targetDir, "package.json"), "utf-8"));
    expect(pkgJson.name).toBe("@test/myapp-editor");
  });

  it("writes a module index that names no manifest, so validate has nothing to warn about", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");
    const { validateFsdRules } = await import("../validators/fsd-rules.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "editor", "-y"]);

    const targetDir = join(tempDir, "modules/myapp-editor");
    expect(await readFile(join(targetDir, "src/index.ts"), "utf-8")).not.toMatch(/Manifest/);
    const result = { path: targetDir, passes: [] as string[], errors: [] as string[], warnings: [] as string[] };
    await validateFsdRules(targetDir, result);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });
});

describe("addModuleCommand action (interactive)", () => {
  it("uses prompts responses when --yes is not passed", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "monitoring"]);

    const targetDir = join(tempDir, "modules/myapp-monitoring");
    expect(await pathExists(targetDir)).toBe(true);
  });

  it("lays a grouped module inside its group and carries the group in its package name and namespace", async () => {
    const { loadConfig } = await import("../config/config-loader.js");
    vi.mocked(loadConfig).mockResolvedValueOnce({ i18n: { locales: ["en", "ko"] }, packages: { prefix: "" }, modules: { groups: ["admin", "shared"] } });
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "admin/user", "-y"]);

    const targetDir = join(tempDir, "modules/admin/user");
    const pkgJson = JSON.parse(await readFile(join(targetDir, "package.json"), "utf-8"));
    expect(pkgJson.name).toBe("@test/admin-user");
    const tsconfig = JSON.parse(await readFile(join(targetDir, "tsconfig.json"), "utf-8"));
    expect(tsconfig.extends).toBe("../../../config/typescript/react.json");
    expect(await readFile(join(targetDir, "src/locales/index.ts"), "utf-8")).toContain('"admin-user"');
  });

  it("declares no dependency of its own beyond the template's when the config lists none", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "monitoring", "-y"]);

    const pkgJson = JSON.parse(await readFile(join(tempDir, "modules/myapp-monitoring/package.json"), "utf-8"));
    expect(Object.keys(pkgJson.dependencies)).toEqual(["lucide-react"]);
  });

  it("hands the names of the workspace catalog to the versions a module is written with", async () => {
    await writeFile(join(tempDir, "pnpm-workspace.yaml"), "packages:\n  - modules/*\ncatalog:\n  lucide-react: ^1.0.0\n  react: ^19.2.0\n");
    const { withVersions } = await import("../versions.js");
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "monitoring", "-y"]);

    const catalog = vi.mocked(withVersions).mock.calls.at(-1)?.[1] as ReadonlySet<string> | undefined;
    expect([...(catalog ?? [])].sort()).toEqual(["lucide-react", "react"]);
  });

  it("writes the configured dependencies into the module's package.json, sorted by name", async () => {
    const { loadConfig } = await import("../config/config-loader.js");
    vi.mocked(loadConfig).mockResolvedValueOnce({
      i18n: { locales: ["en", "ko"] },
      packages: { prefix: "myapp" },
      modules: { dependencies: { "@test/identity-ui": "workspace:*", "@test/api-client": "workspace:^" } },
    });
    const { addModuleCommand } = await import("../commands/add-module.js");

    await addModuleCommand.parseAsync(["node", "simplix-react", "monitoring", "-y"]);

    const raw = await readFile(join(tempDir, "modules/myapp-monitoring/package.json"), "utf-8");
    const pkgJson = JSON.parse(raw);
    expect(Object.keys(pkgJson.dependencies)).toEqual(["lucide-react", "@test/api-client", "@test/identity-ui"]);
    expect(pkgJson.dependencies["@test/identity-ui"]).toBe("workspace:*");
    expect(pkgJson.dependencies["@test/api-client"]).toBe("workspace:^");
    expect(pkgJson.peerDependencies).toBeDefined();
  });

  it("refuses a dependency that is not a package name or has no plain range, before writing anything", async () => {
    const { loadConfig } = await import("../config/config-loader.js");
    const { addModuleCommand } = await import("../commands/add-module.js");

    vi.mocked(loadConfig).mockResolvedValueOnce({
      i18n: { locales: ["en"] },
      packages: { prefix: "myapp" },
      modules: { dependencies: { 'bad"name': "workspace:*" } },
    });
    await expect(addModuleCommand.parseAsync(["node", "simplix-react", "monitoring", "-y"])).rejects.toThrow("process.exit(1)");

    vi.mocked(loadConfig).mockResolvedValueOnce({
      i18n: { locales: ["en"] },
      packages: { prefix: "myapp" },
      modules: { dependencies: { "@test/identity-ui": 'workspace:*", "x": "y' } },
    });
    await expect(addModuleCommand.parseAsync(["node", "simplix-react", "monitoring", "-y"])).rejects.toThrow("process.exit(1)");

    expect(await pathExists(join(tempDir, "modules/myapp-monitoring"))).toBe(false);
  });

  it("refuses a group the config does not declare", async () => {
    const { addModuleCommand } = await import("../commands/add-module.js");
    await expect(addModuleCommand.parseAsync(["node", "simplix-react", "ops/user", "-y"])).rejects.toThrow("process.exit(1)");
    expect(await pathExists(join(tempDir, "modules/ops"))).toBe(false);
  });
});
