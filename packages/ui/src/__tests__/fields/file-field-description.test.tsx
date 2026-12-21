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

function setup(kind: Kind, updateDescription: FileFieldApi["updateDescription"], opts: { selectedLanguage?: "ko" | "en" | "ja"; descriptionI18n?: Record<string, string>; deleteOnSave?: boolean } = {}) {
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
  render(kind === "file" ? <FileField {...common} /> : <ImageField {...common} maxCount={1} />);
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
    fireEvent.click(screen.getByRole("button", { name: "file.description.save" }));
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

    await typeAndSave(dialog, "안내 영상");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(updateDescription).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith([{ ...record, descriptionI18n: { ko: "안내 영상" } }]);
    expect(input(await openDialog()).value).toBe("안내 영상");
  });
});
