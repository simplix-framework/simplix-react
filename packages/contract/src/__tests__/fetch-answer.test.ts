import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, createFetch, NoAnswerError } from "../index.js";

/** A server that takes the request and never answers, as a connection left behind on another network does. */
function silentServer() {
  return vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
    const signal = init?.signal;
    return new Promise<Response>((_resolve, reject) => {
      const end = () => reject(signal?.reason ?? new DOMException("aborted", "AbortError"));
      if (signal?.aborted) end();
      else signal?.addEventListener("abort", end);
    });
  });
}

/** An answer whose parts the test sends one by one; its reading ends with the request's signal, as the browser's does. */
function answerInParts(status = 200) {
  let part: ReadableStreamDefaultController<Uint8Array> | undefined;
  const send = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => {
        part = controller;
        init?.signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
      },
    });
    return new Response(body, { status, headers: { "Content-Type": "application/json" } });
  });
  return { send, push: (text: string) => part?.enqueue(new TextEncoder().encode(text)), close: () => part?.close() };
}

/** What became of a request so far, read without waiting for it. */
function watch(request: Promise<unknown>) {
  const seen: { answer?: unknown; error?: unknown; ended: boolean } = { ended: false };
  request.then(
    (answer) => Object.assign(seen, { answer, ended: true }),
    (error: unknown) => Object.assign(seen, { error, ended: true }),
  );
  return seen;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("answerWithin", () => {
  it("ends a request the server never answers, and names it", async () => {
    vi.stubGlobal("fetch", silentServer());
    const answerWithin = vi.fn(() => 15_000);
    const seen = watch(createFetch({ answerWithin })("/api/items", { method: "post", body: "{}" }));

    await vi.advanceTimersByTimeAsync(14_999);
    expect(seen.ended).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(answerWithin).toHaveBeenCalledWith({ path: "/api/items", method: "POST" });
    expect(seen.error).toBeInstanceOf(NoAnswerError);
    expect(seen.error).toBeInstanceOf(TypeError);
    expect(seen.error).toMatchObject({ path: "/api/items", method: "POST", timedOut: true });
  });

  it("waits as long as the browser where no limit is stated", async () => {
    vi.stubGlobal("fetch", silentServer());
    const none = watch(createFetch()("/api/items"));
    const undefinedOne = watch(createFetch({ answerWithin: () => undefined })("/api/items/file"));

    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(none.ended).toBe(false);
    expect(undefinedOne.ended).toBe(false);
  });

  it("sets no limit on a request that sends a file", async () => {
    vi.stubGlobal("fetch", silentServer());
    const answerWithin = vi.fn(() => 15_000);
    const form = new FormData();
    form.append("file", new Blob(["x"]));
    const fetchFn = createFetch({ answerWithin });
    const uploads = [watch(fetchFn("/api/files", { method: "POST", body: form })), watch(fetchFn("/api/files", { method: "PUT", body: new Blob(["x"]) }))];

    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(uploads.map((one) => one.ended)).toEqual([false, false]);
    expect(answerWithin).not.toHaveBeenCalled();
  });

  it("never ends a slow body that keeps arriving, and ends one that stands still", async () => {
    const slow = answerInParts();
    vi.stubGlobal("fetch", slow.send);
    const fetchFn = createFetch({ answerWithin: () => 15_000 });
    const kept = watch(fetchFn("/api/items"));
    await vi.advanceTimersByTimeAsync(0);
    for (const text of ['{"id"', ":", '"1"', "}"]) {
      await vi.advanceTimersByTimeAsync(14_000);
      slow.push(text);
    }
    slow.close();
    await vi.advanceTimersByTimeAsync(0);
    expect(kept.answer).toEqual({ id: "1" });

    const still = answerInParts();
    vi.stubGlobal("fetch", still.send);
    const ended = watch(fetchFn("/api/items"));
    await vi.advanceTimersByTimeAsync(0);
    still.push('{"id"');
    await vi.advanceTimersByTimeAsync(15_000);
    expect(ended.error).toMatchObject({ name: "NoAnswerError", timedOut: true });
  });

  it("reads a refusal and a file as before", async () => {
    const fetchFn = createFetch({ answerWithin: () => 15_000 });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 422 })));
    await expect(fetchFn("/api/items")).rejects.toBeInstanceOf(ApiError);

    vi.stubGlobal("fetch", vi.fn(async () => new Response("id\n1\n", { headers: { "Content-Type": "text/csv" } })));
    const file = await fetchFn<Blob>("/api/items/export");
    expect(await file.text()).toBe("id\n1\n");
    expect(file.type).toContain("text/csv");

    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    expect(await fetchFn("/api/items/1", { method: "DELETE" })).toBeUndefined();
  });

  it("keeps the caller's own abort, before the request and during it", async () => {
    vi.stubGlobal("fetch", silentServer());
    const fetchFn = createFetch({ answerWithin: () => 15_000 });
    const left = new Error("the screen was left");

    await expect(fetchFn("/api/items", { signal: AbortSignal.abort(left) })).rejects.toBe(left);

    const caller = new AbortController();
    const seen = watch(fetchFn("/api/items", { signal: caller.signal }));
    await vi.advanceTimersByTimeAsync(1_000);
    caller.abort(left);
    await vi.advanceTimersByTimeAsync(0);
    expect(seen.error).toBe(left);
  });

  it("leaves no timer behind once the answer was read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ id: "1" })));
    await createFetch({ answerWithin: () => 15_000 })("/api/items/1");
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("a lost connection", () => {
  it.each([[undefined], [() => 15_000]])("is told as the request it was, with the browser's message", async (answerWithin) => {
    const lost = new TypeError("Failed to fetch");
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(lost)));
    const error = await createFetch({ answerWithin })("/api/items/1", { method: "PUT", body: "{}" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(NoAnswerError);
    expect(error).toMatchObject({ message: "Failed to fetch", method: "PUT", path: "/api/items/1", timedOut: false, cause: lost });
  });
});
