// Framework and dependency versions — injected at build time by tsup.
// See tsup.config.ts for the version collection logic.

declare const __FW_VERSIONS__: Record<string, string>;
declare const __DEP_VERSIONS__: Record<string, string>;

// ---------------------------------------------------------------------------
// Framework package versions
// ---------------------------------------------------------------------------

type FrameworkPkg =
  | "@simplix-react/cli"
  | "@simplix-react/contract"
  | "@simplix-react/react"
  | "@simplix-react/form"
  | "@simplix-react/mock"
  | "@simplix-react/i18n"
  | "@simplix-react/testing"
  | "@simplix-react/ui"
  | "@simplix-react/api";

const FW_KEY_MAP: Record<FrameworkPkg, string> = {
  "@simplix-react/cli": "cli",
  "@simplix-react/contract": "contract",
  "@simplix-react/react": "react",
  "@simplix-react/form": "form",
  "@simplix-react/mock": "mock",
  "@simplix-react/i18n": "i18n",
  "@simplix-react/testing": "testing",
  "@simplix-react/ui": "ui",
  "@simplix-react/api": "api",
};

export function frameworkVersion(pkg: FrameworkPkg): string {
  return __FW_VERSIONS__[FW_KEY_MAP[pkg]];
}

export function frameworkRange(pkg: FrameworkPkg): string {
  return `^${frameworkVersion(pkg)}`;
}

// ---------------------------------------------------------------------------
// Dependency versions
// ---------------------------------------------------------------------------

export function depVersion(pkg: string): string {
  const v = __DEP_VERSIONS__[pkg];
  if (!v) throw new Error(`Unknown dependency: ${pkg}. Add it to tsup.config.ts CONSUMER_DEPS.`);
  return v;
}

// ---------------------------------------------------------------------------
// Template context helpers
// ---------------------------------------------------------------------------

/** Convert "@tanstack/react-query" → "tanstackReactQuery" */
function pkgNameToKey(name: string): string {
  return name
    .replace(/^@/, "")
    .split(/[/-]/)
    .map((part, i) =>
      i === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join("");
}

/**
 * Adds framework version and dependency version Handlebars variables to a template context.
 *
 * Framework versions (caret ranges):
 *   {{fw.meta}}, {{fw.cli}}, {{fw.contract}}, {{fw.react}}, {{fw.mock}}, {{fw.i18n}}
 *
 * Framework exact versions (for pnpm catalog):
 *   {{fwExact.meta}}, {{fwExact.cli}}, {{fwExact.contract}}, etc.
 *
 * Dependency versions (as-is from package.json):
 *   {{deps.zod}}, {{deps.typescript}}, {{deps.tanstackReactQuery}}, etc.
 *
 * A package written into a workspace that already stands passes the names of the workspace
 * catalog: a dependency the catalog holds is then written as `catalog:`, so the new package
 * resolves the version its neighbours do. A bundled version beside a catalog entry of another major
 * version type-checks and then fails where the two copies meet at run time.
 *
 * @param ctx the template context
 * @param catalog the package names the workspace catalog holds
 */
export function withVersions<T extends Record<string, unknown>>(ctx: T, catalog: ReadonlySet<string> = new Set()) {
  const fw: Record<string, string> = {};
  const fwExact: Record<string, string> = {};
  for (const [key, version] of Object.entries(__FW_VERSIONS__)) {
    fw[key] = `^${version}`;
    fwExact[key] = version;
  }

  const deps: Record<string, string> = {};
  for (const [name, version] of Object.entries(__DEP_VERSIONS__)) {
    deps[pkgNameToKey(name)] = catalog.has(name) ? "catalog:" : version;
  }

  return { ...ctx, fw, fwExact, deps };
}
