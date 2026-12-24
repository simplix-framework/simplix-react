import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Forced colors mode drops every background and shadow. What a part states by one of them has to be
 * drawn again there with system colours, or a chosen tab, a control that cannot be pressed, a switch
 * and a gauge look like nothing at all. The rules stand in `theme/base.css`; this file holds what
 * they cover and that no rule there relies on a colour the mode replaces.
 */

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const theme = readFileSync(join(SRC, "theme/base.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The rules of every top-level `@media (forced-colors: active)` block, as selector text and body. */
function forcedRules(): { selector: string; body: string }[] {
  const rules: { selector: string; body: string }[] = [];
  let at = theme.indexOf("@media (forced-colors: active)");
  while (at >= 0) {
    let depth = 0;
    let end = theme.indexOf("{", at);
    const start = end + 1;
    do {
      if (theme[end] === "{") depth += 1;
      if (theme[end] === "}") depth -= 1;
      end += 1;
    } while (depth > 0);
    for (const [, selector, body] of theme.slice(start, end - 1).matchAll(/([^{}]+)\{([^{}]*)\}/g)) rules.push({ selector: selector!.replace(/\s+/g, " ").trim(), body: body! });
    at = theme.indexOf("@media (forced-colors: active)", end);
  }
  return rules;
}

const rules = forcedRules();
/** The bodies of the rules whose selector holds each of the given texts, joined. */
const bodyOf = (...parts: string[]) => rules.filter((rule) => parts.every((part) => rule.selector.includes(part))).map((rule) => rule.body).join("\n");

describe("a state drawn by a background, under forced colors", () => {
  it("draws what cannot be pressed in GrayText, by either attribute", () => {
    const disabled = bodyOf(":disabled", '[aria-disabled="true"]', '[role="button"]');
    expect(disabled).toMatch(/(?:^|\s)color: GrayText !important/);
    expect(disabled).toMatch(/border-color: GrayText !important/);
  });

  it("marks the chosen tab with a line the others do not have", () => {
    expect(rules.find((rule) => rule.selector === '[role="tab"]')?.body).toMatch(/border-block-end: 3px solid Canvas !important/);
    expect(bodyOf('[role="tab"]:is([aria-selected="true"]')).toMatch(/border-block-end-color: Highlight !important/);
  });

  it("boxes a pressed button, a checked choice and the current link, never one that says it is not current", () => {
    const chosen = rules.find((rule) => rule.body.includes("border: 2px solid Highlight"));
    expect(chosen?.selector).toContain('[aria-pressed="true"]');
    expect(chosen?.selector).toContain('[aria-checked="true"]');
    expect(chosen?.selector).toContain('[aria-current]:not([aria-current="false"])');
    // A switch fills its track instead, and a round radio marks its middle.
    expect(chosen?.selector).toContain(':not([role="switch"], [data-slot="radio-group-item"])');
  });

  it("draws the thumb of a switch on both of its tracks", () => {
    expect(rules.find((rule) => rule.selector === '[data-slot="switch-thumb"]')?.body).toContain("background-color: ButtonText");
    expect(bodyOf('[role="switch"][aria-checked="true"] [data-slot="switch-thumb"]')).toContain("background-color: HighlightText");
  });

  it("fills a gauge and keeps the colour of a swatch, and outlines no dot, which may be kept transparent", () => {
    expect(bodyOf('[data-slot$="-fill"]')).toContain("background-color: Highlight");
    expect(bodyOf('[data-slot$="-dot"]', '[data-slot$="-swatch"]')).toContain("forced-color-adjust: none");
    expect(rules.filter((rule) => rule.selector.includes('-dot"]')).map((rule) => rule.body).join()).not.toContain("outline");
  });

  it("names system colours alone, since the mode replaces every other", () => {
    const colours = rules.flatMap((rule) => [...rule.body.matchAll(/(?:color|border|border-block-end|outline|background-color):\s*([^;]+);/g)].map((match) => match[1]!));
    expect(colours.length).toBeGreaterThan(10);
    for (const colour of colours) expect(colour).toMatch(/\b(?:Highlight|HighlightText|GrayText|Canvas|CanvasText|ButtonText|ButtonBorder)\b/);
  });
});
