// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";
import { BulkActionBar, type BulkActionBarProps } from "../../interaction";

afterEach(cleanup);

/** The bar over some selected rows, in a language of the package. */
async function barIn(locale: "en" | "ko" | "ja", props: Partial<BulkActionBarProps>) {
  const adapter = new I18nextAdapter({
    defaultLocale: locale,
    fallbackLocale: "en",
    locales: [
      { code: "en", name: "English", englishName: "English" },
      { code: "ko", name: "한국어", englishName: "Korean" },
      { code: "ja", name: "日本語", englishName: "Japanese" },
    ],
    resources: { en: { "simplix/ui": en }, ko: { "simplix/ui": ko }, ja: { "simplix/ui": ja } },
  });
  await adapter.initialize();
  render(
    <I18nProvider adapter={adapter}>
      <BulkActionBar count={1} onClear={() => undefined} clearLabel="Clear" {...props}>
        <button type="button">Suspend</button>
      </BulkActionBar>
    </I18nProvider>,
  );
  return screen.getByRole("toolbar").textContent;
}

describe("what a bulk action bar says of the selection", () => {
  it("is one sentence of the reader's language, with the number in it", async () => {
    expect(await barIn("en", { count: 1 })).toBe("1 selectedSuspendClear");
    cleanup();
    expect(await barIn("ko", { count: 1200 })).toBe("1,200개 선택됨SuspendClear");
    cleanup();
    expect(await barIn("ja", { count: 3 })).toBe("3件選択中SuspendClear");
  });

  it("is the caller's sentence where one is given, and never the words that stood beside the number", async () => {
    expect(await barIn("en", { count: 2, countLabel: "selected" })).toBe("2 selectedSuspendClear");
    cleanup();
    expect(await barIn("en", { count: 3, selectedLabel: (count) => `${count} visitors selected` })).toBe("3 visitors selectedSuspendClear");
  });
});
