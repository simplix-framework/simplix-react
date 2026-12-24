import { dirname, join, resolve, sep } from "node:path";
import { readFile, stat } from "node:fs/promises";
import { pathExists } from "../utils/fs.js";
import { collectTsFiles } from "../utils/collect-files.js";
import type { ValidationResult } from "../commands/validate.js";

/**
 * FSD Layer Rules:
 * - features/ cannot import from widgets/
 * - shared/ cannot import from features/ or widgets/
 * - A module declares no `ModuleManifest` stub: nothing in the framework or an app reads one, and
 *   the `add-module` template that wrote it no longer does
 *
 * An import is judged by where it leads, not by the words in its path ({@link importsLayer}): the
 * translation file `locales/widgets/en.json` of the namespace `widgets` is no import of the layer.
 */
/** The interface the `add-module` template used to declare in every module's `src/manifest.ts`. */
const UNREAD_MANIFEST = /\binterface\s+ModuleManifest\b/;

export async function validateFsdRules(
  moduleDir: string,
  result: ValidationResult,
  _options?: { fix?: boolean; type?: "module" | "app" },
): Promise<void> {
  const srcDir = join(moduleDir, "src");
  if (!(await pathExists(srcDir))) return;

  // A manifest stub an older `add-module` wrote: declared, re-exported, read by nobody.
  const manifestPath = join(srcDir, "manifest.ts");
  if (await pathExists(manifestPath)) {
    const content = await readFile(manifestPath, "utf-8");
    if (UNREAD_MANIFEST.test(content)) {
      result.warnings.push(
        "src/manifest.ts declares the ModuleManifest stub nothing reads: delete it and its re-export in src/index.ts",
      );
    }
  }

  // Check FSD layer violations
  const featuresDir = join(srcDir, "features");
  const sharedDir = join(srcDir, "shared");

  // features/ should not import from widgets/
  if (await pathExists(featuresDir)) {
    const violations = await findImportViolations(featuresDir, srcDir, ["widgets"]);
    if (violations.length > 0) {
      for (const v of violations) {
        result.errors.push(
          `features/ imports from widgets/ (${v.file}:${v.line})`,
        );
      }
    } else {
      result.passes.push("FSD: features/ has no widgets/ imports");
    }
  }

  // shared/ should not import from features/ or widgets/
  if (await pathExists(sharedDir)) {
    const violations = await findImportViolations(sharedDir, srcDir, ["features", "widgets"]);
    if (violations.length > 0) {
      for (const v of violations) {
        result.errors.push(
          `shared/ imports from ${v.importPath} (${v.file}:${v.line})`,
        );
      }
    } else {
      result.passes.push("FSD: shared/ has no features/widgets imports");
    }
  }
}

interface ImportViolation {
  file: string;
  line: number;
  importPath: string;
}

/** A layer a lower layer may not import. */
export type FsdLayer = "features" | "widgets";

/**
 * The leading segment of a bare import that stands for the module's source root: `@/widgets/x`,
 * `~/widgets/x`, `#/widgets/x` and `src/widgets/x` all name `src/widgets/x`.
 */
const SOURCE_ROOT_ALIASES: ReadonlySet<string> = new Set(["@", "~", "#", "src"]);

/**
 * Whether the import `importPath`, written in the file `file`, leads into the layer folder
 * `src/<layer>` of the module whose source root is `srcDir`.
 *
 * - A relative import is resolved against the importing file: it imports the layer when it lands on
 *   the layer folder itself (`../widgets`, where `layerIsFolder` says the folder exists) or inside
 *   it (`../../widgets/bar`). A path that only carries the layer's name (`../../locales/widgets/en.json`,
 *   `./widgets/cell` of a folder inside `shared/`) lands elsewhere and is no import of the layer.
 * - A bare import names the layer when it starts at the source root with it: `widgets/bar`, or the
 *   layer after a source root alias (`@/widgets`, `src/widgets/bar`). Any other bare import is
 *   another package (`@scope/other-module/widgets`), which is not this module's layer.
 */
export function importsLayer(importPath: string, file: string, srcDir: string, layer: FsdLayer, layerIsFolder: boolean): boolean {
  if (importPath === "." || importPath === ".." || importPath.startsWith("./") || importPath.startsWith("../")) {
    const layerDir = resolve(srcDir, layer);
    const target = resolve(dirname(file), importPath);
    if (target === layerDir) return layerIsFolder;
    return target.startsWith(layerDir + sep);
  }
  const segments = importPath.split("/");
  if (SOURCE_ROOT_ALIASES.has(segments[0])) return segments[1] === layer;
  return segments[0] === layer && segments.length > 1;
}

async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function findImportViolations(
  dir: string,
  srcDir: string,
  forbiddenLayers: readonly FsdLayer[],
): Promise<ImportViolation[]> {
  const violations: ImportViolation[] = [];
  const files = await collectTsFiles(dir);
  const layers = await Promise.all(
    forbiddenLayers.map(async (layer) => ({ layer, isFolder: await isFolder(join(srcDir, layer)) })),
  );

  for (const file of files) {
    const content = await readFile(file, "utf-8");
    const lines = content.split("\n");

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Match import/require statements
      const importMatch = line.match(
        /(?:import|from|require)\s*\(?["']([^"']+)["']/,
      );
      if (!importMatch) continue;

      const importPath = importMatch[1];
      // Only report once per line even if it leads into more than one layer
      const isViolation = layers.some(({ layer, isFolder: layerIsFolder }) =>
        importsLayer(importPath, file, srcDir, layer, layerIsFolder),
      );
      if (isViolation) {
        violations.push({ file, line: i + 1, importPath });
      }
    }
  }

  return violations;
}
