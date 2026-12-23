// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";
import { SectionShell } from "../../crud/shared/section-shell";
import { TreeMoveDialog } from "../../crud/tree/tree-move-dialog";
import { TreeMultiSelectField } from "../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../fields/form/tree-select-field";

afterEach(cleanup);

/** The words each locale of the package ships for opening and closing a branch or a section. */
const WORDS = {
  en: { expand: "Expand", collapse: "Collapse" },
  ko: { expand: "펼치기", collapse: "접기" },
  ja: { expand: "展開", collapse: "折りたたむ" },
} as const;

type Locale = keyof typeof WORDS;
const LOCALES = Object.keys(WORDS) as Locale[];

const adapters = {} as Record<Locale, I18nextAdapter>;
beforeAll(async () => {
  for (const locale of LOCALES) {
    adapters[locale] = new I18nextAdapter({
      defaultLocale: locale,
      fallbackLocale: "en",
      locales: [
        { code: "en", name: "English", englishName: "English" },
        { code: "ko", name: "한국어", englishName: "Korean" },
        { code: "ja", name: "日本語", englishName: "Japanese" },
      ],
      resources: { en: { "simplix/ui": en }, ko: { "simplix/ui": ko }, ja: { "simplix/ui": ja } },
    });
    await adapters[locale].initialize();
  }
});

function renderIn(locale: Locale, node: ReactNode) {
  return render(<I18nProvider adapter={adapters[locale]}>{node}</I18nProvider>);
}

interface Node {
  id: string;
  name: string;
  children: Node[];
}

// Two roots, so neither field opens a branch by itself.
const TREE: Node[] = [
  { id: "a", name: "Sales", children: [{ id: "a1", name: "Kim", children: [] }] },
  { id: "b", name: "Support", children: [] },
];

/** The names of the branch toggles on screen: a leaf's slot is no control and has no name. */
function toggleNames(): string[] {
  const words: string[] = Object.values(WORDS).flatMap((w) => [w.expand, w.collapse]);
  return screen
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label") ?? "")
    .filter((name) => words.includes(name));
}

describe.each(LOCALES)("the expand and collapse buttons in %s", (locale) => {
  const { expand, collapse } = WORDS[locale];

  it("are named in the reader's language in a tree select field", () => {
    renderIn(locale, <TreeSelectField<Node> label="Team" value={null} onChange={vi.fn()} treeData={TREE} />);
    fireEvent.click(screen.getByRole("combobox"));
    expect(toggleNames()).toEqual([expand]);
    fireEvent.click(screen.getByRole("button", { name: expand }));
    expect(toggleNames()).toEqual([collapse]);
    expect(screen.getByText("Kim")).toBeTruthy();
  });

  it("are named in the reader's language in a tree multi select field", () => {
    renderIn(locale, <TreeMultiSelectField<Node> label="Teams" value={[]} onChange={vi.fn()} treeData={TREE} />);
    fireEvent.click(screen.getByRole("combobox"));
    expect(toggleNames()).toEqual([expand]);
    fireEvent.click(screen.getByRole("button", { name: expand }));
    expect(toggleNames()).toEqual([collapse]);
    expect(screen.getByText("Kim")).toBeTruthy();
  });

  it("are named in the reader's language in the move dialog", () => {
    renderIn(
      locale,
      <TreeMoveDialog
        open
        onOpenChange={vi.fn()}
        treeData={TREE}
        currentItemId="b"
        currentParentId={null}
        config={{ idField: "id", getDisplayName: (node: Node) => node.name, onMove: vi.fn() }}
      />,
    );
    expect(toggleNames()).toEqual([expand]);
    fireEvent.click(screen.getByRole("button", { name: expand }));
    expect(toggleNames()).toEqual([collapse]);
    expect(screen.getByText("Kim")).toBeTruthy();
  });

  it("are named in the reader's language on a section that folds", () => {
    renderIn(
      locale,
      <SectionShell title="Address" collapsible>
        Body
      </SectionShell>,
    );
    fireEvent.click(screen.getByRole("button", { name: collapse }));
    expect(screen.getByRole("button", { name: expand })).toBeTruthy();
  });
});
