/**
 * Host-registered transport for attachment upload (with real progress),
 * authenticated blob reads and the file transfer of a direct upload.
 *
 * The library stays HTTP-agnostic: the host registers an implementation backed
 * by its own auth stack (e.g. boot-auth's `uploadWithProgress` /
 * `fetchAttachmentBlob`, which carry the bearer token + 401 refresh-retry).
 * When nothing is registered, {@link createFileFieldApi} falls back to the
 * plain mutator (terminal progress, no authenticated blob).
 */
export interface AttachmentTransport {
  /** Multipart upload reporting 0–100 progress; resolves the unwrapped record. */
  upload?: <T = unknown>(
    url: string,
    formData: FormData,
    opts?: { onProgress?: (percent: number) => void; signal?: AbortSignal },
  ) => Promise<T>
  /**
   * Authenticated blob fetch for download/thumbnail bytes. Answer with `namedBlobOf(response)`: the
   * file then carries the name its `Content-Disposition` gives, which a part that holds no facts of
   * the file saves it under.
   */
  fetchBlob?: (url: string) => Promise<Blob>
  /**
   * Sends a file to a presigned storage address for a direct upload
   * (`FileFieldSource.directUpload`), reporting 0–100 progress.
   *
   * The address is on another origin and carries its own signature: send
   * exactly `opts.method` and `opts.headers`, and NO auth header or cookie.
   * Reject when the storage answers outside 2xx, and with an `AbortError` when
   * `opts.signal` aborts. The file row shows an error's `message` only where
   * `serverMessage` (`@simplix-react/api`) reads it as a response's own
   * sentence, and a translated text otherwise. An error for a storage status
   * carries `status` and `statusOnlyMessage(status)` as its message, which the
   * row reads as a refusal (`file.uploadFailed`). An error without a response
   * carries no `status`: the row then says that the connection failed and names
   * the button that sends the file again (`file.uploadUnreached`). When omitted, {@link createFileFieldApi} sends the
   * file with `fetch`, which reports no progress until the upload is complete.
   */
  put?: (
    url: string,
    body: Blob,
    opts: {
      method: string
      headers: Record<string, string>
      onProgress?: (percent: number) => void
      signal?: AbortSignal
    },
  ) => Promise<void>
}

let registered: AttachmentTransport = {}

/** Register the host's attachment transport (call once at app boot). */
export function configureAttachmentTransport(transport: AttachmentTransport): void {
  registered = transport
}

/** The currently registered attachment transport (empty object if unset). */
export function getAttachmentTransport(): AttachmentTransport {
  return registered
}
