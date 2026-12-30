// @vitest-environment jsdom
import type { ComponentType, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Value } from "platejs";
import type { PlateEditor } from "platejs/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

/**
 * How the keyboard goes through a rich text editor: in by Tab, out by Tab, and out of a list, a table and a code block,
 * which use Tab themselves, by Escape and Tab. The keys are real events. What a browser does with a Tab nobody took is
 * stood in for (`pressTab`), and the caret is set through the editor, since jsdom lays no text out.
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

import { Dialog, DialogContent, DialogTitle } from "../../base/overlay/dialog";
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
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "isContentEditable");
  Reflect.deleteProperty(window.navigator, "platform");
});

type Preset = ComponentType<{ value?: Value; "aria-describedby"?: string; readOnly?: boolean; disabled?: boolean }>;
const PRESETS: readonly (readonly [string, Preset])[] = [["basic", PlateEditorBasic], ["standard", PlateEditorStandard], ["advanced", PlateEditorAdvanced]];

const p = (text: string) => ({ type: "p", children: [{ text }] });
const li = (text: string) => ({ type: "li", children: [{ type: "lic", children: [{ text }] }] });
const td = (text: string) => ({ type: "td", children: [p(text)] });
const LIST: Value = [{ type: "ul", children: [li("One"), li("Two")] }];
const TABLE: Value = [{ type: "table", children: [{ type: "tr", children: [td("A"), td("B")] }, { type: "tr", children: [td("C"), td("D")] }] }];
const CODE: Value = [{ type: "code_block", children: [{ type: "code_line", children: [{ text: "let a" }] }] }];

const drawn = (node: ReactNode, language = "en") => <I18nProvider adapter={adapters.get(language)!}>{node}</I18nProvider>;
/** A form with a field ahead of the editor and one after it. */
const draw = (Editor: Preset, value?: Value, language?: string) =>
  render(
    drawn(
      <form>
        <input aria-label="Title" />
        <Editor value={value} />
        <input aria-label="Remark" />
      </form>,
      language,
    ),
  );

const text = () => document.querySelector<HTMLElement>('[data-slate-editor="true"]')!;
/** Puts the caret at the start of the block at a path, as a click there would. */
const caretAt = async (...path: number[]) => {
  await act(async () => {
    text().tabIndex = 0;
    text().focus();
    editor.tf.select(editor.api.start(path)!);
  });
};
const shows = (element: HTMLElement) => {
  for (let one: HTMLElement | null = element; one; one = one.parentElement) if (one.hidden || one.style.display === "none") return false;
  return true;
};
/** Presses a key where the focus is, and answers whether anything took it. */
const press = async (key: string, held: KeyboardEventInit = {}) => {
  let taken = false;
  await act(async () => {
    taken = !fireEvent.keyDown(document.activeElement!, { key, code: key, keyCode: { Tab: 9, Escape: 27 }[key] ?? 0, bubbles: true, cancelable: true, ...held });
  });
  return taken;
};
/** Presses Tab, and moves the focus as a browser does where nothing took the key. */
const pressTab = async (back = false) => {
  if (await press("Tab", { shiftKey: back })) return;
  const stops = [...document.querySelectorAll<HTMLElement>("input, button, a[href], [tabindex]")].filter((one) => one.tabIndex >= 0 && !(one as HTMLButtonElement).disabled && shows(one));
  const at = stops.indexOf(document.activeElement as HTMLElement);
  await act(async () => stops[at + (back ? -1 : 1)]?.focus());
};
const held = () => document.activeElement?.getAttribute("aria-label") ?? (document.activeElement === text() ? "the text" : document.activeElement?.textContent);

describe.each(PRESETS)("the keyboard in the %s editor", (_name, Editor) => {
  it.each([
    ["an empty editor", undefined],
    ["a paragraph", [p("Pledge")]],
    ["a heading", [{ type: "h2", children: [{ text: "Pledge" }] }]],
    ["a quote", [{ type: "blockquote", children: [p("Pledge")] }]],
  ] as [string, Value | undefined][])("goes on to the next and the previous field by Tab: %s", async (_kind, value) => {
    draw(Editor, value);
    await caretAt(0);
    const before = JSON.stringify(editor.children);
    await pressTab();
    expect(held()).toBe("Remark");
    await caretAt(0);
    await pressTab(true);
    expect(document.activeElement?.closest('[role="toolbar"]')).not.toBeNull();
    await pressTab(true);
    expect(held()).toBe("Title");
    expect(JSON.stringify(editor.children)).toBe(before);
  });

  it("indents a paragraph by Ctrl and a bracket, and by Cmd on a Mac", async () => {
    draw(Editor, [p("Pledge")]);
    await caretAt(0);
    expect(await press("]", { ctrlKey: true })).toBe(true);
    expect(editor.children[0]?.indent).toBe(1);
    expect(await press("[", { ctrlKey: true })).toBe(true);
    expect(editor.children[0]?.indent).toBeUndefined();
    Object.defineProperty(window.navigator, "platform", { value: "MacIntel", configurable: true });
    expect(await press("]", { ctrlKey: true })).toBe(false);
    expect(await press("]", { metaKey: true })).toBe(true);
    expect(editor.children[0]?.indent).toBe(1);
  });

  it("moves a line of a list by Tab, and leaves the list by Escape and Tab", async () => {
    draw(Editor, LIST);
    await caretAt(0, 1);
    expect(await press("Tab")).toBe(true);
    // The second line stands in a list under the first one.
    expect(editor.api.string([0, 0, 1])).toBe("Two");
    expect(await press("Tab", { shiftKey: true })).toBe(true);
    expect((editor.children[0] as { children: unknown[] }).children).toHaveLength(2);
    // The keys that indent a paragraph move a line of a list as well.
    await press("]", { ctrlKey: true });
    expect(editor.api.string([0, 0, 1])).toBe("Two");
    await press("[", { ctrlKey: true });
    expect((editor.children[0] as { children: unknown[] }).children).toHaveLength(2);
    const before = JSON.stringify(editor.children);
    expect(await press("Escape")).toBe(true);
    await pressTab();
    expect(held()).toBe("Remark");
    expect(JSON.stringify(editor.children)).toBe(before);
  });

  it("leaves a list backwards too, Shift coming ahead of Tab", async () => {
    draw(Editor, LIST);
    await caretAt(0, 1);
    await press("Escape");
    await press("Shift", { shiftKey: true });
    await pressTab(true);
    expect(document.activeElement?.closest('[role="toolbar"]')).not.toBeNull();
  });

  it.each([
    ["typed", () => press("a")],
    ["typed with an input method", () => press("Process", { isComposing: true })],
    ["pressed with the pointer", async () => void fireEvent.pointerDown(text())],
    ["went to another field and came back", async () => { await act(async () => screen.getByLabelText("Title").focus()); await caretAt(0, 1); }],
  ])("takes the way out back once the reader %s", async (_what, meanwhile) => {
    draw(Editor, LIST);
    await caretAt(0, 1);
    await press("Escape");
    await meanwhile();
    expect(await press("Tab")).toBe(true);
    expect(document.activeElement).toBe(text());
  });

  it("is one stop of Tab in the toolbar, with the arrows between its buttons", async () => {
    draw(Editor);
    act(() => screen.getByLabelText("Title").focus());
    await pressTab();
    const bar = document.activeElement!.closest<HTMLElement>('[role="toolbar"]')!;
    expect(bar.getAttribute("aria-label")).toBe("Formatting");
    const buttons = [...bar.querySelectorAll("button")];
    expect(document.activeElement).toBe(buttons[0]);
    await press("ArrowRight");
    expect(document.activeElement).toBe(buttons[1]);
    await press("End");
    expect(document.activeElement).toBe(buttons.at(-1));
    await press("ArrowRight");
    expect(document.activeElement).toBe(buttons[0]);
    await press("ArrowLeft");
    await press("Home");
    await press("ArrowRight");
    text().tabIndex = 0;
    await pressTab();
    expect(document.activeElement).toBe(text());
    // Back over the toolbar the reader finds the button they were at, and the field ahead of it one press further.
    await pressTab(true);
    expect(document.activeElement).toBe(buttons[1]);
    await pressTab(true);
    expect(held()).toBe("Title");
  });
});

describe("a table", () => {
  it("goes from cell to cell by Tab, and out past the last and the first one", async () => {
    draw(PlateEditorAdvanced, TABLE);
    const cell = () => editor.selection?.anchor.path.slice(1, 3).join("/");
    await caretAt(0, 1, 0);
    expect(await press("Tab")).toBe(true);
    expect(cell()).toBe("1/1");
    expect(await press("Tab")).toBe(false);
    await caretAt(0, 0, 1);
    expect(await press("Tab", { shiftKey: true })).toBe(true);
    expect(cell()).toBe("0/0");
    expect(await press("Tab", { shiftKey: true })).toBe(false);
  });

  it("is left from any cell by Escape and Tab, over the one stop of its own toolbar", async () => {
    draw(PlateEditorAdvanced, TABLE);
    await caretAt(0, 0, 0);
    await press("Escape");
    await pressTab();
    expect(document.activeElement?.closest('[role="toolbar"]')?.getAttribute("aria-label")).toBe(en.plateEditor.table.table);
    await pressTab();
    expect(held()).toBe("Remark");
  });
});

it("indents a line of code by Tab, and leaves the block by Escape and Tab", async () => {
  draw(PlateEditorStandard, CODE);
  await caretAt(0, 0);
  expect(await press("Tab")).toBe(true);
  expect(editor.api.string([0])).toMatch(/^\s+let a$/);
  await press("Escape");
  await pressTab();
  expect(held()).toBe("Remark");
});

describe("Escape in an editor inside a dialog", () => {
  const closed = vi.fn();
  const asked = vi.fn();
  const open = (value: Value) => {
    closed.mockClear();
    asked.mockClear();
    render(
      drawn(
        <Dialog open onOpenChange={closed}>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>New document</DialogTitle>
            {/* A form around the editor, which asks before it closes, as a record's pane does. */}
            <div onKeyDown={(event) => event.key === "Escape" && !event.defaultPrevented && asked()}>
              <PlateEditorAdvanced value={value} />
            </div>
          </DialogContent>
        </Dialog>,
      ),
    );
  };

  it("stays with the editor once, and goes on to the form and the dialog the second time", async () => {
    open(LIST);
    await caretAt(0, 0);
    await press("Escape");
    await press("Escape", { repeat: true });
    expect(closed).not.toHaveBeenCalled();
    expect(asked).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(text());
    await press("Escape");
    expect(closed).toHaveBeenCalledWith(false);
  });

  it("closes the box of a link first", async () => {
    open([{ type: "p", children: [{ text: "See " }, { type: "a", url: "https://example.invalid", children: [{ text: "the page" }] }, { text: "." }] }]);
    await caretAt(0, 1);
    const box = () => [...document.querySelectorAll<HTMLElement>('[data-slot="plate-link-toolbar"]')].filter(shows);
    expect(box()).toHaveLength(1);
    // From a verb of the box as well, which goes away with it.
    act(() => box()[0]!.querySelector("button")!.focus());
    await press("Escape");
    expect(box()).toHaveLength(0);
    expect(document.activeElement).toBe(text());
    await press("Escape");
    expect(closed).not.toHaveBeenCalled();
    await press("Escape");
    expect(closed).toHaveBeenCalledWith(false);
  });

  it("closes a menu of the toolbar alone, and from the toolbar returns to the text", async () => {
    open([p("Pledge")]);
    await caretAt(0);
    const color = screen.getByRole("button", { name: "Font Color" });
    act(() => color.focus());
    await act(async () => fireEvent.click(color));
    expect(color.getAttribute("aria-expanded")).toBe("true");
    await press("Escape");
    expect(color.getAttribute("aria-expanded")).toBe("false");
    expect(closed).not.toHaveBeenCalled();
    act(() => color.focus());
    await press("Escape");
    expect(document.activeElement).toBe(text());
    expect(closed).not.toHaveBeenCalled();
  });

  it("keeps one that ends a composition, as of the last syllable of a Korean word, and counts the next one", async () => {
    open(LIST);
    await caretAt(0, 0);
    await press("Escape", { isComposing: true });
    await press("Escape");
    expect(closed).not.toHaveBeenCalled();
    await press("Escape");
    expect(closed).toHaveBeenCalledWith(false);
  });
});

describe("the line that says how to leave", () => {
  const described = () => (text().getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent);

  it.each([
    ["en", "Press Escape, then Tab to leave the editor."],
    ["ko", "Esc 키를 누른 뒤 Tab 키를 누르면 편집기에서 나갑니다."],
    ["ja", "Escキーを押してからTabキーを押すと、エディターから移動します。"],
  ])("describes the text in the reader's language: %s", (language, line) => {
    draw(PlateEditorBasic, undefined, language);
    expect(described()).toEqual([line]);
  });

  it("is read after what the field says of itself", () => {
    render(drawn(<><p id="why">Write the pledge.</p><PlateEditorBasic aria-describedby="why" /></>));
    expect(described()).toEqual(["Write the pledge.", "Press Escape, then Tab to leave the editor."]);
  });

  it.each([["readOnly", { readOnly: true }], ["disabled", { disabled: true }]])("is not there where nothing can be written: %s", async (_name, how) => {
    render(drawn(<PlateEditorBasic value={LIST} {...how} />));
    expect(document.querySelector('[data-slot="plate-editor-keys"]')).toBeNull();
    expect(text().getAttribute("aria-describedby")).toBeNull();
    text().tabIndex = 0;
    act(() => text().focus());
    expect(await press("Escape")).toBe(false);
    expect(await press("Tab")).toBe(false);
  });
});
