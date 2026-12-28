import type { FetchContext } from "./create-fetch.js";

/** What {@link NoAnswerError} says of the request it stands for. */
export interface UnansweredRequest extends FetchContext {
  /** The request ran out of its own time ({@link CreateFetchOptions.answerWithin}); otherwise the browser lost the connection. */
  readonly timedOut: boolean;
}

/**
 * A request that met no answer: the browser could not reach the server or lost the connection, or
 * the answer did not come within {@link CreateFetchOptions.answerWithin}.
 *
 * <p>It is a `TypeError`, as the browser's own failure of a `fetch` is, so whatever reads that as a
 * lost connection reads this one too. `method` tells what became of it: a read changed nothing, a
 * `PUT` or a `DELETE` can be sent again, and a `POST` may have been carried out, so that a second
 * one stands twice.
 */
export class NoAnswerError extends TypeError implements UnansweredRequest {
  override name = "NoAnswerError";
  readonly path: string;
  readonly method: string;
  readonly timedOut: boolean;

  constructor(message: string, request: UnansweredRequest, options?: { cause?: unknown }) {
    super(message, options);
    this.path = request.path;
    this.method = request.method;
    this.timedOut = request.timedOut;
  }
}

/** The statuses whose answer holds no body, and that no `Response` can be made of with one. */
const BODILESS: readonly number[] = [204, 205, 304];

/**
 * Whether the body is a file or a stream, whose sending the browser reports nothing of: how long its
 * answer takes is the size of the file, so no time limit is set on it.
 */
export function sendsFile(body: BodyInit | null | undefined): boolean {
  if (body === null || body === undefined || typeof body === "string") return false;
  return (
    (typeof FormData !== "undefined" && body instanceof FormData) ||
    (typeof Blob !== "undefined" && body instanceof Blob) ||
    (typeof ReadableStream !== "undefined" && body instanceof ReadableStream)
  );
}

/**
 * Sends the request and answers its `Response`. With `waitMs`, the head of the answer has to come
 * within it and the body may stand still no longer than it, so a slow body that keeps arriving is
 * never ended.
 *
 * <p>The caller's own signal is followed by a controller made here, since `AbortSignal.any` and
 * `AbortSignal.timeout` are newer than the browsers an application may still have to serve.
 *
 * @throws {@link NoAnswerError} where no answer came; the caller's own abort goes on as it is
 */
export async function fetchAnswer(url: string, init: RequestInit, context: FetchContext, waitMs?: number): Promise<Response> {
  if (waitMs === undefined) {
    try {
      return await fetch(url, init);
    } catch (error) {
      throw unanswered(error, context);
    }
  }

  const ending = new AbortController();
  const caller = init.signal;
  const followCaller = () => ending.abort(caller?.reason);
  if (caller?.aborted) followCaller();
  else caller?.addEventListener("abort", followCaller, { once: true });

  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  const waitForMore = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      ending.abort();
    }, waitMs);
  };

  try {
    waitForMore();
    const answer = await fetch(url, { ...init, signal: ending.signal });
    if (typeof answer.body?.getReader !== "function" || BODILESS.includes(answer.status)) return answer;
    const body = await readWhole(answer.body, waitForMore);
    return new Response(body, { status: answer.status, statusText: answer.statusText, headers: answer.headers });
  } catch (error) {
    // An end the caller asked for keeps the caller's reason, whatever the time says.
    if (timedOut && !caller?.aborted) throw new NoAnswerError("The server gave no answer in time", { ...context, timedOut: true }, { cause: error });
    throw unanswered(error, context);
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", followCaller);
  }
}

/** The browser's lost connection under the request it was, with its message kept; any other error as it is. */
function unanswered(error: unknown, context: FetchContext): unknown {
  return error instanceof TypeError ? new NoAnswerError(error.message, { ...context, timedOut: false }, { cause: error }) : error;
}

/** Reads a body to its end and says before each part that it waits for one. */
async function readWhole(body: ReadableStream<Uint8Array>, waits: () => void): Promise<Uint8Array<ArrayBuffer>> {
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    waits();
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    length += value.length;
  }
  const whole = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
