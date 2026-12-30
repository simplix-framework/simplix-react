// @vitest-environment jsdom
import type { ComponentType, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Value } from "platejs";
import type { PlateEditor } from "platejs/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

/**
 * A link is set on the chosen text, and changed, in the box the editor draws beside it (F-S-917): the box opened, and its
 * field and its button were wired to nothing. The keys and the presses are real events; the text is chosen through the editor.
 */

let editor: PlateEditor;
vi.mock(import("platejs/react"), async (importOriginal) => {
  const real = await importOriginal();
  const usePlateEditor = ((...options: Parameters<typeof real.usePlateEditor>) => {
    const made = real.usePlateEditor(...options);
    if (made) editor = made as unknown as PlateEditor;
    return made;
  }) as typeof real.usePlateEditor;
  return { ...real, usePlateEditor };
});

import { PlateEditorAdvanced } from "../../fields/plate-editor/plate-editor-advanced";
import { PlateEditorBasic } from "../../fields/plate-editor/plate-editor-basic";
import { PlateEditorStandard } from "../../fields/plate-editor/plate-editor-standard";
import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";

const adapters = new Map<string, I18nextAdapter>();
beforeAll(async () => {
  for (const [code, words] of [["en", en], ["ko", ko], ["ja", ja]] as const) {
    const adapter = new I18nextAdapter({ defaultLocale: code, fallbackLocale: code, locales: [{ code, name: code, englishName: code }], resources: { [code]: { "simplix/ui": words } } });
    await adapter.initialize();
    adapters.set(code, adapter);
  }
});
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollIntoView = () => undefined;
  // The box of a link stands at the caret, which has no place on a page nobody laid out.
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  // A browser keeps the caret of a text that takes the focus back. jsdom puts it at the start of the text, and the editor
  // reads it from the page a moment later: the caret then left the link, and with it went the box.
  const focus = HTMLElement.prototype.focus;
  vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, options) {
    const selection = document.getSelection()!;
    const kept = selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    focus.call(this, options);
    if (!kept || !this.contains(kept.startContainer) || this === kept.startContainer) return;
    selection.removeAllRanges();
    selection.addRange(kept);
  });
  // jsdom knows no editable content, by which the editor tells its own events.
  Object.defineProperty(HTMLElement.prototype, "isContentEditable", {
    configurable: true,
    get(this: HTMLElement) {
      return this.closest("[contenteditable]")?.getAttribute("contenteditable") === "true";
    },
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "isContentEditable");
  Reflect.deleteProperty(window.navigator, "platform");
});

type Preset = ComponentType<{ value?: Value; "aria-describedby"?: string; readOnly?: boolean; disabled?: boolean }>;
const PRESETS: readonly (readonly [string, Preset])[] = [["basic", PlateEditorBasic], ["standard", PlateEditorStandard], ["advanced", PlateEditorAdvanced]];

const p = (text: string) => ({ type: "p", children: [{ text }] });
const drawn = (node: ReactNode, language = "en") => <I18nProvider adapter={adapters.get(language)!}>{node}</I18nProvider>;
const sent = vi.fn();
const draw = (Editor: Preset, value: Value) =>
  render(
    drawn(
      <form onSubmit={(event) => { event.preventDefault(); sent(); }}>
        <Editor value={value} />
        <button type="submit">Register</button>
      </form>,
    ),
  );
const LINKED: Value = [{ type: "p", children: [{ text: "See " }, { type: "a", url: "https://example.com/old", children: [{ text: "the page" }] }, { text: "." }] }];

const text = () => document.querySelector<HTMLElement>('[data-slate-editor="true"]')!;
const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Link address" });
const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));
const press = async (name: string) => {
  await act(async () => void fireEvent.click(screen.getByRole("button", { name })));
  await settle();
};
const choose = (from: number, to: number) =>
  act(async () => {
    text().tabIndex = 0;
    text().focus();
    editor.tf.select({ anchor: { path: [0, 0], offset: from }, focus: { path: [0, 0], offset: to } });
  });
const type = (address: string) => act(async () => void fireEvent.change(field(), { target: { value: address } }));
/** Presses Enter in the field, and answers whether it was taken from the form around. */
const enter = async (more: KeyboardEventInit = {}) => {
  let taken = false;
  await act(async () => {
    taken = !fireEvent.keyDown(field(), { key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true, ...more });
  });
  await settle();
  return taken;
};
/** The links of the text as `words -> address`. */
const links = () => [...editor.api.nodes({ at: [], match: { type: "a" } })].map(([node, path]) => `${editor.api.string(path)} -> ${(node as { url?: string }).url}`);

beforeEach(() => sent.mockClear());

describe.each(PRESETS)("a link in the %s editor", (_name, Editor) => {
  it("is set on the chosen text by the button, and by Enter without sending the form", async () => {
    draw(Editor, [p("Read the pledge and the rules")]);
    await choose(9, 15);
    await press("Link");
    expect(document.activeElement).toBe(field());
    await type("https://example.com/pledge");
    await press("Insert Link");
    expect(links()).toEqual(["pledge -> https://example.com/pledge"]);
    expect(screen.queryByRole("textbox", { name: "Link address" })).toBeNull();
    expect(document.activeElement).toBe(text());

    // The box starts empty for the next one.
    await choose(0, 4);
    await press("Link");
    expect(field().value).toBe("");
    await type("https://example.com/read");
    expect(await enter()).toBe(true);
    expect(links()).toEqual(["Read -> https://example.com/read", "pledge -> https://example.com/pledge"]);
    expect(sent).not.toHaveBeenCalled();
  });

  it("is changed from the link it stands on, whose words stay", async () => {
    draw(Editor, LINKED);
    await act(async () => {
      text().tabIndex = 0;
      text().focus();
      editor.tf.select(editor.api.start([0, 1])!);
    });
    await settle();
    await press("Edit");
    expect(field().value).toBe("https://example.com/old");
    await type("https://example.com/new");
    await press("Save");
    expect(links()).toEqual(["the page -> https://example.com/new"]);
  });
});

describe("the address of a link", () => {
  const box = async () => {
    draw(PlateEditorBasic, [p("Read the pledge")]);
    await choose(9, 15);
    await press("Link");
  };

  it.each([
    ["www.example.com", "https://www.example.com"],
    ["  example.com/a?b=1 ", "https://example.com/a?b=1"],
    ["visit@example.com", "mailto:visit@example.com"],
    ["mailto:visit@example.com", "mailto:visit@example.com"],
    ["/visitor/visits", "/visitor/visits"],
  ])("is completed as people write it: %s", async (typed, address) => {
    await box();
    await type(typed);
    await enter();
    expect(links()).toEqual([`pledge -> ${address}`]);
  });

  it.each([["nothing", ""], ["words", "the front desk"], ["a script", "javascript:alert(1)"]])("is told under the field where it is none, and stays to be mended: %s", async (_what, typed) => {
    await box();
    if (typed) await type(typed);
    await press("Insert Link");
    expect(links()).toEqual([]);
    expect(screen.getByRole("alert").textContent).toBe("Check the link address. For example: https://example.com");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(field().value).toBe(typed);
    await type("example.com");
    expect(screen.queryByRole("alert")).toBeNull();
    await enter();
    expect(links()).toEqual(["pledge -> https://example.com"]);
  });

  it("is not set by an Enter that ends a composition", async () => {
    await box();
    await type("example.com");
    expect(await enter({ isComposing: true })).toBe(false);
    expect(links()).toEqual([]);
  });

  it("gives way to the verbs of the link on Escape, unchanged", async () => {
    draw(PlateEditorBasic, LINKED);
    await act(async () => {
      text().tabIndex = 0;
      text().focus();
      editor.tf.select(editor.api.start([0, 1])!);
    });
    await settle();
    await press("Edit");
    await type("https://example.com/new");
    await act(async () => void fireEvent.keyDown(field(), { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }));
    await settle();
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(links()).toEqual(["the page -> https://example.com/old"]);
  });
});

describe("whoever leaves the box of a link for another field", () => {
  const title = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Title" });
  const beside = (value: Value) =>
    render(
      drawn(
        <div role="dialog" tabIndex={-1}>
          <input aria-label="Title" />
          <PlateEditorBasic value={value} />
          <button type="button">Register</button>
        </div>,
      ),
    );
  /** Presses Enter on an element of the page, and answers whether the editor took it. */
  const enterOn = async (target: HTMLElement) => {
    let taken = false;
    await act(async () => {
      taken = !fireEvent.keyDown(target, { key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true });
    });
    await settle();
    return taken;
  };
  /** The events of a press, as a browser sends them: the focus goes with the mouse, after what the page hears of the press. */
  const pressOn = async (target: HTMLElement) => {
    await act(async () => {
      fireEvent.pointerDown(target);
      fireEvent.mouseDown(target);
      target.focus();
      fireEvent.pointerUp(target);
      fireEvent.mouseUp(target);
      fireEvent.click(target);
    });
    await settle();
    await settle();
  };
  const onTheLink = async () => {
    await act(async () => {
      text().tabIndex = 0;
      text().focus();
      editor.tf.select(editor.api.start([0, 1])!);
    });
    await settle();
    await press("Edit");
  };

  it("types there by a press, and finds the text as it was", async () => {
    beside([p("Read the pledge")]);
    await choose(9, 15);
    await press("Link");
    await type("https://example.com/pledge");
    await pressOn(title());
    expect(document.activeElement).toBe(title());
    expect(screen.queryByRole("textbox", { name: "Link address" })).toBeNull();
    expect(links()).toEqual([]);
    expect(editor.api.string([])).toBe("Read the pledge");
  });

  it.each([
    ["is to be set", async () => { beside([p("Read the pledge")]); await choose(9, 15); await press("Link"); }, []],
    ["is changed", async () => { beside(LINKED); await onTheLink(); }, ["the page -> https://example.com/old"]],
  ] as const)("has Enter there to themselves while a link %s", async (_what, open, kept) => {
    await open();
    await type("https://example.com/new");
    await act(async () => title().focus());
    await settle();
    expect(await enterOn(title())).toBe(false);
    expect(links()).toEqual(kept);
    expect(document.activeElement).toBe(title());
  });

  it("changes a link by a press on its own button, in the one box there is", async () => {
    beside(LINKED);
    await onTheLink();
    expect(document.querySelectorAll('input[inputmode="url"]')).toHaveLength(1);
    await type("https://example.com/new");
    const save = screen.getByRole("button", { name: "Save" });
    await pressOn(save);
    expect(links()).toEqual(["the page -> https://example.com/new"]);
  });

  it("has given up the address with Escape, whatever is pressed next", async () => {
    beside(LINKED);
    await onTheLink();
    await type("https://example.com/given-up");
    await act(async () => void fireEvent.keyDown(field(), { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }));
    await settle();
    for (const target of [title(), screen.getByRole("button", { name: "Register" })]) {
      await act(async () => target.focus());
      await settle();
      expect(await enterOn(target)).toBe(false);
      expect(links()).toEqual(["the page -> https://example.com/old"]);
      expect(document.activeElement).toBe(target);
    }
    // The next change starts from the link again, with the focus in the address.
    await press("Edit");
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe("https://example.com/old");
  });

  it("stays in the box from its field to its button, and by a press on its ground", async () => {
    beside([p("Read the pledge")]);
    await choose(9, 15);
    await press("Link");
    await type("https://example.com/pledge");
    await act(async () => screen.getByRole("button", { name: "Insert Link" }).focus());
    // A press on the ground gives the focus to the dialog around the editor.
    await act(async () => {
      fireEvent.pointerDown(field().parentElement!);
      fireEvent.mouseDown(field().parentElement!);
      screen.getByRole("dialog").focus();
    });
    await settle();
    expect(field().value).toBe("https://example.com/pledge");
    await press("Insert Link");
    expect(links()).toEqual(["pledge -> https://example.com/pledge"]);
  });
});
