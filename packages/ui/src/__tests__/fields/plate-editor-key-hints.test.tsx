// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock(import("@simplix-react/i18n/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  useTranslation: () => ({ t: (key: string) => key, locale: "en" as const, exists: () => true }),
}));

import { PlateEditorAdvanced } from "../../fields/plate-editor/plate-editor-advanced";
import { PlateEditorBasic } from "../../fields/plate-editor/plate-editor-basic";
import { PlateEditorStandard } from "../../fields/plate-editor/plate-editor-standard";

// The toolbar watches whether it has stuck to the top; jsdom has no IntersectionObserver.
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

function onPlatform(platform: string) {
  Object.defineProperty(window.navigator, "platform", { value: platform, configurable: true });
}

afterEach(() => {
  cleanup();
  // The own property goes, so the next test reads the environment's value again.
  delete (window.navigator as { platform?: string }).platform;
});

/** The names of the toolbar's buttons, which carry the key hint in brackets. */
function hints(container: HTMLElement): string[] {
  return [...container.querySelectorAll('[role="toolbar"] button[aria-label]')]
    .map((button) => button.getAttribute("aria-label") ?? "")
    .filter((name) => name.includes("("));
}

const presets = [
  ["basic", PlateEditorBasic],
  ["standard", PlateEditorStandard],
  ["advanced", PlateEditorAdvanced],
] as const;

describe.each(presets)("the key hints of the %s editor", (_name, Editor) => {
  it("name Ctrl on Windows", () => {
    onPlatform("Win32");
    const { container } = render(<Editor />);
    const names = hints(container);
    expect(names).toContain("plateEditor.toolbar.bold (Ctrl+B)");
    expect(names).toContain("plateEditor.toolbar.italic (Ctrl+I)");
    expect(names.filter((name) => /Cmd|Option/.test(name))).toEqual([]);
  });

  it("name Cmd on a Mac", () => {
    onPlatform("MacIntel");
    const { container } = render(<Editor />);
    const names = hints(container);
    expect(names).toContain("plateEditor.toolbar.bold (Cmd+B)");
    expect(names).toContain("plateEditor.toolbar.italic (Cmd+I)");
    expect(names.filter((name) => /Ctrl/.test(name))).toEqual([]);
  });
});

describe("a hint that holds Alt", () => {
  it("is Alt on Windows and Option on a Mac", () => {
    onPlatform("Win32");
    const windows = render(<PlateEditorStandard />);
    expect(hints(windows.container)).toContain("plateEditor.toolbar.codeBlock (Ctrl+Alt+8)");
    cleanup();
    onPlatform("MacIntel");
    const mac = render(<PlateEditorStandard />);
    expect(hints(mac.container)).toContain("plateEditor.toolbar.codeBlock (Cmd+Option+8)");
  });
});
