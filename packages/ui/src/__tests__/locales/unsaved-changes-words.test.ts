import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const localesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "locales");

/** The `common` section of one shipped catalog. */
function common(locale: string): Record<string, string> {
  return (JSON.parse(readFileSync(join(localesDir, `${locale}.json`), "utf8")) as { common: Record<string, string> }).common;
}

/**
 * The unsaved-changes dialog is shown over a form, a dialog and a page, so its words name the
 * changes and the act of throwing them away, never the page the reader is on.
 */
describe("the unsaved-changes dialog's Korean words", () => {
  const ko = common("ko");

  it("names the leave without saving on one button and the stay on the other", () => {
    expect(ko.discard).toBe("저장하지 않고 나가기");
    expect(ko.keepEditing).toBe("계속 편집");
  });

  it("states what is lost and asks no question, and says nothing of a page", () => {
    expect(ko.unsavedTitle).toBe("저장하지 않은 변경사항");
    expect(ko.unsavedDescription).toBe("저장하지 않은 변경사항이 사라집니다.");
    expect(ko.unsavedDescription).not.toContain("페이지");
  });

  it("words the English and Japanese buttons with the same meaning", () => {
    expect(common("en").discard).toBe("Leave without saving");
    expect(common("en").keepEditing).toBe("Keep editing");
    expect(common("ja").discard).toBe("保存せずに移動");
    expect(common("ja").keepEditing).toBe("編集を続ける");
  });

  it("is present in every shipped language, so none falls back to a key", () => {
    for (const locale of ["en", "ko", "ja"]) {
      const words = common(locale);
      expect(words.discard, locale).toBeTruthy();
      expect(words.keepEditing, locale).toBeTruthy();
      expect(words.unsavedTitle, locale).toBeTruthy();
      expect(words.unsavedDescription, locale).toBeTruthy();
    }
  });
});
