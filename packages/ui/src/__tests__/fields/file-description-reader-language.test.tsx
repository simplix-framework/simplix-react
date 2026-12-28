// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCALES } from "@simplix-react/i18n";

// The reader's screen is Korean in this file, whatever language a form edits in.
const t = (key: string) => key;
const exists = () => true;
vi.mock("@simplix-react/i18n/react", async (original) => ({
  ...(await original<typeof import("@simplix-react/i18n/react")>()),
  useTranslation: () => ({ t, locale: "ko", exists }),
}));

import { FileField } from "../../fields/form/file-field";
import { ImageField } from "../../fields/form/image-field";
import { shownDescription } from "../../fields/file-attachment/description-language";
import type { AttachmentRecord, FileFieldApi } from "../../fields/file-attachment/types";

afterEach(cleanup);

const LANGUAGES = DEFAULT_LOCALES.filter((locale) => ["ko", "en", "ja"].includes(locale.code));

function setup(kind: "file" | "image", selectedLanguage: "ko" | "en" | "ja", descriptionI18n: Record<string, string>) {
  const record: AttachmentRecord = { attachmentId: "att-1", originalName: "pledge.pdf", mimeType: kind === "file" ? "application/pdf" : "image/png", fileSize: 5, descriptionI18n };
  const api = { upload: vi.fn(), list: vi.fn(), delete: vi.fn(), updateDescription: vi.fn() } as FileFieldApi;
  const common = { label: "Attachment", value: [record], initialAttachments: [record], onChange: vi.fn(), api, languages: LANGUAGES, selectedLanguage };
  render(kind === "file" ? <FileField {...common} /> : <ImageField {...common} maxCount={3} />);
}

function rowDescription() {
  return document.querySelector('[data-slot="file-list-item-description"]')?.textContent ?? null;
}

describe("shownDescription", () => {
  const all = { ko: "서약서", en: "Pledge", ja: "誓約書" };

  it("is the description of the reader's language, whatever language the form edits in", () => {
    expect(shownDescription(all, "ko", "ja")).toBe("서약서");
    expect(shownDescription(all, "en", "ja")).toBe("Pledge");
  });

  it("is the description of the edit language when the reader's language holds none", () => {
    expect(shownDescription({ en: "Pledge", ja: "誓約書" }, "ko", "ja")).toBe("誓約書");
    expect(shownDescription({ ko: "  ", en: "Pledge", ja: "誓約書" }, "ko", "ja")).toBe("誓約書");
  });

  it("is the first language offered that holds one when neither does", () => {
    expect(shownDescription({ ja: "誓約書", en: "Pledge" }, "ko", "ko", LANGUAGES)).toBe("Pledge");
    expect(shownDescription({ ja: "誓約書" }, "ko", "ko")).toBe("誓約書");
  });

  it("is nothing for a file nobody described", () => {
    expect(shownDescription(undefined, "ko", "ko")).toBeUndefined();
    expect(shownDescription({ ko: "", en: " " }, "ko", "ko", LANGUAGES)).toBeUndefined();
  });
});

describe.each(["file", "image"] as const)("the description on a row of a %s field", (kind) => {
  it("is in the reader's language after the form's edit language moved to another", () => {
    setup(kind, "ja", { ko: "서약서", en: "Pledge", ja: "誓約書" });

    expect(rowDescription()).toBe("서약서");
    expect(screen.queryByText("誓約書")).toBeNull();
  });

  it("is in the edit language when the reader's language holds none, so a text just typed is seen", () => {
    setup(kind, "ja", { ja: "誓約書" });

    expect(rowDescription()).toBe("誓約書");
  });

  it("is in the first language offered that holds one when neither does", () => {
    setup(kind, "ko", { ja: "誓約書", en: "Pledge" });

    expect(rowDescription()).toBe("Pledge");
  });
});
