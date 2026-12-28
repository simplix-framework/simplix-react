// ── Types ──

/**
 * A single field-level validation error returned by the server.
 *
 * @example
 * ```ts
 * const err: ValidationFieldError = { field: "email", message: "must be valid" };
 * ```
 */
export interface ValidationFieldError {
  /** The form field name that failed validation (e.g. `"email"`, `"name"`). */
  field: string;
  /** Human-readable validation message for the field. */
  message: string;
  /**
   * What the server calls that field, already in the request's locale.
   *
   * @remarks
   * Sent by SimpliX backends from the DTO's `@FieldLabel`. It is the only readable name a client
   * has for a field its own form does not draw — a refusal naming `originalApproverName` is a
   * string the reader can do nothing with, and this is the same field called 「원 결재자」.
   * Optional because other server shapes (Rails-style `errors`) carry no label.
   */
  label?: string;
}

/**
 * Classification category for server errors.
 *
 * - `"validation"` — 4xx with field-level errors (e.g. 400, 422).
 * - `"auth"` — 401 Unauthorized or 403 Forbidden.
 * - `"client"` — 4xx without validation errors (e.g. 404, 409).
 * - `"server"` — 5xx server errors.
 * - `"network"` — `TypeError` with no HTTP status (fetch failure).
 * - `"unknown"` — Unclassifiable errors.
 */
export type ErrorCategory =
  | "validation"
  | "auth"
  | "client"
  | "server"
  | "network"
  | "unknown";

/**
 * Structured error event produced by {@link classifyError}.
 *
 * @remarks
 * Consumed by the category-specific handlers in {@link createMutationErrorHandler}.
 */
export interface ServerErrorEvent {
  /** Classification category of the error. */
  category: ErrorCategory;
  /** HTTP status code, if available. */
  status?: number;
  /** Application-specific error code (e.g. `"PET_NOT_FOUND"`). */
  errorCode?: string;
  /** Human-readable error message. */
  message: string;
  /** Field-level validation errors, present only for `"validation"` category. */
  validationErrors?: ValidationFieldError[];
  /** Original error object for debugging. */
  raw: unknown;
}

// ── Internal helpers ──

function isValidationFieldErrorArray(
  val: unknown,
): val is ValidationFieldError[] {
  return (
    Array.isArray(val) &&
    val.length > 0 &&
    val.every(
      (e) =>
        typeof e === "object" &&
        e !== null &&
        typeof (e as Record<string, unknown>).field === "string" &&
        typeof (e as Record<string, unknown>).message === "string",
    )
  );
}

function isRailsErrorObject(
  val: unknown,
): val is { errors: Record<string, string[]> } {
  if (typeof val !== "object" || val === null) return false;
  const obj = val as Record<string, unknown>;
  if (typeof obj.errors !== "object" || obj.errors === null) return false;
  if (Array.isArray(obj.errors)) return false;
  const errors = obj.errors as Record<string, unknown>;
  return Object.values(errors).every(
    (v) => Array.isArray(v) && v.every((m) => typeof m === "string"),
  );
}

function railsErrorsToFieldErrors(
  errors: Record<string, string[]>,
): ValidationFieldError[] {
  return Object.entries(errors).flatMap(([field, messages]) =>
    messages.map((message) => ({ field, message })),
  );
}

function extractFromObject(
  obj: unknown,
): ValidationFieldError[] | null {
  if (typeof obj !== "object" || obj === null) return null;
  const rec = obj as Record<string, unknown>;

  // errorDetail array (Spring Boot / ApiResponseError)
  if (isValidationFieldErrorArray(rec.errorDetail)) return rec.errorDetail;

  // errors array ({ field, message }[] shape)
  if (isValidationFieldErrorArray(rec.errors)) return rec.errors;

  // Rails-style { errors: { [field]: string[] } }
  if (isRailsErrorObject(obj)) {
    const result = railsErrorsToFieldErrors(
      obj.errors as Record<string, string[]>,
    );
    return result.length > 0 ? result : null;
  }

  return null;
}

// ── Public utilities ──

/**
 * Extract validation field errors from any error shape using duck typing.
 *
 * @remarks
 * Supports multiple server error formats:
 * 1. Direct properties (`errorDetail`, `errors`) — Spring Boot / ApiResponseError.
 * 2. `error.data` — {@link HttpError} shape.
 * 3. `JSON.parse(error.body)` — ApiError with string body.
 * 4. Rails-style `{ errors: { [field]: string[] } }`.
 *
 * @param error - Any caught error value.
 * @returns Array of field errors, or `null` if none found.
 *
 * @example
 * ```ts
 * try {
 *   await createPet(data);
 * } catch (err) {
 *   const fieldErrors = getValidationErrors(err);
 *   // [{ field: "name", message: "is required" }]
 * }
 * ```
 */
export function getValidationErrors(
  error: unknown,
): ValidationFieldError[] | null {
  if (typeof error !== "object" || error === null) return null;
  const err = error as Record<string, unknown>;

  // 1. Direct properties on error object
  const fromDirect = extractFromObject(error);
  if (fromDirect) return fromDirect;

  // 2. error.data (HttpError shape)
  if (err.data != null) {
    const fromData = extractFromObject(err.data);
    if (fromData) return fromData;
  }

  // 3. JSON.parse(error.body) fallback
  if (typeof err.body === "string") {
    try {
      const parsed: unknown = JSON.parse(err.body);
      const fromParsed = extractFromObject(parsed);
      if (fromParsed) return fromParsed;
    } catch {
      // ignore parse failure
    }
  }

  return null;
}

/**
 * Extract a human-readable message from any error value.
 *
 * @param error - Any caught error value.
 * @returns The `Error.message`, the string itself, or a generic fallback.
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "An unknown error occurred";
}

/**
 * The sentence the server sent with a refusal or a failure.
 *
 * @remarks
 * A read refused for being outside the reader's range and a read that failed because the server
 * is down both arrive as an error, and a screen that draws one message for both tells the reader
 * to try again about a record they will never be allowed to open. The server already names the
 * rule, and that sentence is the only thing on hand that separates the two. Unlike
 * {@link getErrorMessage}, nothing is put in its place when the error carries none, so a caller
 * can fall back to its own words: `serverMessage(caught) ?? failed`.
 *
 * <p>Only a response's own sentence counts: the error carries the response's status (or is the
 * envelope itself, with its `type`). A transport failure (the browser's 「Failed to fetch」) has no
 * response, and the stand-in a client writes when the response stated nothing
 * ({@link statusOnlyMessage}, 「HTTP 500」) is not the server speaking, so neither is returned and
 * the caller's own words stand, in the reader's language. Neither is the sentence of a server that
 * broke ({@link isServerBreakdown}): 「내부 서버 오류가 발생했습니다」 names no rule and tells the
 * reader neither what became of their work nor what to do next.
 *
 * @param error - Whatever the request threw.
 * @returns The response's non-empty sentence, or `undefined` when it stated none.
 */
export function serverMessage(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const { message, status, type } = error as { message?: unknown; status?: unknown; type?: unknown };
  if (typeof message !== "string" || message.length === 0) return undefined;
  if (typeof status !== "number") return typeof type === "string" ? message : undefined;
  if (isServerBreakdown(error)) return undefined;
  return message === statusOnlyMessage(status) ? undefined : message;
}

/**
 * The key by which a server names the refusal it answered (`errorDetail.key`), on the error itself
 * or on the body it carries.
 *
 * @param error - Whatever the request threw.
 * @returns The key, or `undefined` for an error that names none.
 */
export function getErrorKey(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const { errorDetail, data } = error as { errorDetail?: unknown; data?: unknown };
  for (const detail of [errorDetail, (data as { errorDetail?: unknown } | null | undefined)?.errorDetail]) {
    const key = (detail as { key?: unknown } | null | undefined)?.key;
    if (typeof key === "string" && key.length > 0) return key;
  }
  return undefined;
}

/**
 * Whether the server broke instead of refusing: a 5xx that names no refusal by a key and no field.
 * What it says then is the same sentence for every breakdown, so a screen words the failure itself:
 * whether the request went through is not known, and it can be tried again.
 *
 * @param error - Whatever the request threw.
 */
export function isServerBreakdown(error: unknown): boolean {
  const status = getHttpStatus(error);
  return status !== null && status >= 500 && getErrorKey(error) === undefined && getValidationErrors(error) === null;
}

/**
 * The message an error carries when its response stated no sentence of its own: the status alone.
 *
 * <p>Every client that turns a body-less response into an error writes this, so
 * {@link serverMessage} can tell it from a sentence the server sent.
 *
 * @param status - The response's HTTP status.
 * @returns `HTTP <status>`.
 */
export function statusOnlyMessage(status: number): string {
  return `HTTP ${status}`;
}

/**
 * Extract an application-specific error code from any error value.
 *
 * @remarks
 * Looks for `errorCode` on the error object itself, then on `error.data`.
 *
 * @param error - Any caught error value.
 * @returns The error code string, or `null` if not found.
 */
export function getErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const err = error as Record<string, unknown>;

  if (typeof err.errorCode === "string") return err.errorCode;

  if (typeof err.data === "object" && err.data !== null) {
    const data = err.data as Record<string, unknown>;
    if (typeof data.errorCode === "string") return data.errorCode;
  }

  return null;
}

/**
 * Extract the HTTP status code from any error with a numeric `status` property.
 *
 * @param error - Any caught error value.
 * @returns The numeric status code, or `null` if not present.
 */
export function getHttpStatus(error: unknown): number | null {
  if (typeof error !== "object" || error === null) return null;
  const err = error as Record<string, unknown>;
  if (typeof err.status === "number") return err.status;
  return null;
}

/** A request that met no answer, as the error it was rejected with names it. */
export interface UnansweredRequest {
  /** The request's address, as it was asked for. */
  readonly path: string;
  /** The request's method in capitals. */
  readonly method: string;
  /** The request ran out of its own time; otherwise the connection was lost. */
  readonly timedOut: boolean;
}

/**
 * The request a failure left without an answer, or `null` where the server answered or the failure
 * names no request. What the reader is told depends on it: a read is simply asked again, a `PUT`, a
 * `PATCH` or a `DELETE` may have been carried out and can be sent once more, and a `POST` sent once
 * more may stand twice.
 *
 * @param error - Any caught error value; `createFetch` of `@simplix-react/contract` rejects with such a one (`NoAnswerError`).
 */
export function unansweredRequest(error: unknown): UnansweredRequest | null {
  if (!(error instanceof TypeError) || getHttpStatus(error) !== null) return null;
  const { path, method, timedOut } = error as Partial<UnansweredRequest>;
  return typeof path === "string" && typeof method === "string" ? { path, method: method.toUpperCase(), timedOut: timedOut === true } : null;
}

/**
 * Classify an error into a structured {@link ServerErrorEvent}.
 *
 * @remarks
 * Classification logic:
 * - `TypeError` without status → `"network"`.
 * - 401/403 → `"auth"`.
 * - 5xx → `"server"`.
 * - 4xx with validation errors → `"validation"`.
 * - 4xx without validation errors → `"client"`.
 * - Everything else → `"unknown"`.
 *
 * @param error - Any caught error value.
 * @returns A structured {@link ServerErrorEvent} with category, status, message, and validation errors.
 *
 * @example
 * ```ts
 * const event = classifyError(err);
 * if (event.category === "validation") {
 *   setFieldErrors(event.validationErrors);
 * }
 * ```
 */
export function classifyError(error: unknown): ServerErrorEvent {
  const status = getHttpStatus(error);
  const message = getErrorMessage(error);
  const errorCode = getErrorCode(error);
  const validationErrors = getValidationErrors(error) ?? undefined;

  // Network error: TypeError with no status
  if (error instanceof TypeError && status === null) {
    return {
      category: "network",
      message,
      errorCode: errorCode ?? undefined,
      raw: error,
    };
  }

  if (status !== null) {
    // Auth
    if (status === 401 || status === 403) {
      return {
        category: "auth",
        status,
        message,
        errorCode: errorCode ?? undefined,
        raw: error,
      };
    }

    // Server
    if (status >= 500) {
      return {
        category: "server",
        status,
        message,
        errorCode: errorCode ?? undefined,
        raw: error,
      };
    }

    // Validation (400-499 with validation errors)
    if (status >= 400 && status < 500 && validationErrors) {
      return {
        category: "validation",
        status,
        message,
        errorCode: errorCode ?? undefined,
        validationErrors,
        raw: error,
      };
    }

    // Client (400-499 without validation errors)
    if (status >= 400 && status < 500) {
      return {
        category: "client",
        status,
        message,
        errorCode: errorCode ?? undefined,
        raw: error,
      };
    }
  }

  return {
    category: "unknown",
    status: status ?? undefined,
    message,
    errorCode: errorCode ?? undefined,
    validationErrors,
    raw: error,
  };
}

/**
 * Create a React Query `onError` handler that routes errors to category-specific callbacks.
 *
 * @remarks
 * Uses {@link classifyError} internally, then dispatches to the matching
 * `on*Error` callback. Designed for use with `useMutation({ onError })`.
 *
 * @param config - Map of category-specific error handlers. All callbacks are optional.
 * @returns An `onError` function compatible with React Query mutation options.
 *
 * @example
 * ```ts
 * const onError = createMutationErrorHandler({
 *   onValidationError: (e) => setFieldErrors(e.validationErrors),
 *   onAuthError: () => router.push("/login"),
 *   onServerError: (e) => toast.error(e.message),
 * });
 *
 * useMutation({ mutationFn: createPet, onError });
 * ```
 */
export function createMutationErrorHandler(config: {
  onValidationError?: (event: ServerErrorEvent) => void;
  onAuthError?: (event: ServerErrorEvent) => void;
  onClientError?: (event: ServerErrorEvent) => void;
  onServerError?: (event: ServerErrorEvent) => void;
  onNetworkError?: (event: ServerErrorEvent) => void;
  onUnknownError?: (event: ServerErrorEvent) => void;
}): (error: Error, variables?: unknown, context?: unknown) => void {
  return (error: Error) => {
    const event = classifyError(error);

    switch (event.category) {
      case "validation":
        config.onValidationError?.(event);
        break;
      case "auth":
        config.onAuthError?.(event);
        break;
      case "client":
        config.onClientError?.(event);
        break;
      case "server":
        config.onServerError?.(event);
        break;
      case "network":
        config.onNetworkError?.(event);
        break;
      case "unknown":
        config.onUnknownError?.(event);
        break;
    }
  };
}
