import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { workspaceCatalogNames } from "../utils/workspace-catalog.js";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "workspace-catalog-test-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("workspaceCatalogNames", () => {
  it("names the packages the default catalog of the workspace holds", async () => {
    await writeFile(join(dir, "pnpm-workspace.yaml"), 'packages:\n  - modules/*\ncatalog:\n  lucide-react: ^1.0.0\n  "@tanstack/react-query": ^5.90.0\n');
    expect([...(await workspaceCatalogNames(dir))].sort()).toEqual(["@tanstack/react-query", "lucide-react"]);
  });

  it("names none where the workspace declares no catalog", async () => {
    await writeFile(join(dir, "pnpm-workspace.yaml"), "packages:\n  - modules/*\n");
    expect((await workspaceCatalogNames(dir)).size).toBe(0);
  });

  it("names none where the directory holds no workspace file", async () => {
    expect((await workspaceCatalogNames(dir)).size).toBe(0);
  });

  it("leaves the named catalogs out, which a package reads by a name of its own", async () => {
    await writeFile(join(dir, "pnpm-workspace.yaml"), "catalogs:\n  legacy:\n    react: ^18.0.0\n");
    expect((await workspaceCatalogNames(dir)).size).toBe(0);
  });
});
