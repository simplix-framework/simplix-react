import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { entriesNamedBy, generatedCommand, generatedFailures, generatedReport, regenerateAll, regenerateNamed, unstartedPages, type GeneratedEntry } from "../commands/generated.js";
import { shareReport } from "../commands/generated-share.js";
import { runAddPage } from "../commands/add-page.js";
import { captureWrites, writeFileWithDir } from "../utils/fs.js";

/** The report without the blocks files, which are tracked too and are not what these cases are about. */
const pageReport = async (root: string) => (await generatedReport(root)).filter((entry) => !entry.path.endsWith(".blocks.tsx"));


const TEMPLATE_DIR = ".simplix/templates";
const page = (body: string) => `/**\n * @simplix-generated page/static-page\n */\nexport function {{NamePascal}}Page() {\n  return "${body}";\n}\n`;

describe("generated-state report", () => {
  let root: string;
  let cwd: string;
  const pagePath = () => join(root, "apps/web/src/pages/about/page.tsx");
  const setTemplate = (body: string) => writeFile(join(root, TEMPLATE_DIR, "static-page.hbs"), page(body));
  const basePath = () => join(root, ".simplix/generated/apps/web/src/pages/about/page.tsx");
  const setStory = (body: string) =>
    writeFile(
      join(root, TEMPLATE_DIR, "static-page.stories.hbs"),
      `/**\n * @simplix-generated story/static-page\n */\nexport default { title: "{{storyTitle}}" };\n\nexport const Story = "${body}";\n\nexport const Frame = {};\n`,
    );

  beforeEach(async () => {
    cwd = process.cwd();
    root = await mkdtemp(join(tmpdir(), "simplix-generated-"));
    // A story directory is configured throughout; only the story test supplies a story template.
    await writeFile(join(root, "simplix.config.ts"), 'export default { templates: { storiesDir: "stories" } };\n');
    await mkdir(join(root, TEMPLATE_DIR), { recursive: true });
    await mkdir(join(root, "stories"));
    await setTemplate("v1");
    // The roots the generators resolve against are the real paths the OS reports for the cwd.
    root = await realpath(root);
    process.chdir(root);
    await runAddPage("static", "about", { app: "web" });
  });

  afterEach(async () => {
    process.chdir(cwd);
    await rm(root, { recursive: true, force: true });
  });

  it("records the command that laid a file down after its fingerprint", async () => {
    expect(await readFile(pagePath(), "utf-8")).toMatch(/@simplix-render [0-9a-f]{12} add-page static-page about --app web/);
  });

  it("writes and records the render as the template produced it when no formatter is configured", async () => {
    const held = await readFile(pagePath(), "utf-8");
    expect(held).toContain('return "v1";');
    expect(await readFile(basePath(), "utf-8")).toBe(held);
  });

  it("reports an untouched file as untouched while the template still renders it", async () => {
    expect(await pageReport(root)).toEqual([
      { path: "apps/web/src/pages/about/page.tsx", state: "untouched", origin: "add-page static-page about --app web" },
    ]);
  });

  it("reports an untouched file as stale once the template changes, and --all rewrites it", async () => {
    await setTemplate("v2");
    const before = await readFile(pagePath(), "utf-8");
    expect((await pageReport(root))[0]?.state).toBe("stale");
    // The report itself writes nothing.
    expect(await readFile(pagePath(), "utf-8")).toBe(before);
    await regenerateAll(root);
    expect(await readFile(pagePath(), "utf-8")).toContain('"v2"');
    expect((await pageReport(root))[0]?.state).toBe("untouched");
  });

  it("merges a template change into an edited file and keeps the edits", async () => {
    await writeFile(pagePath(), (await readFile(pagePath(), "utf-8")) + "export const extra = 1;\n");
    await setTemplate("v2");
    expect((await pageReport(root))[0]).toMatchObject({ state: "edited", merge: "merged" });
    const { writes } = await regenerateAll(root);
    expect(writes.find((w) => w.path.endsWith("about/page.tsx"))?.outcome).toBe("merged");
    const merged = await readFile(pagePath(), "utf-8");
    expect(merged).toContain('"v2"');
    expect(merged).toContain("export const extra = 1;");
    // The new render is the base now, so the next run has nothing left to merge.
    expect(await readFile(basePath(), "utf-8")).toContain('"v2"');
    expect((await pageReport(root))[0]).toMatchObject({ state: "edited", merge: "current" });
  });

  it("reports a conflicting edit with its hunks and leaves the file alone", async () => {
    const edited = (await readFile(pagePath(), "utf-8")).replace('"v1"', '"customised"');
    await writeFile(pagePath(), edited);
    await setTemplate("v2");
    const [entry] = await pageReport(root);
    expect(entry).toMatchObject({ state: "edited", merge: "conflict" });
    expect(entry?.hunks?.[0]).toMatch(/<<<<<<< edited\n[\s\S]*"customised"[\s\S]*=======\n[\s\S]*"v2"[\s\S]*>>>>>>> template/);
    const { writes } = await regenerateAll(root);
    expect(writes.find((w) => w.path.endsWith("about/page.tsx"))?.outcome).toBe("conflict");
    expect(await readFile(pagePath(), "utf-8")).toBe(edited);
    await regenerateAll(root, true);
    expect(await readFile(pagePath(), "utf-8")).toContain("<<<<<<< edited");
  });

  it("writes a file new to the templates, and leaves a deleted one deleted while its origin holds another", async () => {
    const storyPath = join(root, "stories/web-about.stories.tsx");
    await setStory("s1");
    await regenerateAll(root);
    expect(await readFile(storyPath, "utf-8")).toContain('"s1"');
    await rm(pagePath());
    await setTemplate("v2");
    await setStory("s2");
    const { writes } = await regenerateAll(root);
    expect(writes.find((w) => w.path === pagePath())?.outcome).toBe("removed");
    await expect(readFile(pagePath(), "utf-8")).rejects.toThrow();
    expect(await readFile(storyPath, "utf-8")).toContain('"s2"');
  });

  it("reports an edited file with no stored base as no-base and keeps it", async () => {
    const edited = (await readFile(pagePath(), "utf-8")) + "export const extra = 1;\n";
    await writeFile(pagePath(), edited);
    await rm(join(root, ".simplix/generated"), { recursive: true });
    await setTemplate("v2");
    expect((await pageReport(root))[0]).toMatchObject({ state: "edited", merge: "no-base" });
    await regenerateAll(root);
    expect(await readFile(pagePath(), "utf-8")).toBe(edited);
  });

  it("bootstraps the base of an edited file whose fingerprint the current templates reproduce", async () => {
    await writeFile(pagePath(), (await readFile(pagePath(), "utf-8")) + "export const extra = 1;\n");
    await rm(join(root, ".simplix/generated"), { recursive: true });
    await regenerateAll(root);
    expect(await readFile(basePath(), "utf-8")).toContain('"v1"');
    await setTemplate("v2");
    await regenerateAll(root);
    expect(await readFile(pagePath(), "utf-8")).toMatch(/"v2"[\s\S]*export const extra = 1;/);
  });

  it("merges a template change into an edited story the same way", async () => {
    await setStory("s1");
    await runAddPage("static", "about", { app: "web" });
    const story = join(root, "stories/web-about.stories.tsx");
    await writeFile(story, (await readFile(story, "utf-8")) + "export const Extra = {};\n");
    await setStory("s2");
    const { writes } = await regenerateAll(root);
    expect(writes.find((w) => w.path === story)?.outcome).toBe("merged");
    expect(await readFile(story, "utf-8")).toMatch(/"s2"[\s\S]*export const Extra = \{\};/);
    // A conflicting edit to the story is reported and left alone.
    const conflicting = (await readFile(story, "utf-8")).replace('"s2"', '"mine"');
    await writeFile(story, conflicting);
    await setStory("s3");
    expect((await regenerateAll(root)).writes.find((w) => w.path === story)?.outcome).toBe("conflict");
    expect(await readFile(story, "utf-8")).toBe(conflicting);
  });

  it("reports a file stamped without an origin as unchecked", async () => {
    const text = (await readFile(pagePath(), "utf-8")).replace(/ add-page static-page about --app web/, "");
    await writeFile(pagePath(), text);
    expect((await pageReport(root))[0]?.state).toBe("unchecked");
  });

  describe("a regeneration narrowed to named files", () => {
    const storyPath = () => join(root, "stories/web-about.stories.tsx");
    const readStoryBase = () => readFile(join(root, ".simplix/generated/stories/web-about.stories.tsx"), "utf-8");

    beforeEach(async () => {
      await setStory("s1");
      await regenerateAll(root);
      await setTemplate("v2");
      await setStory("s2");
    });

    it("rewrites the named file and its base, and leaves its origin's other files as they were", async () => {
      const storyBefore = await readFile(storyPath(), "utf-8");
      const storyBaseBefore = await readStoryBase();
      const { origins, writes, unrecorded } = await regenerateNamed(root, [pagePath()]);
      expect(origins).toEqual(["add-page static-page about --app web"]);
      expect(unrecorded).toEqual([]);
      expect(writes.map((w) => [w.path, w.outcome])).toEqual([[pagePath(), "written"]]);
      expect(await readFile(pagePath(), "utf-8")).toContain('"v2"');
      expect(await readFile(basePath(), "utf-8")).toContain('"v2"');
      expect(await readFile(storyPath(), "utf-8")).toBe(storyBefore);
      expect(await readStoryBase()).toBe(storyBaseBefore);
      const report = await generatedReport(root);
      expect(report.find((e) => e.path === "apps/web/src/pages/about/page.tsx")?.state).toBe("untouched");
      expect(report.find((e) => e.path.endsWith("web-about.stories.tsx"))?.state).toBe("stale");
    });

    it("merges into a named edited file, and writes conflict markers only when asked", async () => {
      const edited = (await readFile(pagePath(), "utf-8")).replace('"v1"', '"customised"');
      await writeFile(pagePath(), edited);
      const kept = await regenerateNamed(root, [pagePath()]);
      expect(kept.writes.map((w) => w.outcome)).toEqual(["conflict"]);
      expect(await readFile(pagePath(), "utf-8")).toBe(edited);
      await regenerateNamed(root, [pagePath()], true);
      expect(await readFile(pagePath(), "utf-8")).toContain("<<<<<<< edited");
      expect(await readFile(storyPath(), "utf-8")).toContain('"s1"');
    });

    it("names a file that records no origin instead of rendering it", async () => {
      const text = (await readFile(pagePath(), "utf-8")).replace(/ add-page static-page about --app web/, "");
      await writeFile(pagePath(), text);
      const { origins, writes, unrecorded } = await regenerateNamed(root, [pagePath()]);
      expect(origins).toEqual([]);
      expect(writes).toEqual([]);
      expect(unrecorded).toEqual([pagePath()]);
      expect(await readFile(pagePath(), "utf-8")).toBe(text);
    });

    it("is what `simplix-react generated --all <path>` runs, and a path still refuses --share", async () => {
      const storyBefore = await readFile(storyPath(), "utf-8");
      await generatedCommand.parseAsync(["node", "simplix-react", "--all", "apps/web/src/pages/about/page.tsx"]);
      expect(await readFile(pagePath(), "utf-8")).toContain('"v2"');
      expect(await readFile(storyPath(), "utf-8")).toBe(storyBefore);
      const exit = process.exitCode;
      process.exitCode = undefined;
      expect(exit).toBeUndefined();
      await generatedCommand.parseAsync(["node", "simplix-react", "--share", "apps/web/src/pages/about/page.tsx"]);
      expect(process.exitCode).toBe(1);
      process.exitCode = undefined;
    });
  });
});

describe("block share report", () => {
  let root: string;
  let cwd: string;

  beforeEach(async () => {
    cwd = process.cwd();
    root = await mkdtemp(join(tmpdir(), "simplix-share-"));
    await writeFile(join(root, "simplix.config.ts"), "export default {};\n");
    await mkdir(join(root, TEMPLATE_DIR), { recursive: true });
    await writeFile(join(root, TEMPLATE_DIR, "static-page.hbs"), page("v1"));
    process.chdir(root);
    for (const name of ["about", "contact", "terms"]) await runAddPage("static", name, { app: "web" });
  });

  afterEach(async () => {
    process.chdir(cwd);
    await rm(root, { recursive: true, force: true });
  });

  const edit = async (name: string, line: string) => {
    const file = join(root, `apps/web/src/pages/${name}/page.tsx`);
    await writeFile(file, (await readFile(file, "utf-8")) + line + "\n");
  };

  it("counts customised lines against the render and flags a customisation two screens repeat", async () => {
    await edit("about", "export const AboutBanner = useNotice(\"about\", { tone: \"info\" });");
    await edit("contact", "export const ContactBanner = useNotice(\"contact\", { tone: \"info\" });");
    await edit("terms", "export const termsOnlyThing = renderTheTermsOnce(\"terms-v3\");");
    const kept = new Map<string, string>();
    const { screens, recurring } = await shareReport(await realpath(root), await generatedReport(root, true, kept), kept);
    const about = screens.find((s) => s.screen === "about");
    expect(about?.customised).toBe(1);
    expect(about?.generated).toBeGreaterThan(0);
    expect(screens.find((s) => s.screen === "terms")?.customised).toBe(1);
    expect(screens.every((s) => s.blocks === 0)).toBe(true);
    expect(recurring).toEqual([
      { line: 'export const <entity>Banner = useNotice("<entity>", { tone: "info" });', screens: ["about", "contact"] },
    ]);
  });

  it("reports an untouched screen as wholly generated", async () => {
    const kept = new Map<string, string>();
    const { screens, recurring } = await shareReport(await realpath(root), await generatedReport(root, true, kept), kept);
    expect(screens.every((s) => s.customised === 0 && s.share === 0)).toBe(true);
    expect(recurring).toEqual([]);
  });
});

describe("captureWrites", () => {
  it("records writes instead of making them", async () => {
    const target = join(tmpdir(), `simplix-capture-${Date.now()}.txt`);
    const sink = await captureWrites(() => writeFileWithDir(target, "x"));
    expect(sink.get(target)).toBe("x");
    await expect(readFile(target, "utf-8")).rejects.toThrow();
  });
});

describe("generated files under a project formatter", () => {
  let root: string;
  let cwd: string;
  const pagePath = () => join(root, "apps/web/src/pages/about/page.tsx");
  // Three lines apart, so an edit at the end of the file and a template change in the body merge.
  const template = (body: string) =>
    `/**\n * @simplix-generated page/static-page\n */\nexport function {{NamePascal}}Page() {\n  return "${body}";\n}\n\nexport const a = 1;\n\nexport const b = 2;\n\nexport const c = 3;\n`;
  const setTemplate = (body: string) => writeFile(join(root, TEMPLATE_DIR, "static-page.hbs"), template(body));

  beforeEach(async () => {
    cwd = process.cwd();
    root = await realpath(await mkdtemp(join(tmpdir(), "simplix-generated-format-")));
    // A formatter that rewrites double quotes as single ones, the way a project's formatter would
    // rewrite a template's spelling before the file is committed.
    await writeFile(
      join(root, "simplix.config.ts"),
      "export default { generated: { format: (source: string) => source.replace(/\"/g, \"'\") } };\n",
    );
    await mkdir(join(root, TEMPLATE_DIR), { recursive: true });
    await setTemplate("v1");
    process.chdir(root);
    await runAddPage("static", "about", { app: "web" });
  });

  afterEach(async () => {
    process.chdir(cwd);
    await rm(root, { recursive: true, force: true });
  });

  it("writes and records the formatted render, and reports it untouched", async () => {
    const held = await readFile(pagePath(), "utf-8");
    expect(held).toContain("return 'v1';");
    expect(await readFile(join(root, ".simplix/generated/apps/web/src/pages/about/page.tsx"), "utf-8")).toBe(held);
    expect((await pageReport(root))[0]?.state).toBe("untouched");
  });

  it("merges a template change into an edited, formatted file without a conflict", async () => {
    await writeFile(pagePath(), (await readFile(pagePath(), "utf-8")).replace("export const c = 3;", "export const c = 4;"));
    await setTemplate("v2");
    const { writes } = await regenerateAll(root);
    expect(writes.find((w) => w.path === pagePath())?.outcome).toBe("merged");
    const merged = await readFile(pagePath(), "utf-8");
    expect(merged).toContain("return 'v2';");
    expect(merged).toContain("export const c = 4;");
    expect(await pageReport(root)).toEqual([expect.objectContaining({ state: "edited", merge: "current" })]);
  });

  it("merges an edited file whose stamp line differs from its base's without a conflict", async () => {
    const edited = (await readFile(pagePath(), "utf-8"))
      .replace(/@simplix-render [0-9a-f]{12}/, "@simplix-render 000000000000")
      .replace("export const c = 3;", "export const c = 4;");
    await writeFile(pagePath(), edited);
    await setTemplate("v2");
    const { writes } = await regenerateAll(root);
    expect(writes.find((w) => w.path === pagePath())?.outcome).toBe("merged");
    expect(await readFile(pagePath(), "utf-8")).toContain("return 'v2';");
  });
});

describe("the generated report's exit", () => {
  const entry = (over: Partial<GeneratedEntry>): GeneratedEntry => ({ path: "a.tsx", state: "edited", ...over });
  const fails = (entries: GeneratedEntry[], check = false) => generatedFailures(entries, { check, conflicted: false }).length > 0;

  it("fails only on a page that did not start from a template", () => {
    expect(generatedFailures([], { check: false, conflicted: false, unstarted: ["modules/a/src/pages/x/page.tsx"] })).toHaveLength(1);
    expect(fails([entry({ merge: "conflict" }), entry({ state: "stale" }), entry({ merge: "no-base" }), entry({ merge: "no-origin" }), entry({ merge: "merged" })])).toBe(false);
    expect(generatedFailures([], { check: false, conflicted: true })).toHaveLength(0);
  });

  it("fails a stale file, a conflict, a missing base or origin and a pending merge under --check", () => {
    for (const over of [{ merge: "conflict" as const }, { state: "stale" as const }, { merge: "no-base" as const }, { merge: "no-origin" as const }, { merge: "merged" as const }]) {
      expect(fails([entry(over)], true)).toBe(true);
    }
    expect(fails([entry({ state: "untouched" }), entry({ merge: "current" })], true)).toBe(false);
  });
});

describe("pages that did not start from a template", () => {
  it("lists a page file with no generated marker and leaves a generated one and other files alone", async () => {
    const root = await mkdtemp(join(tmpdir(), "simplix-unstarted-"));
    await mkdir(join(root, "modules/a/src/pages/hand"), { recursive: true });
    await mkdir(join(root, "modules/a/src/pages/made"), { recursive: true });
    await writeFile(join(root, "modules/a/src/pages/hand/page.tsx"), "export const x = 1;\n");
    await writeFile(join(root, "modules/a/src/pages/hand/helper.tsx"), "export const y = 1;\n");
    await writeFile(join(root, "modules/a/src/pages/made/crud-page.tsx"), "/** @simplix-generated page/x */\n");
    expect(await unstartedPages(root)).toEqual(["modules/a/src/pages/hand/page.tsx"]);
    await rm(root, { recursive: true, force: true });
  });
});

describe("naming the files a report is about", () => {
  const entry = (path: string) => ({ path, state: "untouched" }) as GeneratedEntry;
  const entries = [entry("modules/a/src/widgets/note/list.tsx"), entry("modules/a/src/widgets/note/form.tsx"), entry("modules/a/src/widgets/other/list.tsx")];

  it("keeps a file by its path and a directory by everything under it", () => {
    const one = entriesNamedBy(entries, "/root", "/root", ["modules/a/src/widgets/note/list.tsx"]);
    expect(one.kept.map((e) => e.path)).toEqual(["modules/a/src/widgets/note/list.tsx"]);
    const dir = entriesNamedBy(entries, "/root", "/root", ["modules/a/src/widgets/note"]);
    expect(dir.kept.map((e) => e.path)).toEqual(["modules/a/src/widgets/note/list.tsx", "modules/a/src/widgets/note/form.tsx"]);
  });

  it("reads a path from the directory it was typed in, and does not match a longer sibling name", () => {
    const typed = entriesNamedBy(entries, "/root", "/root/modules/a", ["src/widgets/note"]);
    expect(typed.kept).toHaveLength(2);
    expect(entriesNamedBy(entries, "/root", "/root", ["modules/a/src/widgets/not"]).kept).toEqual([]);
  });

  it("reports a path that names no generated file", () => {
    expect(entriesNamedBy(entries, "/root", "/root", ["modules/b"]).unmatched).toEqual(["modules/b"]);
  });
});
