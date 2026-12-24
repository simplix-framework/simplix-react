import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import clarityCss from "../../design/clarity-stylesheet";
import { declarationsOf } from "../helpers/contrast";

/**
 * A figure tile's basis line breaks at spaces in Korean.
 *
 * <p>Korean has no word boundary a line breaker can see, so a sentence in a narrow tile is broken
 * after any syllable and a word is split across two lines. `word-break: keep-all` moves the break
 * to the spaces. Only the compiled design carries it, so the check reads the compiled rules and not
 * the source table.
 */

/** The values `word-break` takes in the rules that name the slot. */
function wordBreaksOf(slot: string): string[] {
  return declarationsOf(clarityCss, `[data-slot="${slot}"]`)
    .map((rule) => rule.get("word-break"))
    .filter((value): value is string => value !== undefined);
}

describe("tile basis wrapping", () => {
  it("keeps a Korean basis line from breaking inside a word", () => {
    expect(wordBreaksOf("stat-card-description")).toContain("keep-all");
  });

  it("does not give the same rule to a slot that has none", () => {
    expect(wordBreaksOf("stat-card-unit")).not.toContain("keep-all");
  });

  it("breaks a Japanese or Chinese line by that language's own rules", () => {
    // The rule is nested in the slot's own when the stylesheet is compiled, and lowered to a selector of its own.
    const spoken = [...clarityCss.matchAll(/([^{}]*stat-card-description[^{}]*:lang\((ja|zh)\)[^{}]*)\{([^}]*)\}/g)].map((rule) => rule[3]?.replace(/\s/g, ""));
    expect(spoken.some((rule) => rule?.includes("word-break:normal") && rule.includes("line-break:strict"))).toBe(true);
    expect(spoken.some((rule) => rule?.includes("word-break:auto-phrase"))).toBe(true);
  });
});

describe("the language rule of `break-keep`", () => {
  const theme = readFileSync(fileURLToPath(new URL("../../theme/base.css", import.meta.url)), "utf8");

  it("is stated once, in the theme every consumer compiles", () => {
    const utility = /@utility break-keep \{([\s\S]*?)\n\}/.exec(theme)?.[1] ?? "";
    expect(utility).toContain("&:lang(ja)");
    expect(utility).toContain("&:lang(zh)");
    expect(utility).toContain("word-break: auto-phrase");
  });

  it("lets a passage that states its language leave the rule it would inherit", () => {
    expect(theme).toMatch(/:where\(\[lang\]:lang\(ja\), \[lang\]:lang\(zh\)\) \{\s*word-break: normal;/);
  });
});
