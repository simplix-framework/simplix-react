// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCALES } from "@simplix-react/i18n";

import { FileField } from "../../fields/form/file-field";
import { ImageField } from "../../fields/form/image-field";
import type { AttachmentRecord, FileFieldApi } from "../../fields/file-attachment/types";

afterEach(cleanup);

const LANGUAGES = DEFAULT_LOCALES.filter((locale) => ["ko", "en", "ja"].includes(locale.code));

function stored(mimeType: string, descriptionI18n?: Record<string, string>): AttachmentRecord {
  return { attachmentId: "att-1", originalName: "intro.mp4", mimeType, fileSize: 5, ...(descriptionI18n ? { descriptionI18n } : {}) };
}

type Kind = "file" | "image";

function setup(kind: Kind, updateDescription: FileFieldApi["updateDescription"], opts: { selectedLanguage?: "ko" | "en" | "ja"; descriptionI18n?: Record<string, string>; deleteOnSave?: boolean; maxCount?: number } = {}) {
  const record = stored(kind === "file" ? "video/mp4" : "image/png", opts.descriptionI18n);
  const api = { upload: vi.fn(), list: vi.fn(), delete: vi.fn(), updateDescription } as FileFieldApi;
  const onChange = vi.fn();
  const common = {
    label: "Attachment",
    value: [record],
    initialAttachments: [record],
    onChange,
    api,
    languages: LANGUAGES,
    ...(opts.deleteOnSave ? { config: { deleteOnSave: true } } : {}),
    ...(opts.selectedLanguage ? { selectedLanguage: opts.selectedLanguage } : {}),
  };
  render(kind === "file" ? <FileField {...common} /> : <ImageField {...common} maxCount={opts.maxCount ?? 1} />);
  return { record, onChange };
}

async function openDialog() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "file.action.edit" }));
  });
  return screen.getByRole("dialog");
}

function input(dialog: HTMLElement): HTMLInputElement {
  return dialog.querySelector("input") as HTMLInputElement;
}

async function typeAndSave(dialog: HTMLElement, text: string) {
  await act(async () => {
    fireEvent.change(input(dialog), { target: { value: text } });
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^file\.description\.(save|apply)$/ }));
  });
}

describe.each<Kind>(["file", "image"])("%s field description", (kind) => {
  it("keeps the dialog open with the typed text and the server's sentence when the save is refused", async () => {
    const refused = Object.assign(new Error("설명은 500자까지 입력할 수 있습니다"), { status: 400 });
    setup(kind, async () => {
      throw refused;
    });
    const dialog = await openDialog();

    await typeAndSave(dialog, "too long");

    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(input(dialog).value).toBe("too long");
    expect(screen.getByRole("alert").textContent).toBe("설명은 500자까지 입력할 수 있습니다");
  });

  it("names the failure in its own words when the refusal carries no sentence", async () => {
    setup(kind, async () => {
      throw new Error("Network down");
    });
    const dialog = await openDialog();

    await typeAndSave(dialog, "text");

    expect(screen.getByRole("alert").textContent).toBe("file.description.saveFailed");
  });

  it("closes once the description is saved and opens with it again", async () => {
    const updateDescription = vi.fn<NonNullable<FileFieldApi["updateDescription"]>>(async (_id, dto) => stored(kind === "file" ? "video/mp4" : "image/png", dto.descriptionI18n));
    setup(kind, updateDescription, { selectedLanguage: "ko" });
    const dialog = await openDialog();

    await typeAndSave(dialog, "안내 영상");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(updateDescription).toHaveBeenCalledWith("att-1", { descriptionI18n: { ko: "안내 영상" } });
    expect(input(await openDialog()).value).toBe("안내 영상");
  });

  it("opens on the language the form edits in, not the first one offered", async () => {
    setup(kind, vi.fn(), { selectedLanguage: "ja", descriptionI18n: { ko: "한국어", ja: "日本語" } });

    expect(input(await openDialog()).value).toBe("日本語");
  });

  it("holds a description in the value without a request when the form's save delivers it", async () => {
    const updateDescription = vi.fn<NonNullable<FileFieldApi["updateDescription"]>>();
    const { record, onChange } = setup(kind, updateDescription, { selectedLanguage: "ko", deleteOnSave: true });
    const dialog = await openDialog();
    // The button applies the text and the dialog says when it is stored: 「저장」 read as stored already.
    expect(screen.queryByRole("button", { name: "file.description.save" })).toBeNull();
    expect(dialog.querySelector('[data-slot="dialog-description"]:not(.sr-only)')?.textContent).toBe("file.description.keptForSave");

    await typeAndSave(dialog, "안내 영상");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(updateDescription).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith([{ ...record, descriptionI18n: { ko: "안내 영상" } }]);
    expect(input(await openDialog()).value).toBe("안내 영상");
  });

});

describe("the description on a file's row", () => {
  it("shows the held description in the language the form edits in, the whole text as its title", async () => {
    const long = "안내 영상 ".repeat(12).trim();
    setup("file", vi.fn(), { selectedLanguage: "ko", deleteOnSave: true });
    const dialog = await openDialog();

    await typeAndSave(dialog, long);

    const line = screen.getByText(long);
    expect(line.getAttribute("data-slot")).toBe("file-list-item-description");
    expect(line.getAttribute("title")).toBe(long);
    expect(line.className).toContain("truncate");
  });

  // The reader's language is English in this file and holds no description here: the row's order of
  // languages is held by file-description-reader-language.test.tsx.
  it("shows a stored description of the edit language when the reader's language holds none", () => {
    setup("file", vi.fn(), { selectedLanguage: "ja", descriptionI18n: { ko: "한국어", ja: "日本語" } });

    expect(screen.getByText("日本語").getAttribute("data-slot")).toBe("file-list-item-description");
    expect(screen.queryByText("한국어")).toBeNull();
  });

  it("draws nothing for an empty description", () => {
    setup("file", vi.fn(), { selectedLanguage: "ko", descriptionI18n: { ko: "" } });

    expect(document.querySelector('[data-slot="file-list-item-description"]')).toBeNull();
  });

  it("shows it on the active image's row of an image field too", () => {
    setup("image", vi.fn(), { selectedLanguage: "ko", descriptionI18n: { ko: "현관 사진" }, maxCount: 3 });

    expect(screen.getByText("현관 사진").getAttribute("data-slot")).toBe("file-list-item-description");
  });
});

describe("the description dialog while the form's language changes", () => {
  it("keeps the text of every language typed when the form hands it its language back", async () => {
    let language: "en" | "ja" = "en";
    const onChange = vi.fn();
    const record = stored("video/mp4");
    const api = { upload: vi.fn(), list: vi.fn(), delete: vi.fn(), updateDescription: vi.fn() } as FileFieldApi;
    const draw = () => (
      <FileField label="Attachment" value={[record]} initialAttachments={[record]} onChange={onChange} api={api} languages={LANGUAGES} config={{ deleteOnSave: true }}
        selectedLanguage={language} onLanguageChange={(next) => { language = next as "en" | "ja"; view.rerender(draw()); }} />
    );
    const view = render(draw());
    const dialog = await openDialog();
    await act(async () => {
      fireEvent.change(input(dialog), { target: { value: "Guide" } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "field.nextLanguage" }));
    });
    await act(async () => {
      fireEvent.change(input(dialog), { target: { value: "案内書" } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "file.description.apply" }));
    });

    expect(onChange).toHaveBeenLastCalledWith([{ ...record, descriptionI18n: { en: "Guide", ja: "案内書" } }]);
    // The form is back on the language it edited in, so its next text is not typed into another one.
    expect(language).toBe("en");
  });
});
