import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OpenApiNamingStrategy } from "../openapi/naming/naming-strategy.js";
import type { DtoMeta, OperationMeta } from "../meta/types.js";
import { ignoredTagMatcher, resolveMeta } from "../meta/resolve.js";
import { checkConventions } from "../meta/conventions.js";

vi.mock("../utils/logger.js", () => ({
  log: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), success: vi.fn(), step: vi.fn() },
}));

const namingModule = fileURLToPath(
  new URL("../../../../extensions/simplix-boot/packages/cli-plugin/src/naming.ts", import.meta.url),
);
const { simplixBootNaming } = (await import(namingModule)) as { simplixBootNaming: OpenApiNamingStrategy };

const config = {
  i18n: { locales: ["en", "ko"] },
  openapi: [{
    domains: { x: ["x.Thing"] } as Record<string, string[]>,
    naming: simplixBootNaming,
    meta: { source: "", snapshot: "openapi/meta.json", ignoreTags: [] as string[] },
  }],
};

vi.mock("../config/config-loader.js", () => ({ loadConfig: vi.fn(async () => config) }));
const { metaCommand } = await import("../commands/meta.js");
const { log } = await import("../utils/logger.js");

/** One operation answering one record, with its path parameters read from the address. */
function operation(id: string, tag: string, method: OperationMeta["method"], path: string): OperationMeta {
  return {
    id,
    method,
    path,
    tag,
    access: { kind: "public" },
    response: { kind: "string" },
    request: {
      query: [],
      path: [...path.matchAll(/\{([^}]+)\}/g)].map((match) => ({ name: match[1]!, type: { kind: "string" }, required: true })),
    },
  };
}

function metaOf(operations: OperationMeta[]): DtoMeta {
  return { version: 1, enums: {}, types: {}, operations };
}

/** The convention check over a document, with `domains` claiming its tags. */
function check(operations: OperationMeta[], domains: Record<string, string[]>, ignoreTags: string[] = []) {
  const resolved = resolveMeta(metaOf(operations), { domains, containerTypes: {} });
  return checkConventions(resolved, simplixBootNaming, ignoredTagMatcher(ignoreTags), Object.keys(domains));
}

/** A tag that keeps every convention: a namespace, the entity in each address, one name per operation. */
const compliant = [
  operation("Thing_get", "x.Thing", "GET", "/api/v1/x/thing/{thingId}"),
  operation("Thing_create", "x.Thing", "POST", "/api/v1/x/thing/create"),
  operation("Thing_verify", "x.Thing", "POST", "/api/v1/x/thing/{thingId}/verify"),
];

describe("checkConventions", () => {
  it("reports a tag that is a controller class name", () => {
    const tag = "SimpliXAuthLoginController";
    const violations = check([operation("Login_login", tag, "POST", "/api/v1/auth/simplix-auth-login/login")], {});

    expect(violations.map((one) => [one.rule, one.tag])).toEqual([["tag-form", tag]]);
  });

  it("names every spelling it accepts for an entity with a digit or an acronym", () => {
    const tag = "auth.OAuth2Client";
    const [violation] = check([operation("Client_get", tag, "GET", "/api/v1/admin/oauth-client/{id}")], { auth: [tag] });

    expect(violation).toEqual(expect.objectContaining({ rule: "entity-in-address", tag }));
    expect(violation!.message).toContain("'o-auth-2-client' or 'oauth2client'");
  });

  it("says why an entity named ...Controller is read as a class name", () => {
    const tag = "access.DoorController";
    const [violation] = check([operation("Door_get", tag, "GET", "/api/v1/access/door-controller/{id}")], { access: [tag] });

    expect(violation).toEqual(expect.objectContaining({ rule: "tag-form", tag }));
    expect(violation!.message).toContain("strips the suffix");
  });

  it("reports an operation whose address does not name the tag's entity", () => {
    const tag = "visitor.self.HostSelf";
    const violations = check([operation("HostSelf_x", tag, "GET", "/visitor-host/x")], { visitor: [tag] });

    expect(violations).toEqual([
      expect.objectContaining({ rule: "entity-in-address", tag, method: "GET", path: "/visitor-host/x" }),
    ]);
    // The address is compared in kebab case, so the message shows the form it must contain.
    expect(violations[0]!.message).toContain("'host-self'");
    expect(violations[0]!.message).not.toContain("'hostSelf'");
  });

  it("reports two operations of one tag that resolve to one hook name, naming both", () => {
    const violations = check([
      operation("Thing_verify", "x.Thing", "POST", "/api/v1/x/thing/{thingId}/verify"),
      operation("Thing_verifyAll", "x.Thing", "POST", "/api/v1/x/thing/verify"),
    ], { x: ["x.Thing"] });

    expect(violations.map((one) => one.rule)).toEqual(["hook-name-collision"]);
    expect(violations[0]!.tag).toBe("x.Thing");
    expect(violations[0]!.message).toContain("verifyThing");
    expect(violations[0]!.message).toContain("POST /api/v1/x/thing/{thingId}/verify");
    expect(violations[0]!.message).toContain("POST /api/v1/x/thing/verify");
    expect(violations[0]!.message).toContain("POST /api/v1/x/thing/verify is named 'verifyAllThing' from its operation id");
  });

  it("says when a later operation of a collision gets no hook, its operation id giving a taken name", () => {
    const violations = check([
      operation("Thing_verify", "x.Thing", "POST", "/api/v1/x/thing/{thingId}/verify"),
      operation("Thing_approve", "x.Thing", "POST", "/api/v1/x/thing/approve"),
      // Its operation id gives `approveThing`, which the strategy already gave the operation above.
      operation("ThingVerify_approve", "x.Thing", "POST", "/api/v1/x/thing/verify"),
    ], { x: ["x.Thing"] });

    expect(violations.map((one) => one.rule)).toEqual(["hook-name-collision"]);
    expect(violations[0]!.message).toContain("POST /api/v1/x/thing/verify gets no hook");
  });

  it("checks the hook names of the domains it is given only", () => {
    const operations = [
      operation("Thing_settings", "x.Thing", "GET", "/api/v1/x/thing"),
      operation("Thing_get", "x.Thing", "GET", "/api/v1/x/thing/{thingId}"),
    ];
    const resolved = resolveMeta(metaOf(operations), { domains: { x: ["x.Thing"] }, containerTypes: {} });
    expect(checkConventions(resolved, simplixBootNaming, ignoredTagMatcher([]), [])).toEqual([]);
  });

  it("reports a tag holding a parameterless single-record read beside a read by id, naming both", () => {
    const violations = check([
      operation("Thing_settings", "x.Thing", "GET", "/api/v1/x/thing"),
      operation("Thing_get", "x.Thing", "GET", "/api/v1/x/thing/{thingId}"),
    ], { x: ["x.Thing"] });

    expect(violations.map((one) => one.rule)).toEqual(["base-single-read-beside-id-read"]);
    expect(violations[0]).toEqual(expect.objectContaining({ tag: "x.Thing", method: "GET", path: "/api/v1/x/thing" }));
    expect(violations[0]!.message).toContain("GET /api/v1/x/thing/{thingId}");
  });

  it("checks no tag meta.ignoreTags names", () => {
    const tag = "SimpliXAuthLoginController";
    expect(check([operation("Login_login", tag, "POST", "/api/v1/auth/simplix-auth-login/login")], {}, [tag])).toEqual([]);
    expect(check([
      operation("Thing_settings", "x.Thing", "GET", "/api/v1/x/thing"),
      operation("Thing_get", "x.Thing", "GET", "/api/v1/x/thing/{thingId}"),
    ], { x: ["x.Thing"] }, ["x.Thing"])).toEqual([]);
  });

  it("reports nothing for a document that keeps every convention", () => {
    expect(check(compliant, { x: ["x.Thing"] })).toEqual([]);
  });
});

describe("simplix-react meta and the convention check", () => {
  let projectDir: string;
  let originalCwd: string;
  let originalExit: typeof process.exit;
  let metaPath: string;

  /** A claimed tag with one violation of each kind a claimed tag can hold. */
  const violating = [
    operation("Thing_settings", "x.Thing", "GET", "/api/v1/x/thing"),
    operation("Thing_get", "x.Thing", "GET", "/api/v1/x/thing/{thingId}"),
    operation("Thing_approve", "x.Thing", "POST", "/api/v1/x/other/{otherId}/approve"),
  ];

  beforeEach(async () => {
    originalCwd = process.cwd();
    originalExit = process.exit;
    process.exit = vi.fn((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as never;
    projectDir = await mkdtemp(join(tmpdir(), "meta-conventions-"));
    await writeFile(join(projectDir, "simplix.config.ts"), "export default {};\n");
    await mkdir(join(projectDir, "packages", "domain-x"), { recursive: true });
    metaPath = join(projectDir, "source-meta.json");
    await writeFile(metaPath, JSON.stringify(metaOf(violating)));
    config.openapi[0]!.meta.source = metaPath;
    config.openapi[0]!.domains = { x: ["x.Thing"] };
    process.chdir(projectDir);
    vi.mocked(log.warn).mockClear();
    vi.mocked(log.error).mockClear();
    vi.mocked(log.info).mockClear();
  });

  afterEach(async () => {
    process.chdir(originalCwd);
    process.exit = originalExit;
    await rm(projectDir, { recursive: true, force: true });
  });

  /** Commander keeps the last parse's option values, so each run states every flag it relies on. */
  async function run(...args: string[]): Promise<void> {
    for (const flag of ["domain", "strict", "strictConventions", "checkOnly", "offline"]) metaCommand.setOptionValue(flag, undefined);
    await metaCommand.parseAsync(["node", "simplix-react", ...args]);
  }

  const warnings = () => vi.mocked(log.warn).mock.calls.map(([line]) => String(line));

  it("warns about each violation and a summary, and generates", async () => {
    await run();

    const lines = warnings();
    expect(lines.filter((line) => line.startsWith("Convention base-single-read-beside-id-read: "))).toHaveLength(1);
    expect(lines.filter((line) => line.startsWith("Convention entity-in-address: "))).toHaveLength(1);
    expect(lines.filter((line) => line.startsWith("2 convention violation(s)"))).toEqual([
      "2 convention violation(s) in 1 tag(s) (entity-in-address 1, base-single-read-beside-id-read 1): x.Thing.",
    ]);
    expect(log.error).not.toHaveBeenCalled();
    expect(await readdir(join(projectDir, "packages", "domain-x"))).toContain("src");
    expect(await readdir(projectDir)).toContain("openapi");
  });

  it("exits non-zero under --strict-conventions, before anything is written", async () => {
    await expect(run("--strict-conventions")).rejects.toThrow("process.exit(1)");

    expect(vi.mocked(log.error).mock.calls.map(([line]) => String(line)).join("\n")).toContain("--strict-conventions: 2 convention violation(s)");
    expect(await readdir(join(projectDir, "packages", "domain-x"))).toEqual([]);
    expect((await readdir(projectDir)).sort()).toEqual(["packages", "simplix.config.ts", "source-meta.json"]);
  });

  it("keeps --strict to unclaimed tags: violations alone do not fail it", async () => {
    await run("--strict");

    expect(log.error).not.toHaveBeenCalled();
    expect(await readdir(join(projectDir, "packages", "domain-x"))).toContain("src");
  });

  it("runs the checks and writes nothing under --check-only", async () => {
    await run("--check-only");

    expect(warnings().some((line) => line.startsWith("2 convention violation(s)"))).toBe(true);
    expect(log.error).not.toHaveBeenCalled();
    expect(await readdir(join(projectDir, "packages", "domain-x"))).toEqual([]);
    expect((await readdir(projectDir)).sort()).toEqual(["packages", "simplix.config.ts", "source-meta.json"]);
  });

  it("exits non-zero under --check-only --strict-conventions, and zero where nothing is violated", async () => {
    await expect(run("--check-only", "--strict-conventions")).rejects.toThrow("process.exit(1)");

    vi.mocked(log.error).mockClear();
    vi.mocked(log.warn).mockClear();
    await writeFile(metaPath, JSON.stringify(metaOf(compliant)));
    await run("--check-only", "--strict-conventions");
    expect(log.error).not.toHaveBeenCalled();
    expect(warnings().filter((line) => line.includes("convention"))).toEqual([]);
  });

  describe("and a domain the run does not generate", () => {
    /** Domain `y` holds two tags whose endpoint modules clash: resolving its names throws. */
    const clashing = [
      operation("Widget_one", "y.one.Widget", "GET", "/api/v1/y/one/widget/{widgetId}"),
      operation("Widget_two", "y.two.Widget", "GET", "/api/v1/y/two/widget/{widgetId}"),
    ];

    beforeEach(async () => {
      config.openapi[0]!.domains = { x: ["x.Thing"], y: ["y.one.Widget", "y.two.Widget"] };
      await writeFile(metaPath, JSON.stringify(metaOf([...compliant, ...clashing])));
    });

    it("generates the domain -d names and exits 0", async () => {
      await mkdir(join(projectDir, "packages", "domain-y"), { recursive: true });

      await run("-d", "x");

      expect(log.error).not.toHaveBeenCalled();
      expect(await readdir(join(projectDir, "packages", "domain-x"))).toContain("src");
      expect(await readdir(join(projectDir, "packages", "domain-y"))).toEqual([]);

      await run("-d", "x", "--check-only", "--strict-conventions");
      expect(log.error).not.toHaveBeenCalled();
    });

    it("generates the others where a configured domain has no package folder, and exits 0", async () => {
      await run();

      expect(log.error).not.toHaveBeenCalled();
      expect(await readdir(join(projectDir, "packages", "domain-x"))).toContain("src");
      expect(warnings()).toContain("packages/domain-y does not exist. Run `simplix-react add-domain y` first.");
    });
  });
});
