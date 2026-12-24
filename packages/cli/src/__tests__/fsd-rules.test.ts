import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { validateFsdRules } from "../validators/fsd-rules.js";
import type { ValidationResult } from "../commands/validate.js";

let tempDir: string;

function makeResult(): ValidationResult {
  return { path: "test", errors: [], warnings: [], passes: [] };
}

beforeEach(async () => {
  tempDir = await mkdtemp(join(tmpdir(), "fsd-rules-test-"));
});

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("validateFsdRules", () => {
  it("does nothing when src does not exist", async () => {
    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors).toHaveLength(0);
    expect(result.passes).toHaveLength(0);
  });

  it("warns about the ModuleManifest stub an older add-module wrote", async () => {
    const srcDir = join(tempDir, "src");
    await mkdir(srcDir, { recursive: true });
    await writeFile(join(srcDir, "manifest.ts"), "export interface ModuleManifest {\n  id: string;\n}\nexport const editorManifest: ModuleManifest = { id: \"editor\" };\n");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.warnings).toEqual([
      "src/manifest.ts declares the ModuleManifest stub nothing reads: delete it and its re-export in src/index.ts",
    ]);
    expect(result.errors).toHaveLength(0);
  });

  it("says nothing of a module with no manifest, which is the shape add-module writes", async () => {
    const srcDir = join(tempDir, "src");
    await mkdir(srcDir, { recursive: true });

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it("says nothing of a manifest.ts that is not the stub", async () => {
    const srcDir = join(tempDir, "src");
    await mkdir(srcDir, { recursive: true });
    await writeFile(join(srcDir, "manifest.ts"), "export const routes = [\"/editor\"];\n");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.warnings).toHaveLength(0);
  });

  it("reports features/ importing from widgets/", async () => {
    const featuresDir = join(tempDir, "src/features");
    await mkdir(featuresDir, { recursive: true });
    await writeFile(join(featuresDir, "foo.ts"), 'import { Bar } from "../widgets/bar";\n');
    await writeFile(join(tempDir, "src/manifest.ts"), "export default {};");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors.some((e) => e.includes("features/ imports from widgets/"))).toBe(true);
  });

  it("passes when features/ has no widgets imports", async () => {
    const featuresDir = join(tempDir, "src/features");
    await mkdir(featuresDir, { recursive: true });
    await writeFile(join(featuresDir, "foo.ts"), 'import { x } from "./utils";\n');
    await writeFile(join(tempDir, "src/manifest.ts"), "export default {};");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.passes).toContain("FSD: features/ has no widgets/ imports");
  });

  it("reports shared/ importing from features/", async () => {
    const sharedDir = join(tempDir, "src/shared");
    await mkdir(sharedDir, { recursive: true });
    await writeFile(join(sharedDir, "util.ts"), 'import { x } from "../features/foo";\n');
    await writeFile(join(tempDir, "src/manifest.ts"), "export default {};");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors.some((e) => e.includes("shared/ imports from"))).toBe(true);
  });

  it("reports shared/ importing from widgets/", async () => {
    const sharedDir = join(tempDir, "src/shared");
    await mkdir(sharedDir, { recursive: true });
    await writeFile(join(sharedDir, "util.ts"), 'import { y } from "../widgets/bar";\n');
    await writeFile(join(tempDir, "src/manifest.ts"), "export default {};");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors.some((e) => e.includes("shared/ imports from"))).toBe(true);
  });

  it("passes when shared/ has no features/widgets imports", async () => {
    const sharedDir = join(tempDir, "src/shared");
    await mkdir(sharedDir, { recursive: true });
    await writeFile(join(sharedDir, "util.ts"), 'import { x } from "./helpers";\n');
    await writeFile(join(tempDir, "src/manifest.ts"), "export default {};");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.passes).toContain("FSD: shared/ has no features/widgets imports");
  });

  it("detects import violations via require syntax", async () => {
    const featuresDir = join(tempDir, "src/features");
    await mkdir(featuresDir, { recursive: true });
    await writeFile(join(featuresDir, "foo.ts"), 'const x = require("../widgets/bar");\n');
    await writeFile(join(tempDir, "src/manifest.ts"), "export default {};");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors.some((e) => e.includes("features/ imports from widgets/"))).toBe(true);
  });

  it("handles multiple files with violations", async () => {
    const featuresDir = join(tempDir, "src/features");
    await mkdir(featuresDir, { recursive: true });
    await writeFile(join(featuresDir, "foo.ts"), 'import { A } from "../widgets/a";\n');
    await writeFile(join(featuresDir, "bar.ts"), 'import { B } from "../widgets/b";\n');
    await writeFile(join(tempDir, "src/manifest.ts"), "export default {};");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors.filter((e) => e.includes("features/ imports from widgets/")).length).toBe(2);
  });

  it("passes a locale namespace named after a layer", async () => {
    // `locales/widgets/en.json` is the translation file of the namespace `widgets`, not the layer.
    await mkdir(join(tempDir, "src/shared/ui"), { recursive: true });
    await mkdir(join(tempDir, "src/features/call"), { recursive: true });
    await mkdir(join(tempDir, "src/widgets"), { recursive: true });
    await mkdir(join(tempDir, "src/locales/widgets"), { recursive: true });
    await mkdir(join(tempDir, "src/locales/features"), { recursive: true });
    await writeFile(join(tempDir, "src/shared/ui/notice.tsx"), [
      'import en from "../../locales/widgets/en.json";',
      'import ko from "../../locales/features/ko.json";',
      'import aliased from "@/locales/widgets/ja.json";',
    ].join("\n"));
    await writeFile(join(tempDir, "src/features/call/model.ts"), 'import en from "../../locales/widgets/en.json";\n');

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors).toEqual([]);
    expect(result.passes).toContain("FSD: shared/ has no features/widgets imports");
    expect(result.passes).toContain("FSD: features/ has no widgets/ imports");
  });

  it("passes a folder of a lower layer that is named after a layer", async () => {
    await mkdir(join(tempDir, "src/shared/lib/widgets"), { recursive: true });
    await writeFile(join(tempDir, "src/shared/lib/table.ts"), 'import { cell } from "./widgets/cell";\n');
    await writeFile(join(tempDir, "src/shared/lib/widgets/cell.ts"), "export const cell = 1;\n");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors).toEqual([]);
  });

  it("reports a layer import from any depth, by where it resolves", async () => {
    await mkdir(join(tempDir, "src/shared/ui/deep"), { recursive: true });
    await mkdir(join(tempDir, "src/features/call"), { recursive: true });
    await writeFile(join(tempDir, "src/shared/ui/deep/a.ts"), [
      'import { Bar } from "../../../widgets/bar";',
      'import { model } from "../../../features/call/model";',
    ].join("\n"));
    await writeFile(join(tempDir, "src/features/call/model.ts"), 'import { Bar } from "../../widgets/bar/index.js";\n');

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors.filter((e) => e.startsWith("shared/ imports from"))).toHaveLength(2);
    expect(result.errors.filter((e) => e.startsWith("features/ imports from widgets/"))).toHaveLength(1);
  });

  it("reports an import of the layer folder itself", async () => {
    await mkdir(join(tempDir, "src/shared"), { recursive: true });
    await mkdir(join(tempDir, "src/widgets"), { recursive: true });
    await writeFile(join(tempDir, "src/widgets/index.ts"), "export const Bar = 1;\n");
    await writeFile(join(tempDir, "src/shared/util.ts"), 'import { Bar } from "../widgets";\n');

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("shared/ imports from ../widgets");
  });

  it("passes a source file named after a layer, which is no layer folder", async () => {
    await mkdir(join(tempDir, "src/shared"), { recursive: true });
    await writeFile(join(tempDir, "src/widgets.ts"), "export const names = [];\n");
    await writeFile(join(tempDir, "src/shared/util.ts"), 'import { names } from "../widgets";\n');

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors).toEqual([]);
  });

  it("keeps the meaning of a bare layer import, and passes another package's subpath", async () => {
    await mkdir(join(tempDir, "src/shared"), { recursive: true });
    await writeFile(join(tempDir, "src/shared/bare.ts"), [
      'import { a } from "widgets/bar";',
      'import { b } from "@/features/call";',
      'import { c } from "src/widgets/bar";',
    ].join("\n"));
    await writeFile(join(tempDir, "src/shared/packages.ts"), [
      'import { d } from "@scope/other-module/widgets";',
      'import { e } from "@scope/ui-kit/widgets/table";',
      'import { f } from "some-widgets/list";',
    ].join("\n"));

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.errors).toHaveLength(3);
    expect(result.errors.every((e) => e.includes("bare.ts"))).toBe(true);
  });

  it("ignores lines without import/require", async () => {
    const featuresDir = join(tempDir, "src/features");
    await mkdir(featuresDir, { recursive: true });
    await writeFile(join(featuresDir, "foo.ts"), [
      "// This is a comment about widgets/",
      "const widgets = 'just a string';",
      'import { x } from "./safe";\n',
    ].join("\n"));
    await writeFile(join(tempDir, "src/manifest.ts"), "export default {};");

    const result = makeResult();
    await validateFsdRules(tempDir, result);
    expect(result.passes).toContain("FSD: features/ has no widgets/ imports");
  });
});
