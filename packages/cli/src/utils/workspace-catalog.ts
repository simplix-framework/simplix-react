import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

import { pathExists } from "./fs.js";

/**
 * The package names the default catalog of a workspace holds (`catalog:` of
 * `pnpm-workspace.yaml`), which a package of the workspace reads as `catalog:`.
 *
 * A named catalog (`catalogs:`) is read by a name the package chooses, so it is left out.
 *
 * @param rootDir the workspace root
 * @returns the names, or none where the workspace declares no default catalog
 */
export async function workspaceCatalogNames(rootDir: string): Promise<ReadonlySet<string>> {
  const path = join(rootDir, "pnpm-workspace.yaml");
  if (!(await pathExists(path))) return new Set();
  const catalog = (parseYaml(await readFile(path, "utf-8")) as { catalog?: unknown } | null)?.catalog;
  return new Set(typeof catalog === "object" && catalog !== null ? Object.keys(catalog) : []);
}
