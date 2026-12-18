// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useFileAttachment } from "../../fields/file-attachment/use-file-attachment";
import type { FileFieldApi } from "../../fields/file-attachment/types";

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

  it("shows the translated text for a transport's error that no response stated", async () => {
    expect(await failedRow(new Error("The file did not reach the storage"))).toBe("file.uploadFailed");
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
    expect(result.current.items[0].error).toBe("file.uploadFailed");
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
