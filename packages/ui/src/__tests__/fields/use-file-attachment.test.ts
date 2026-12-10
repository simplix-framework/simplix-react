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
