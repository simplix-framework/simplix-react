import type { FetchFn } from "../types.js";
import { ApiError } from "./api-error.js";
import { fetchAnswer, sendsFile } from "./fetch-answer.js";

export interface FetchContext {
  path: string;
  method: string;
}

export interface FetchErrorContext extends FetchContext {
  status: number;
}

export interface CreateFetchOptions {
  /** Base URL prepended to relative paths. Absolute URLs bypass this. */
  baseUrl?: string;

  /** Returns a bearer token to attach as `Authorization: Bearer <token>`. */
  getToken?: () => string | null;

  /**
   * Transforms the parsed JSON response before returning.
   * Receives the raw JSON and request context for endpoint-specific branching.
   *
   * @example
   * ```ts
   * createFetch({
   *   transformResponse: (json) => (json as any).body ?? json,
   * });
   * ```
   */
  transformResponse?: (json: unknown, context: FetchContext) => unknown;

  /**
   * Called when the response is not OK (non-2xx).
   * The response body is parsed as JSON when possible, otherwise raw text.
   * Throw a custom error to override the default {@link ApiError}.
   * If this function returns without throwing, the default ApiError is thrown.
   *
   * @example
   * ```ts
   * createFetch({
   *   onError: ({ status, body }) => {
   *     const env = body as { errorCode?: string; message?: string };
   *     if (env.errorCode) {
   *       throw new MyCustomError(status, env.errorCode, env.message);
   *     }
   *   },
   * });
   * ```
   */
  onError?: (context: FetchErrorContext & { body: unknown }) => void;

  /**
   * How many milliseconds a request waits for its answer, asked once for each request: first for the
   * head, then for each further part of the body, so a slow answer that keeps arriving is never ended.
   * A request that ran out of it is rejected with a {@link NoAnswerError} whose `timedOut` is true.
   *
   * <p>Left out, or answering `undefined`, a request waits as long as the browser does, which is one
   * minute in Safari and several in Chrome: a device that left the network it asked on holds such a
   * request. A request that sends a file (`FormData`, a `Blob`, a stream) is not asked for and has no limit.
   *
   * @example
   * ```ts
   * createFetch({
   *   answerWithin: ({ method, path }) => (path.endsWith("/download") ? undefined : method === "GET" ? 15_000 : 30_000),
   * });
   * ```
   */
  answerWithin?: (context: FetchContext) => number | undefined;
}

export function createFetch(options: CreateFetchOptions = {}): FetchFn {
  const { baseUrl = "", getToken, transformResponse, onError, answerWithin } = options;

  return async function <T>(path: string, reqOptions?: RequestInit): Promise<T> {
    const fullUrl = path.startsWith("http") ? path : `${baseUrl}${path}`;
    const method = reqOptions?.method?.toUpperCase() ?? "GET";
    const hasBody = method === "POST" || method === "PUT" || method === "PATCH";
    // Skip Content-Type for FormData — browser sets multipart/form-data with boundary
    const isFormData = typeof FormData !== "undefined" && reqOptions?.body instanceof FormData;
    const headers: Record<string, string> = {
      ...(hasBody && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...(reqOptions?.headers as Record<string, string>),
    };

    const token = getToken?.();
    if (token && !headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    if (!headers["X-Timezone"]) {
      try { headers["X-Timezone"] = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* SSR or unsupported */ }
    }

    const waitMs = sendsFile(reqOptions?.body) ? undefined : answerWithin?.({ path, method });
    const res = await fetchAnswer(fullUrl, { ...reqOptions, headers }, { path, method }, waitMs);

    if (!res.ok) {
      const text = await res.text();

      if (onError) {
        let body: unknown = text;
        try { body = JSON.parse(text); } catch { /* use raw text */ }
        onError({ status: res.status, body, path, method });
      }

      throw new ApiError(res.status, text);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    // A body the server declares as anything but JSON (a CSV export, a file) is handed back as
    // bytes; parsing it as JSON fails on the first character. No declared type is read as JSON.
    const contentType = res.headers?.get?.("content-type") ?? "";
    if (contentType !== "" && !isJsonType(contentType)) {
      return (await res.blob()) as T;
    }

    const json = await res.json();

    if (transformResponse) {
      return transformResponse(json, { path, method }) as T;
    }

    return json as T;
  };
}

/** `application/json` and every `+json` structured suffix (`application/problem+json`). */
function isJsonType(contentType: string): boolean {
  const essence = contentType.split(";")[0]!.trim().toLowerCase();
  return essence === "application/json" || essence.endsWith("+json");
}
