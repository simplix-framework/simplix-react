// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const addToast = vi.hoisted(() => vi.fn());
vi.mock("@simplix-react/headless", async (original) => ({ ...(await original<object>()), addToast }));

import { FileField } from "../../fields/form/file-field";
import type { AttachmentRecord, FileFieldApi } from "../../fields/file-attachment/types";

const record: AttachmentRecord = {
  attachmentId: "att-1",
  originalName: "agreement.pdf",
  mimeType: "application/pdf",
  fileSize: 5,
  url: "https://files.example.com/agreement.pdf",
};

let clicked: { href: string; target: string }[];

beforeEach(() => {
  clicked = [];
  addToast.mockClear();
  Object.assign(URL, { revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push({ href: this.getAttribute("href") ?? "", target: this.target });
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function download(fetchBlobUrl?: FileFieldApi["fetchBlobUrl"]) {
  const api = { upload: vi.fn(), list: vi.fn(), delete: vi.fn(), updateDescription: vi.fn(), ...(fetchBlobUrl ? { fetchBlobUrl } : {}) } as FileFieldApi;
  render(<FileField label="Agreement" value={[record]} initialAttachments={[record]} onChange={vi.fn()} api={api} />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "file.action.download" }));
  });
}

describe("the download of a file kept in a form", () => {
  it("saves the bytes the server answered and says nothing", async () => {
    await download(async () => "blob:att-1");
    expect(clicked).toEqual([{ href: "blob:att-1", target: "" }]);
    expect(addToast).not.toHaveBeenCalled();
  });

  it("tells the reader when the file could not be read, and opens no other address", async () => {
    await download(async () => {
      throw new Error("404");
    });
    expect(clicked).toEqual([]);
    expect(addToast).toHaveBeenCalledWith({ type: "error", message: "file.downloadFailed" });
  });

  it("saves a file of a public address under its own name", async () => {
    Object.assign(URL, { createObjectURL: () => "blob:read" });
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, headers: new Headers(), body: null, blob: async () => new Blob(["x"]) })));
    await download();
    await vi.waitFor(() => expect(clicked).toEqual([{ href: "blob:read", target: "" }]));
  });

  it("keeps the form on the page where the storage lets nobody read the public address", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    await download();
    await vi.waitFor(() => expect(clicked).toHaveLength(1));
    expect(clicked).toEqual([{ href: "https://files.example.com/agreement.pdf", target: "_blank" }]);
  });
});
