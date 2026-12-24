// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PUBLIC_READ_MAX_BYTES, downloadAttachment } from "../../fields/file-attachment/download-attachment";

describe("downloadAttachment", () => {
  let clicked: { href: string; download: string }[];
  let targets: string[];
  let revoke: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    clicked = [];
    targets = [];
    revoke = vi.fn();
    Object.assign(URL, { revokeObjectURL: revoke });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ href: this.getAttribute("href") ?? "", download: this.download });
      targets.push(this.target);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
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
    const saved = await downloadAttachment({
      attachmentId: "att-1",
      url: "/public/att-1",
      fetchBlobUrl: async () => {
        throw new Error("forbidden");
      },
    });

    expect(saved).toBe(false);
    expect(clicked).toEqual([]);
  });

  it("opens a public address the storage does not let the page read beside it, which a form half written stands on", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    const saved = await downloadAttachment({ url: "https://files.example.com/a.pdf", fileName: "a.pdf" });

    expect(saved).toBe(true);
    expect(clicked).toEqual([{ href: "https://files.example.com/a.pdf", download: "a.pdf" }]);
    expect(targets).toEqual(["_blank"]);
  });

  it("saves an address of its own origin and a blob in the page", async () => {
    await downloadAttachment({ url: `${window.location.origin}/public/a.pdf` });
    await downloadAttachment({ attachmentId: "att-1", fetchBlobUrl: async () => `blob:${window.location.origin}/1` });

    expect(targets).toEqual(["", ""]);
  });

  describe("a public file of another origin", () => {
    const url = "https://files.example.com/0b1e.jpg";
    const stream = (size: number, count: number) =>
      new ReadableStream<Uint8Array>({
        pull(controller) {
          if (count-- > 0) controller.enqueue(new Uint8Array(size));
          else controller.close();
        },
      });
    const answering = (make: (signal: AbortSignal) => Response | Promise<Response>) => {
      const fetched = vi.fn((_: string, init: RequestInit) => Promise.resolve(make(init.signal as AbortSignal)));
      vi.stubGlobal("fetch", fetched);
      return fetched;
    };
    let kept: Blob[];

    beforeEach(() => {
      kept = [];
      Object.assign(URL, { createObjectURL: (blob: Blob) => `blob:${kept.push(blob)}` });
    });

    it("is read first and saved under the name it was uploaded with, past the copy a picture left in the cache", async () => {
      const fetched = answering(() => new Response(stream(4, 2), { headers: { "content-type": "image/jpeg" } }));
      expect(await downloadAttachment({ url, fileName: "photo.jpg" })).toBe(true);
      expect(clicked).toEqual([{ href: "blob:1", download: "photo.jpg" }]);
      expect(targets).toEqual([""]);
      expect([kept[0]?.size, kept[0]?.type]).toEqual([8, "image/jpeg"]);
      expect(fetched.mock.calls[0]?.[1]).toMatchObject({ credentials: "omit", cache: "no-store" });
    });

    it("is named by its type where nobody knows its name", async () => {
      answering(() => new Response(stream(4, 1), { headers: { "content-type": "image/jpeg" } }));
      await downloadAttachment({ url });
      expect(clicked[0]?.download).toBe("image.jpg");
    });

    it("is not read whole over the limit, by its known size, its length or what arrives", async () => {
      const known = answering(() => new Response("never"));
      await downloadAttachment({ url, fileSize: PUBLIC_READ_MAX_BYTES + 1 });
      expect(known).not.toHaveBeenCalled();

      let stopped: AbortSignal | undefined;
      answering((signal) => {
        stopped = signal;
        return new Response("x", { headers: { "content-length": String(PUBLIC_READ_MAX_BYTES + 1) } });
      });
      await downloadAttachment({ url });
      expect(stopped?.aborted).toBe(true);

      answering((signal) => {
        stopped = signal;
        return new Response(stream(PUBLIC_READ_MAX_BYTES / 2, 1000));
      });
      await downloadAttachment({ url });
      expect(stopped?.aborted).toBe(true);
      expect(clicked.map((one) => one.href)).toEqual([url, url, url]);
      expect(targets).toEqual(["_blank", "_blank", "_blank"]);
    });

    it("opens in a tab when the storage refuses it or does not begin to answer in three seconds", async () => {
      answering(() => new Response("", { status: 403 }));
      await downloadAttachment({ url });
      vi.useFakeTimers();
      answering((signal) => new Promise((_, fail) => signal.addEventListener("abort", () => fail(new DOMException("Aborted", "AbortError")))));
      const saved = downloadAttachment({ url });
      await vi.advanceTimersByTimeAsync(2999);
      expect(targets).toEqual(["_blank"]);
      await vi.advanceTimersByTimeAsync(1);
      expect(await saved).toBe(true);
      expect(targets).toEqual(["_blank", "_blank"]);
    });

    it("answers false where the browser would block the tab, so that the reader is told", async () => {
      answering(() => new Response("", { status: 403 }));
      Object.defineProperty(navigator, "userActivation", { configurable: true, value: { isActive: false } });
      expect(await downloadAttachment({ url })).toBe(false);
      expect(clicked).toEqual([]);
      Reflect.deleteProperty(navigator, "userActivation");
    });

    it("leaves the address of a download ticket to the browser, which a video of any size is saved by", async () => {
      const fetched = answering(() => new Response("never"));
      await downloadAttachment({ attachmentId: "att-1", fileName: "intro.mp4", url, fetchDownloadUrl: async () => url });
      expect(fetched).not.toHaveBeenCalled();
      expect(targets).toEqual(["_blank"]);
    });
  });

  it("answers false where there is no address at all", async () => {
    expect(await downloadAttachment({ attachmentId: "att-1", fileName: "a.pdf" })).toBe(false);
  });
});
