import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureMutator } from "@simplix-react/api";
import { configureAttachmentTransport } from "../../fields/file-attachment/attachment-transport";
import { createFileFieldApi } from "../../fields/file-attachment/create-file-field-api";
import type { AttachmentTransport } from "../../fields/file-attachment/attachment-transport";

const BASE = "/api/v1/training/video/7/attachment/video";
const TICKET = {
  attachmentId: "att-1",
  url: "https://bucket.example/videos/att-1?X-Amz-Signature=abc",
  method: "PUT",
  headers: { "Content-Type": "video/mp4" },
  expiresAt: "2026-12-10T10:15:00Z",
};
const RECORD = { attachmentId: "att-1", originalName: "intro.mp4", fileSize: 5, mimeType: "video/mp4" };

type Call = { url: string; method?: string; body?: unknown; headers?: unknown; signal?: unknown };

function file(): File {
  return new File(["12345"], "intro.mp4", { type: "video/mp4" });
}

describe("createFileFieldApi upload", () => {
  let calls: string[];
  let requests: Call[];
  let answers: Record<string, unknown>;

  beforeEach(() => {
    calls = [];
    requests = [];
    answers = {
      [`POST ${BASE}/upload-ticket`]: TICKET,
      [`POST ${BASE}/att-1/upload-complete`]: RECORD,
      [`POST ${BASE}/upload`]: RECORD,
      [`DELETE ${BASE}/att-1`]: undefined,
    };
    configureMutator("boot", async <T>(url: string, options?: RequestInit) => {
      const key = `${options?.method} ${url}`;
      calls.push(key);
      requests.push({ url, method: options?.method, body: options?.body, headers: options?.headers, signal: options?.signal });
      if (!(key in answers)) throw new Error(`unexpected request ${key}`);
      const answer = answers[key];
      return (typeof answer === "function" ? await answer(options) : answer) as T;
    });
  });

  afterEach(() => {
    configureAttachmentTransport({});
    vi.unstubAllGlobals();
  });

  function source(extra: { directUpload?: boolean; onMutated?: () => void } = {}) {
    return { basePath: "/api/v1/training/video", group: "video", entityId: "7", ...extra };
  }

  describe("with directUpload", () => {
    it("asks for a ticket, puts the file to the ticket's address and completes the upload", async () => {
      const put = vi.fn<NonNullable<AttachmentTransport["put"]>>(async (url) => {
        calls.push(`put ${url}`);
      });
      configureAttachmentTransport({ put });
      const onMutated = vi.fn();
      const picked = file();

      const record = await createFileFieldApi(source({ directUpload: true, onMutated })).upload(picked);

      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `put ${TICKET.url}`, `POST ${BASE}/att-1/upload-complete`]);
      expect(requests[0].headers).toEqual({ "Content-Type": "application/json" });
      expect(JSON.parse(requests[0].body as string)).toEqual({ fileName: "intro.mp4", mimeType: "video/mp4", fileSize: 5 });
      expect(put).toHaveBeenCalledTimes(1);
      const [url, body, opts] = put.mock.calls[0];
      expect(url).toBe(TICKET.url);
      expect(body).toBe(picked);
      expect(opts.method).toBe("PUT");
      expect(opts.headers).toEqual({ "Content-Type": "video/mp4" });
      expect(requests[1].body).toBeUndefined();
      expect(record).toEqual(RECORD);
      expect(onMutated).toHaveBeenCalledTimes(1);
    });

    it("reports the transfer's progress up to 99 and 100 once the upload is completed", async () => {
      const seen: (number | string)[] = [];
      configureAttachmentTransport({
        put: async (_url, _body, opts) => {
          opts.onProgress?.(40);
          opts.onProgress?.(100);
          seen.push("transferred");
        },
      });

      await createFileFieldApi(source({ directUpload: true })).upload(file(), (percent) => seen.push(percent));

      expect(seen).toEqual([40, 99, "transferred", 100]);
    });

    it("hands the cancel signal to the ticket request, the transfer and the completion", async () => {
      const put = vi.fn<NonNullable<AttachmentTransport["put"]>>(async () => {});
      configureAttachmentTransport({ put });
      const controller = new AbortController();

      await createFileFieldApi(source({ directUpload: true })).upload(file(), undefined, controller.signal);

      expect(requests[0].signal).toBe(controller.signal);
      expect(put.mock.calls[0][2].signal).toBe(controller.signal);
      expect(requests[1].signal).toBe(controller.signal);
    });

    it("deletes the attachment and throws the transfer's error when the transfer fails", async () => {
      const failure = new Error("storage refused the file");
      configureAttachmentTransport({
        put: async () => {
          throw failure;
        },
      });
      const onMutated = vi.fn();

      await expect(createFileFieldApi(source({ directUpload: true, onMutated })).upload(file())).rejects.toBe(failure);

      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `DELETE ${BASE}/att-1`]);
      expect(onMutated).not.toHaveBeenCalled();
    });

    it("deletes the attachment and throws the abort when the transfer is cancelled", async () => {
      const controller = new AbortController();
      configureAttachmentTransport({
        put: (_url, _body, opts) =>
          new Promise<void>((_resolve, reject) => {
            opts.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
          }),
      });

      const upload = createFileFieldApi(source({ directUpload: true })).upload(file(), undefined, controller.signal);
      await vi.waitFor(() => expect(calls).toEqual([`POST ${BASE}/upload-ticket`]));
      controller.abort();

      await expect(upload).rejects.toMatchObject({ name: "AbortError" });
      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `DELETE ${BASE}/att-1`]);
    });

    it("deletes the attachment, without the cancel signal, when the completion is cancelled", async () => {
      const controller = new AbortController();
      configureAttachmentTransport({ put: async () => {} });
      answers[`POST ${BASE}/att-1/upload-complete`] = (options?: RequestInit) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        });
      const onMutated = vi.fn();
      const seen: number[] = [];

      const upload = createFileFieldApi(source({ directUpload: true, onMutated })).upload(file(), (percent) => seen.push(percent), controller.signal);
      await vi.waitFor(() => expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `POST ${BASE}/att-1/upload-complete`]));
      controller.abort();

      await expect(upload).rejects.toMatchObject({ name: "AbortError" });
      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `POST ${BASE}/att-1/upload-complete`, `DELETE ${BASE}/att-1`]);
      expect(requests[2].signal).toBeUndefined();
      expect(seen).toEqual([]);
      expect(onMutated).not.toHaveBeenCalled();
    });

    it("deletes the attachment and throws the completion's error when the completion is rejected", async () => {
      const failure = Object.assign(new Error("HTTP 500"), { status: 500 });
      configureAttachmentTransport({ put: async () => {} });
      answers[`POST ${BASE}/att-1/upload-complete`] = () => Promise.reject(failure);
      const onMutated = vi.fn();

      await expect(createFileFieldApi(source({ directUpload: true, onMutated })).upload(file())).rejects.toBe(failure);

      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `POST ${BASE}/att-1/upload-complete`, `DELETE ${BASE}/att-1`]);
      expect(requests[2].signal).toBeUndefined();
      expect(onMutated).not.toHaveBeenCalled();
    });

    it("refusedCompletionSendsNoDelete: sends no delete when the server refused the completion with a 4xx other than 408, 425 and 429", async () => {
      configureAttachmentTransport({ put: async () => {} });
      for (const status of [400, 403, 404, 409, 413, 422]) {
        calls.length = 0;
        const failure = Object.assign(new Error(`HTTP ${status}`), { status });
        answers[`POST ${BASE}/att-1/upload-complete`] = () => Promise.reject(failure);
        const onMutated = vi.fn();

        await expect(createFileFieldApi(source({ directUpload: true, onMutated })).upload(file())).rejects.toBe(failure);

        expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `POST ${BASE}/att-1/upload-complete`]);
        expect(onMutated).not.toHaveBeenCalled();
      }
    });

    it("still deletes the attachment when the completion failed with 408, 425, 429 or a server error", async () => {
      configureAttachmentTransport({ put: async () => {} });
      for (const status of [408, 425, 429, 500, 503]) {
        calls.length = 0;
        const failure = Object.assign(new Error(`HTTP ${status}`), { status });
        answers[`POST ${BASE}/att-1/upload-complete`] = () => Promise.reject(failure);

        await expect(createFileFieldApi(source({ directUpload: true })).upload(file())).rejects.toBe(failure);

        expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `POST ${BASE}/att-1/upload-complete`, `DELETE ${BASE}/att-1`]);
      }
    });

    it("failedTransferStillDeletes: sends the delete when the transfer fails with a 4xx, because only the completion's refusal removes the attachment", async () => {
      const failure = Object.assign(new Error("HTTP 403"), { status: 403 });
      configureAttachmentTransport({
        put: async () => {
          throw failure;
        },
      });

      await expect(createFileFieldApi(source({ directUpload: true })).upload(file())).rejects.toBe(failure);

      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `DELETE ${BASE}/att-1`]);
    });

    it("throws the transfer's error when the delete that follows it fails as well", async () => {
      const failure = new Error("storage refused the file");
      configureAttachmentTransport({
        put: async () => {
          throw failure;
        },
      });
      answers[`DELETE ${BASE}/att-1`] = () => Promise.reject(new Error("delete refused"));

      await expect(createFileFieldApi(source({ directUpload: true })).upload(file())).rejects.toBe(failure);

      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `DELETE ${BASE}/att-1`]);
    });

    it("throws the completion's error when the delete that follows it fails as well", async () => {
      const failure = Object.assign(new Error("HTTP 502"), { status: 502 });
      configureAttachmentTransport({ put: async () => {} });
      answers[`POST ${BASE}/att-1/upload-complete`] = () => Promise.reject(failure);
      answers[`DELETE ${BASE}/att-1`] = () => Promise.reject(new Error("delete refused"));

      await expect(createFileFieldApi(source({ directUpload: true })).upload(file())).rejects.toBe(failure);

      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `POST ${BASE}/att-1/upload-complete`, `DELETE ${BASE}/att-1`]);
    });

    it("sends the file with fetch, without credentials of its own, where the host registered no put", async () => {
      const controller = new AbortController();
      const fetchFn = vi.fn(async (..._args: Parameters<typeof fetch>) => new Response(null, { status: 200 }));
      vi.stubGlobal("fetch", fetchFn);
      const seen: number[] = [];
      const picked = file();

      const record = await createFileFieldApi(source({ directUpload: true })).upload(picked, (percent) => seen.push(percent), controller.signal);

      expect(fetchFn).toHaveBeenCalledTimes(1);
      expect(fetchFn.mock.calls[0][0]).toBe(TICKET.url);
      expect(fetchFn.mock.calls[0][1]).toEqual({ method: "PUT", headers: { "Content-Type": "video/mp4" }, body: picked, signal: controller.signal });
      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `POST ${BASE}/att-1/upload-complete`]);
      expect(seen).toEqual([100]);
      expect(record).toEqual(RECORD);
    });

    it("deletes the attachment and throws when the storage answers the fetch with an error status", async () => {
      vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 403 })));

      await expect(createFileFieldApi(source({ directUpload: true })).upload(file())).rejects.toMatchObject({ status: 403, message: "HTTP 403" });

      expect(calls).toEqual([`POST ${BASE}/upload-ticket`, `DELETE ${BASE}/att-1`]);
    });
  });

  describe("without directUpload", () => {
    it("posts the file as multipart through the registered transport", async () => {
      const upload = vi.fn(async (url: string) => {
        calls.push(`upload ${url}`);
        return RECORD;
      });
      const put = vi.fn(async () => {});
      configureAttachmentTransport({ upload: upload as AttachmentTransport["upload"], put });
      const controller = new AbortController();
      const onProgress = vi.fn();
      const picked = file();

      const record = await createFileFieldApi(source()).upload(picked, onProgress, controller.signal);

      expect(calls).toEqual([`upload ${BASE}/upload`]);
      const [, form, opts] = upload.mock.calls[0] as unknown as [string, FormData, { onProgress?: unknown; signal?: unknown }];
      expect(form.get("file")).toBe(picked);
      expect(opts).toEqual({ onProgress, signal: controller.signal });
      expect(put).not.toHaveBeenCalled();
      expect(record).toEqual(RECORD);
    });

    it("posts the file as multipart through the mutator where no transport is registered", async () => {
      const seen: number[] = [];
      const picked = file();

      const record = await createFileFieldApi(source()).upload(picked, (percent) => seen.push(percent));

      expect(calls).toEqual([`POST ${BASE}/upload`]);
      expect((requests[0].body as FormData).get("file")).toBe(picked);
      expect(seen).toEqual([100]);
      expect(record).toEqual(RECORD);
    });
  });
});

describe("createFileFieldApi fetchDownloadUrl", () => {
  let calls: Call[];
  let answer: unknown;

  beforeEach(() => {
    calls = [];
    answer = { url: "/cdn/videos/att-1.mp4" };
    configureMutator("boot", async <T>(url: string, options?: RequestInit) => {
      calls.push({ url, method: options?.method, body: options?.body, headers: options?.headers, signal: options?.signal });
      return answer as T;
    });
  });

  afterEach(() => {
    configureAttachmentTransport({});
  });

  function source(extra: { directDownload?: boolean; authenticatedBlob?: boolean } = {}) {
    return { basePath: "/api/v1/training/video", group: "video", entityId: "7", ...extra };
  }

  it("asks for a download ticket through the mutator and answers the ticket's address", async () => {
    const api = createFileFieldApi(source({ directDownload: true }));

    await expect(api.fetchDownloadUrl?.("att-1")).resolves.toBe("/cdn/videos/att-1.mp4");

    expect(calls).toEqual([
      { url: `${BASE}/att-1/download-ticket`, method: "POST", body: undefined, headers: undefined, signal: undefined },
    ]);
  });

  it("rejects when the ticket carries no address", async () => {
    answer = {};

    await expect(createFileFieldApi(source({ directDownload: true })).fetchDownloadUrl?.("att-1")).rejects.toThrow(
      "Attachment download ticket carries no url",
    );
  });

  it("keeps fetchBlobUrl beside fetchDownloadUrl where the source asks for both", () => {
    configureAttachmentTransport({ fetchBlob: async () => new Blob() });

    const api = createFileFieldApi(source({ directDownload: true, authenticatedBlob: true }));

    expect(api.fetchDownloadUrl).toBeTypeOf("function");
    expect(api.fetchBlobUrl).toBeTypeOf("function");
  });

  it("offers no fetchDownloadUrl without directDownload", () => {
    configureAttachmentTransport({ fetchBlob: async () => new Blob() });

    const api = createFileFieldApi(source({ authenticatedBlob: true }));

    expect("fetchDownloadUrl" in api).toBe(false);
    expect(api.fetchBlobUrl).toBeTypeOf("function");
    expect(calls).toEqual([]);
  });
});

describe("createFileFieldApi fetchBlobUrl", () => {
  const source = { basePath: "/api/v1/training/video", group: "video", entityId: "7", authenticatedBlob: true };
  let fetched: string[];
  const createObjectURL = URL.createObjectURL;

  beforeEach(() => {
    fetched = [];
    configureAttachmentTransport({
      fetchBlob: async (url: string) => {
        fetched.push(url);
        return new Blob();
      },
    });
    URL.createObjectURL = () => "blob:thumbnail";
  });

  afterEach(() => {
    configureAttachmentTransport({});
    URL.createObjectURL = createObjectURL;
  });

  it("asks the thumbnail endpoint for one square size, 128 unless the caller names another", async () => {
    const api = createFileFieldApi(source);

    await api.fetchBlobUrl?.("att-1", { thumbnail: true });
    await api.fetchBlobUrl?.("att-1", { thumbnail: true, size: 256 });

    expect(fetched).toEqual([`${BASE}/att-1/thumbnail?size=128`, `${BASE}/att-1/thumbnail?size=256`]);
  });

  it("reads the whole file from the download endpoint", async () => {
    await createFileFieldApi(source).fetchBlobUrl?.("att-1");

    expect(fetched).toEqual([`${BASE}/att-1/download`]);
  });
});
