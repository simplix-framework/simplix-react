// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downloadAttachment } from "../../fields/file-attachment/download-attachment";

describe("downloadAttachment", () => {
  let clicked: { href: string; download: string }[];
  let revoke: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    clicked = [];
    revoke = vi.fn();
    Object.assign(URL, { revokeObjectURL: revoke });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ href: this.getAttribute("href") ?? "", download: this.download });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("saves the address fetchDownloadUrl answers, fetches no blob and revokes nothing", async () => {
    const fetchDownloadUrl = vi.fn(async () => "/cdn/videos/att-1.mp4");
    const fetchBlobUrl = vi.fn(async () => "blob:att-1");

    await downloadAttachment({
      attachmentId: "att-1",
      fileName: "intro.mp4",
      url: "/public/att-1",
      fetchDownloadUrl,
      fetchBlobUrl,
    });

    expect(fetchDownloadUrl).toHaveBeenCalledWith("att-1");
    expect(fetchBlobUrl).not.toHaveBeenCalled();
    expect(clicked).toEqual([{ href: "/cdn/videos/att-1.mp4", download: "intro.mp4" }]);
    expect(revoke).not.toHaveBeenCalled();
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("saves nothing when fetchDownloadUrl rejects, and does not turn to the blob or the public url", async () => {
    const fetchBlobUrl = vi.fn(async () => "blob:att-1");

    await downloadAttachment({
      attachmentId: "att-1",
      fileName: "intro.mp4",
      url: "/public/att-1",
      fetchDownloadUrl: async () => {
        throw new Error("ticket refused");
      },
      fetchBlobUrl,
    });

    expect(fetchBlobUrl).not.toHaveBeenCalled();
    expect(clicked).toEqual([]);
  });

  it("saves the blob fetchBlobUrl answers and releases it where there is no fetchDownloadUrl", async () => {
    const fetchBlobUrl = vi.fn(async () => "blob:att-1");

    await downloadAttachment({ attachmentId: "att-1", fileName: "manual.pdf", url: "/public/att-1", fetchBlobUrl });

    expect(fetchBlobUrl).toHaveBeenCalledWith("att-1");
    expect(clicked).toEqual([{ href: "blob:att-1", download: "manual.pdf" }]);
    expect(revoke).toHaveBeenCalledWith("blob:att-1");
  });

  it("saves the public url where there is no fetcher, or no attachment id to ask with", async () => {
    const fetchDownloadUrl = vi.fn(async () => "/cdn/videos/att-1.mp4");

    await downloadAttachment({ url: "/public/att-1" });
    await downloadAttachment({ url: "/public/att-2", fileName: "b.pdf", fetchDownloadUrl });

    expect(fetchDownloadUrl).not.toHaveBeenCalled();
    expect(clicked).toEqual([
      { href: "/public/att-1", download: "download" },
      { href: "/public/att-2", download: "b.pdf" },
    ]);
    expect(revoke).not.toHaveBeenCalled();
  });

  it("saves nothing when fetchBlobUrl rejects", async () => {
    await downloadAttachment({
      attachmentId: "att-1",
      url: "/public/att-1",
      fetchBlobUrl: async () => {
        throw new Error("forbidden");
      },
    });

    expect(clicked).toEqual([]);
  });
});
