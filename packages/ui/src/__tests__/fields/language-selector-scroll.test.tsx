// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(import("@simplix-react/i18n/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en" as const,
    exists: () => true,
  }),
}));

import { LanguageSelector } from "../../fields/shared/language-selector";
import { scrollWithin } from "../../utils/scroll-within";

/**
 * The language column of a multi-line multilingual field keeps its current row in view by scrolling
 * itself alone. `scrollIntoView` would scroll every scrolling ancestor, so a form that mounted such a
 * field opened scrolled down to it.
 */

const languages = [
  { code: "ko", name: "Korean" },
  { code: "en", name: "English" },
  { code: "ja", name: "Japanese" },
  { code: "zh", name: "Chinese" },
] as never;

const ROW = 24;
const VIEW = 48;

/** A box at `top`, `height` tall. */
const rect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 100, width: 100, height, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

/** Lays the column out as a browser would: a view two rows tall over rows 24px tall, scrolled by `scrollTop`. */
function layOut(container: HTMLElement) {
  const list = container.querySelector<HTMLElement>('[data-slot="field-language-list"]')!;
  list.getBoundingClientRect = () => rect(100, VIEW);
  list.querySelectorAll<HTMLElement>('[role="radio"]').forEach((row, index) => {
    row.getBoundingClientRect = () => rect(100 + index * ROW - list.scrollTop, ROW);
  });
  return list;
}

const column = (value: string) => (
  <LanguageSelector languages={languages} value={value as never} onChange={() => {}} placement="inset" control="textarea" />
);

let scrollIntoView: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the language column of a multi-line multilingual field", () => {
  it("asks no ancestor to scroll when it mounts", () => {
    render(column("ko"));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("asks no ancestor to scroll when the language changes, and scrolls itself to the chosen row", () => {
    const { container, rerender } = render(column("ko"));
    const list = layOut(container);
    expect(list.scrollTop).toBe(0);

    // The fourth row ends 48px below the two rows in view.
    rerender(column("zh"));
    expect(list.scrollTop).toBe(2 * ROW);

    // Back to the first row, which now starts 48px above the view.
    rerender(column("ko"));
    expect(list.scrollTop).toBe(0);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("leaves itself where it stands while the chosen row is in view", () => {
    const { container, rerender } = render(column("ko"));
    const list = layOut(container);
    rerender(column("en"));
    expect(list.scrollTop).toBe(0);
  });
});

describe("scrollWithin", () => {
  function boxWith(childTop: number, childHeight: number, scrollTop: number) {
    const box = document.createElement("div");
    const child = document.createElement("div");
    box.append(child);
    box.scrollTop = scrollTop;
    box.getBoundingClientRect = () => rect(100, VIEW);
    child.getBoundingClientRect = () => rect(childTop, childHeight);
    return { box, child };
  }

  it("scrolls down by what a child below the view lacks", () => {
    const { box, child } = boxWith(160, ROW, 10);
    scrollWithin(box, child);
    expect(box.scrollTop).toBe(10 + 36);
  });

  it("scrolls up by what a child above the view lacks", () => {
    const { box, child } = boxWith(70, ROW, 40);
    scrollWithin(box, child);
    expect(box.scrollTop).toBe(10);
  });

  it("does not scroll for a child in view", () => {
    const { box, child } = boxWith(110, ROW, 40);
    scrollWithin(box, child);
    expect(box.scrollTop).toBe(40);
  });
});
