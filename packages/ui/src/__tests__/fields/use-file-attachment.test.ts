// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { takenTypes } from "../../fields/file-attachment/taken-types";
import { useFileAttachment } from "../../fields/file-attachment/use-file-attachment";
import type { FileFieldApi } from "../../fields/file-attachment/types";
import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";

const RECORD = { attachmentId: "att-1", originalName: "intro.mp4", fileSize: 5, mimeType: "video/mp4" };

function file(): File {
  return new File(["12345"], "intro.mp4", { type: "video/mp4" });
}

function api(upload: FileFieldApi["upload"]): FileFieldApi {
  return {
    upload,
    list: async () => [],
    delete: async () => {},
    reorder: async () => {},
    setRepresentative: async () => {},
    updateDescription: async () => RECORD,
  };
}

function render(upload: FileFieldApi["upload"]) {
  const options = { initialAttachments: [], api: api(upload), config: {}, onChange: () => {}, onAuthError: () => {} };
  return renderHook(() => useFileAttachment(options));
}

async function failedRow(error: unknown): Promise<string | undefined> {
  const { result } = render(async () => {
    throw error;
  });
  await act(() => result.current.addFiles([file()]));
  expect(result.current.items).toHaveLength(1);
  expect(result.current.items[0].status).toBe("error");
  return result.current.items[0].error;
}

describe("useFileAttachment upload failure", () => {
  it("shows the sentence a response carried", async () => {
    const refused = Object.assign(new Error("파일 형식을 확인해 주세요"), { status: 400 });

    expect(await failedRow(refused)).toBe("파일 형식을 확인해 주세요");
  });

  it("shows the sentence of an error envelope that carries no status", async () => {
    const envelope = { type: "ERROR", message: "용량 한도를 넘었습니다" };

    expect(await failedRow(envelope)).toBe("용량 한도를 넘었습니다");
  });

  it("says that the connection failed, and how to send the file again, for an error that met no response", async () => {
    expect(await failedRow(new Error("The file did not reach the storage"))).toBe("file.uploadUnreached");
    expect(await failedRow(new TypeError("Failed to fetch"))).toBe("file.uploadUnreached");
  });

  it("names the button that sends the file again as the row does", () => {
    for (const words of [en, ja, ko]) expect(words.file.uploadUnreached).toContain(words.file.action.retry);
  });

  it("shows the translated text for a response that stated its status alone", async () => {
    const refused = Object.assign(new Error("HTTP 403"), { status: 403 });

    expect(await failedRow(refused)).toBe("file.uploadFailed");
  });

  it("shows the translated text for what is not an error object", async () => {
    expect(await failedRow("boom")).toBe("file.uploadFailed");
  });

  it("follows the same rule when the upload is tried again", async () => {
    const upload = vi
      .fn<FileFieldApi["upload"]>()
      .mockRejectedValueOnce(Object.assign(new Error("파일 형식을 확인해 주세요"), { status: 400 }))
      .mockRejectedValueOnce(new Error("The file did not reach the storage"));
    const { result } = render(upload);
    await act(() => result.current.addFiles([file()]));
    expect(result.current.items[0].error).toBe("파일 형식을 확인해 주세요");

    await act(() => result.current.retryUpload(result.current.items[0].localId));

    expect(result.current.items[0].status).toBe("error");
    expect(result.current.items[0].error).toBe("file.uploadUnreached");
  });
});

describe("useFileAttachment removal with deleteOnSave", () => {
  const STORED = { attachmentId: "stored-1", originalName: "old.pdf", fileSize: 3, mimeType: "application/pdf" };
  const UPLOADED = { attachmentId: "new-1", originalName: "intro.mp4", fileSize: 5, mimeType: "video/mp4" };

  function setup(opts: { deleteOnSave?: boolean; upload?: FileFieldApi["upload"] }) {
    const del = vi.fn<FileFieldApi["delete"]>(async () => {});
    const onChange = vi.fn();
    const base = api(opts.upload ?? (async () => UPLOADED));
    const options = {
      initialAttachments: [STORED],
      api: { ...base, delete: del },
      config: opts.deleteOnSave === undefined ? {} : { deleteOnSave: opts.deleteOnSave },
      onChange,
      onAuthError: () => {},
    };
    const hook = renderHook(() => useFileAttachment(options));
    return { ...hook, del, onChange };
  }

  it("deferredRemovalDoesNotCallDelete: drops a stored item from the value only", async () => {
    const { result, del, onChange } = setup({ deleteOnSave: true });

    await act(() => result.current.removeItem(result.current.items[0].localId));

    expect(del).not.toHaveBeenCalled();
    expect(result.current.items).toHaveLength(0);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("sessionUploadRemovalCallsDelete: deletes an upload made in this form session", async () => {
    const { result, del } = setup({ deleteOnSave: true });
    await act(() => result.current.addFiles([file()]));
    const uploaded = result.current.items.find((i) => i.file);
    expect(uploaded?.status).toBe("completed");

    await act(() => result.current.removeItem(uploaded!.localId));

    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith("new-1");
    expect(result.current.items.map((i) => i.attachment?.attachmentId)).toEqual(["stored-1"]);
  });

  it("removalDuringUploadAborts: aborts the request and calls no delete", async () => {
    let signal: AbortSignal | undefined;
    const upload: FileFieldApi["upload"] = (_file, _progress, s) => {
      signal = s;
      return new Promise(() => {});
    };
    const { result, del } = setup({ deleteOnSave: true, upload });
    act(() => {
      void result.current.addFiles([file()]);
    });
    await vi.waitFor(() => expect(result.current.items.some((i) => i.status === "uploading")).toBe(true));
    const uploading = result.current.items.find((i) => i.status === "uploading")!;

    await act(() => result.current.removeItem(uploading.localId));

    expect(signal?.aborted).toBe(true);
    expect(del).not.toHaveBeenCalled();
    expect(result.current.items.map((i) => i.attachment?.attachmentId)).toEqual(["stored-1"]);
  });

  it("defaultStillDeletesImmediately: deletes a stored item when the option is off", async () => {
    const { result, del } = setup({});

    await act(() => result.current.removeItem(result.current.items[0].localId));

    expect(del).toHaveBeenCalledWith("stored-1");
  });
});

describe("useFileAttachment description", () => {
  const STORED = { attachmentId: "stored-1", originalName: "old.pdf", fileSize: 3, mimeType: "application/pdf" };

  function setup(updateDescription: FileFieldApi["updateDescription"], onAuthError = vi.fn()) {
    const options = {
      initialAttachments: [STORED],
      api: { ...api(async () => RECORD), updateDescription },
      config: {},
      onChange: () => {},
      onAuthError,
    };
    return { ...renderHook(() => useFileAttachment(options)), onAuthError };
  }

  it("rejects a refused save and keeps the stored description", async () => {
    const refused = Object.assign(new Error("설명이 너무 깁니다"), { status: 400 });
    const { result } = setup(async () => {
      throw refused;
    });

    await act(async () => {
      await expect(
        result.current.updateDescription(result.current.items[0].localId, { descriptionI18n: { ko: "x" } }),
      ).rejects.toBe(refused);
    });

    expect(result.current.items[0].attachment).toEqual(STORED);
  });

  it("tells onAuthError of a refused session and still rejects", async () => {
    const expired = { response: { status: 401 } };
    const { result, onAuthError } = setup(async () => {
      throw expired;
    });

    await act(async () => {
      await expect(
        result.current.updateDescription(result.current.items[0].localId, { descriptionI18n: { ko: "x" } }),
      ).rejects.toBe(expired);
    });

    expect(onAuthError).toHaveBeenCalledWith(expired);
  });

  it("keeps the answered record once the save succeeds", async () => {
    const saved = { ...STORED, descriptionI18n: { ko: "안내" } };
    const { result } = setup(async () => saved);

    await act(() => result.current.updateDescription(result.current.items[0].localId, { descriptionI18n: { ko: "안내" } }));

    expect(result.current.items[0].attachment).toEqual(saved);
  });
});

describe("useFileAttachment description held until the form is saved (deleteOnSave)", () => {
  const STORED = { attachmentId: "stored-1", originalName: "old.pdf", fileSize: 3, mimeType: "application/pdf", descriptionI18n: { ko: "이전" } };

  function setup() {
    const updateDescription = vi.fn<NonNullable<FileFieldApi["updateDescription"]>>(async () => RECORD);
    const onChange = vi.fn();
    const options = {
      initialAttachments: [STORED],
      api: { ...api(async () => RECORD), updateDescription },
      config: { deleteOnSave: true },
      onChange,
      onAuthError: () => {},
    };
    return { ...renderHook(() => useFileAttachment(options)), updateDescription, onChange };
  }

  it("holds the description on the item and in the value without a request", async () => {
    const { result, updateDescription, onChange } = setup();

    await act(() => result.current.updateDescription(result.current.items[0].localId, { descriptionI18n: { ko: "새 설명" } }));

    expect(updateDescription).not.toHaveBeenCalled();
    expect(result.current.items[0].attachment?.descriptionI18n).toEqual({ ko: "새 설명" });
    expect(onChange).toHaveBeenLastCalledWith([{ ...STORED, descriptionI18n: { ko: "새 설명" } }]);
  });

  it("holds the description of a file uploaded in this form the same way", async () => {
    const { result, updateDescription, onChange } = setup();
    await act(() => result.current.addFiles([file()]));
    const uploaded = result.current.items.find((i) => i.file)!;

    await act(() => result.current.updateDescription(uploaded.localId, { descriptionI18n: { ko: "안내 영상" } }));

    expect(updateDescription).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith([STORED, { ...RECORD, descriptionI18n: { ko: "안내 영상" } }]);
  });
});

describe("useFileAttachment type refusal", () => {
  function picked(config: Record<string, unknown>) {
    const upload = vi.fn<FileFieldApi["upload"]>();
    const options = { initialAttachments: [], api: api(upload), config, onChange: () => {}, onAuthError: () => {} };
    return { upload, hook: renderHook(() => useFileAttachment(options)) };
  }
  const pdf = () => new File(["%PDF"], "guide.pdf", { type: "application/pdf" });

  it("says the field's own sentence for a refused extension and a refused type when it names one", async () => {
    const byExtension = picked({ allowedExtensions: ["mp4"], typeRefusalMessage: "영상 파일만 받습니다" });
    await act(() => byExtension.hook.result.current.addFiles([pdf()]));
    const byType = picked({ allowedMimeTypes: ["video/mp4"], typeRefusalMessage: "영상 파일만 받습니다" });
    await act(() => byType.hook.result.current.addFiles([pdf()]));

    expect(byExtension.hook.result.current.validationErrors).toEqual(["영상 파일만 받습니다"]);
    expect(byType.hook.result.current.validationErrors).toEqual(["영상 파일만 받습니다"]);
    expect(byExtension.upload).not.toHaveBeenCalled();
    expect(byType.upload).not.toHaveBeenCalled();
  });

  it("names the extension or the type where the field names no sentence", async () => {
    const byExtension = picked({ allowedExtensions: ["mp4"] });
    await act(() => byExtension.hook.result.current.addFiles([pdf()]));
    const byType = picked({ allowedMimeTypes: ["image/jpeg", "image/png", "video/*"] });
    await act(() => byType.hook.result.current.addFiles([pdf()]));
    const byFamily = picked({ allowedMimeTypes: ["video/*"] });
    await act(() => byFamily.hook.result.current.addFiles([pdf()]));

    // The reader is told what may be picked instead, where the field can name it.
    expect(byExtension.hook.result.current.validationErrors).toEqual(["file.validation.extensionNotAllowed file.validation.taken"]);
    expect(byType.hook.result.current.validationErrors).toEqual(["file.validation.mimeNotAllowed file.validation.taken"]);
    expect(byFamily.hook.result.current.validationErrors).toEqual(["file.validation.mimeNotAllowed"]);
  });

  it("lists what a field takes by the endings a reader knows", () => {
    expect(takenTypes({ allowedExtensions: ["pdf", "docx"], allowedMimeTypes: ["application/pdf"] })).toBe("PDF · DOCX");
    expect(takenTypes({ allowedMimeTypes: ["image/jpeg", "image/png", "video/*"] })).toBe("JPG · PNG");
    expect(takenTypes({})).toBe("");
  });
});
