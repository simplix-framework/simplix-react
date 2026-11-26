import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { initUiCommand } from "./commands/init-ui.js";
import { addAppCommand } from "./commands/add-app.js";
import { addDomainCommand } from "./commands/add-domain.js";
import { addModuleCommand } from "./commands/add-module.js";
import { validateCommand } from "./commands/validate.js";
import { i18nCodegenCommand } from "./commands/i18n-codegen.js";
import { metaCommand } from "./commands/meta.js";
import { metaDiffCommand } from "./commands/meta-diff.js";
import { metaInfoCommand } from "./commands/meta-info.js";
import { checkScreenCommand } from "./commands/check-screen.js";
import { openapiCommand } from "./commands/openapi.js";
import { scaffoldCrudCommand } from "./commands/scaffold-crud.js";
import { addPageCommand } from "./commands/add-page.js";
import { generatedCommand } from "./commands/generated.js";
import { kitFenceCommand } from "./commands/kit-fence.js";
import { cyclesCommand } from "./commands/cycles.js";
import { metaRemovalsCommand } from "./commands/meta-removals.js";
import { frameworkVersion } from "./versions.js";
import { findProjectRoot, pathExists, rootFlagOf, setProjectRootOverride } from "./utils/fs.js";
import { loadConfig } from "./config/config-loader.js";
import { failOnConfigError } from "./config/report-config-error.js";

// ── Load extension plugins ──
// Plugins register spec profiles and schema adapters needed for correct code generation.
// The core CLI is backend-agnostic: which plugins to load is declared by the project
// via the `plugins` field in simplix.config.ts — no extension name is hardcoded here.
// If a profile is declared but its plugin cannot be resolved, the openapi command warns
// and exits rather than silently generating incorrect code.

async function loadPluginModule(root: string, moduleId: string): Promise<boolean> {
  // Resolve from the consumer project root (not from CLI package location).
  // pnpm link: packages live in the .pnpm store and are only resolvable
  // from the project that declares the dependency.
  const projectRequire = createRequire(join(root, "package.json"));

  // Try resolving the main entry, then fall back to dist/index.js
  for (const target of [moduleId, `${moduleId}/dist/index.js`]) {
    try {
      const pluginPath = projectRequire.resolve(target);
      await import(pathToFileURL(pluginPath).href);
      return true;
    } catch {
      // continue
    }
  }

  // Fallback: direct path lookup
  try {
    const pluginEntry = join(root, "node_modules", ...moduleId.split("/"), "dist/index.js");
    if (await pathExists(pluginEntry)) {
      await import(pathToFileURL(pluginEntry).href);
      return true;
    }
  } catch {
    // continue
  }

  return false;
}

async function loadConfiguredPlugins(): Promise<void> {
  const root = await findProjectRoot(process.cwd()).catch(() => process.cwd());
  const config = await loadConfig(root);
  for (const moduleId of config.plugins ?? []) {
    await loadPluginModule(root, moduleId);
  }
}

// `--root <dir>` names the project for every command, and is read first so the plugins it declares
// load from it as well.
setProjectRootOverride(rootFlagOf(process.argv.slice(2)));

// A config file that exists but cannot be loaded ends the run here, before any command runs on
// settings the project did not choose. A project with no config file loads the defaults.
try {
  await loadConfiguredPlugins();
} catch (err) {
  if (!failOnConfigError(err)) throw err;
  process.exit(1);
}

const program = new Command();

program
  .name("simplix-react")
  .description("CLI for scaffolding and validating simplix-react projects")
  .version(frameworkVersion("@simplix-react/cli"))
  .option("--root <dir>", "The project root (default: the nearest directory at or above the working directory holding simplix.config.ts)");

program.addCommand(initCommand);
program.addCommand(addAppCommand);
program.addCommand(addDomainCommand);
program.addCommand(addModuleCommand);
program.addCommand(validateCommand);
program.addCommand(i18nCodegenCommand);
program.addCommand(openapiCommand);
program.addCommand(initUiCommand);
program.addCommand(scaffoldCrudCommand);
program.addCommand(addPageCommand);
program.addCommand(generatedCommand);
program.addCommand(kitFenceCommand);
program.addCommand(metaCommand);
program.addCommand(metaDiffCommand);
program.addCommand(metaInfoCommand);
program.addCommand(checkScreenCommand);
program.addCommand(cyclesCommand);
program.addCommand(metaRemovalsCommand);

// A command that finds no project, or a config it cannot load, prints one line and fails.
try {
  await program.parseAsync();
} catch (err) {
  if (!failOnConfigError(err)) throw err;
}
