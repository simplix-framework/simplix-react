// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";
import { SEARCHED_LIST_PAUSE_MS } from "../../base/inputs/searched-list-status";
import { ComboboxField, type ComboboxFieldProps } from "../../fields/form/combobox-field";

/** What a screen reader is told of an open list: whose it is, and what a typed search left in it. */
const WORDS = {
  en: { label: "Nationality", search: "Search Nationality", two: "2 in the list", one: "1 in the list", none: "No results found." },
  ko: { label: "국적", search: "국적 검색", two: "목록에 2개", one: "목록에 1개", none: "결과를 찾을 수 없습니다." },
  ja: { label: "国籍", search: "国籍を検索", two: "一覧に2件", one: "一覧に1件", none: "結果が見つかりません。" },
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

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const COUNTRIES = [
  { label: "Austria", value: "AT" },
  { label: "Australia", value: "AU" },
  { label: "Korea", value: "KR" },
];

const inLocale = (locale: Locale, node: ReactNode) => <I18nProvider adapter={adapters[locale]}>{node}</I18nProvider>;

function field(props: Partial<ComboboxFieldProps<string>> = {}, locale: Locale = "en") {
  return inLocale(
    locale,
    <ComboboxField<string> label={WORDS[locale].label} value={null} onChange={vi.fn()} options={COUNTRIES} {...props} />,
  );
}

const openList = () => fireEvent.click(screen.getByRole("combobox"));
const searchBox = () => within(screen.getByRole("dialog")).getByRole("combobox");
const type = (text: string) => fireEvent.change(searchBox(), { target: { value: text } });
const pause = (ms = SEARCHED_LIST_PAUSE_MS) => act(() => void vi.advanceTimersByTime(ms));
const spoken = () => within(screen.getByRole("dialog")).getByRole("status").textContent;
const active = () => document.getElementById(searchBox().getAttribute("aria-activedescendant") ?? "")?.textContent;

describe("the names of an open list", () => {
  it.each(LOCALES)("carry the field's own name, in %s", (locale) => {
    render(field({}, locale));
    openList();
    expect(screen.getByRole("dialog", { name: WORDS[locale].label })).toBeTruthy();
    expect(screen.getByRole("listbox", { name: WORDS[locale].label })).toBeTruthy();
    const search = searchBox();
    expect(search.getAttribute("aria-label")).toBe(WORDS[locale].search);
    expect(search.getAttribute("aria-expanded")).toBe("true");
    expect(search.getAttribute("aria-controls")).toBe(screen.getByRole("listbox").id);
    expect(active()).toBe("Austria");
  });

  it("are the framework's own words where the field has no name", () => {
    render(field({ label: undefined }));
    openList();
    expect(screen.getByRole("dialog", { name: "Options" })).toBeTruthy();
    expect(screen.getByRole("listbox", { name: "Options" })).toBeTruthy();
    expect(searchBox().getAttribute("aria-label")).toBe("Search...");
  });
});

describe("what a typed search left", () => {
  it.each(LOCALES)("is told once the reader stops typing, in %s", (locale) => {
    render(field({}, locale));
    openList();
    pause();
    expect(spoken()).toBe("");

    type("a");
    pause(SEARCHED_LIST_PAUSE_MS - 100);
    type("aust");
    pause(SEARCHED_LIST_PAUSE_MS - 100);
    expect(spoken()).toBe("");
    pause(100);
    expect(spoken()).toBe(WORDS[locale].two);

    type("austri");
    expect(spoken()).toBe("");
    pause();
    expect(spoken()).toBe(WORDS[locale].one);

    type("zz");
    pause();
    expect(spoken()).toBe(WORDS[locale].none);
  });

  it("is told in the caller's own sentence, and drawn once", () => {
    render(field({ emptyMessage: "No country matches." }));
    openList();
    type("zz");
    pause();
    expect(spoken()).toBe("No country matches.");
    const drawn = screen.getAllByText("No country matches.").filter((node) => !node.classList.contains("sr-only"));
    expect(drawn).toHaveLength(1);
    expect(drawn[0].closest("[role='status']")).toBeNull();
  });

  it("is not told while the server has not answered", () => {
    const found = [COUNTRIES[1]];
    const props = { serverSearch: true, onSearch: vi.fn() };
    const { rerender } = render(field(props));
    openList();
    type("austra");
    // The caller has not asked yet: the rows on screen are those of the search before.
    pause(SEARCHED_LIST_PAUSE_MS * 2);
    expect(spoken()).toBe("");

    rerender(field({ ...props, options: [], loading: true }));
    pause(SEARCHED_LIST_PAUSE_MS * 2);
    expect(spoken()).toBe("");

    rerender(field({ ...props, options: found, loading: false }));
    pause();
    expect(spoken()).toBe(WORDS.en.one);
  });

  it("is told of an answer that repeats the rows, once the caller has said that it read", () => {
    const props = { serverSearch: true, onSearch: vi.fn() };
    const { rerender } = render(field(props));
    openList();
    type("a");
    rerender(field({ ...props, loading: true }));
    rerender(field({ ...props, loading: false }));
    pause();
    expect(spoken()).toBe("3 in the list");
  });

  it("is not told of a list that could not be read", () => {
    render(field({ options: [], unread: "failed", onRetry: vi.fn() }));
    openList();
    type("a");
    pause();
    expect(spoken()).toBe("");
  });
});

describe("the active row", () => {
  const rows = () => screen.getAllByRole("option");
  const move = (row: number, x: number, y: number) => fireEvent.mouseMove(rows()[row], { clientX: x, clientY: y });

  it("follows a pointer that moved, and stays with the keyboard when the list moves under it", () => {
    render(field());
    openList();
    // The first event only says where the pointer rests: the list may have opened under it.
    move(1, 40, 60);
    expect(active()).toBe("Austria");
    move(2, 40, 90);
    expect(active()).toBe("Korea");

    fireEvent.keyDown(searchBox(), { key: "ArrowUp" });
    expect(active()).toBe("Australia");
    // The list scrolled: another row stands under the same point of the screen.
    fireEvent.mouseEnter(rows()[0], { clientX: 40, clientY: 90 });
    move(0, 40, 90);
    expect(active()).toBe("Australia");

    move(0, 40, 88);
    expect(active()).toBe("Austria");
  });
});
