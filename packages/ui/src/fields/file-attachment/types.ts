import type { LocaleCode, LocaleConfig } from '@simplix-react/i18n'
import type { CommonFieldProps } from '../../crud/shared/types'

/**
 * Loose base record for an attachment returned by the server.
 * [key: string]: unknown allows free extension fields without casting.
 */
export interface AttachmentRecord {
  attachmentId?: string
  originalName?: string
  fileSize?: number
  mimeType?: string
  url?: string
  thumbnailUrl?: string
  /**
   * Attachment item meta description.
   * NOTE (R3-2): this is NOT the same as CommonFieldProps.description (field help text).
   */
  description?: string
  descriptionI18n?: Record<string, string>
  representative?: boolean
  sortOrder?: number
  width?: number
  height?: number
  [key: string]: unknown
}

/** Payload for a reorder API call — one entry per completed attachment. */
export interface AttachmentOrderUpdate {
  attachmentId: string
  sortOrder: number
}

/** Payload for an updateDescription API call. */
export interface AttachmentDescriptionUpdate {
  description?: string
  descriptionI18n?: Record<string, string>
}

/**
 * API surface the caller must provide.
 * NOTE (R2-3): this is a NEW abstraction — NOT a port of matilo AttachmentApiOperations.
 * Only the caller's implementation calls the actual HTTP layer; the hook calls props.api.*.
 *
 * list() is required (used for setRepresentative re-sync per UD-2/R2-1).
 * reorder / updateDescription / setRepresentative are optional — hook no-ops when absent.
 */
export interface FileFieldApi {
  upload: (
    file: File,
    onProgress?: (progress: number) => void,
    signal?: AbortSignal,
  ) => Promise<AttachmentRecord>
  list: () => Promise<AttachmentRecord[]>
  delete: (attachmentId: string) => Promise<void>
  reorder?: (orders: AttachmentOrderUpdate[]) => Promise<void>
  updateDescription?: (attachmentId: string, dto: AttachmentDescriptionUpdate) => Promise<AttachmentRecord>
  setRepresentative?: (attachmentId: string, representative: boolean) => Promise<void>
  /**
   * Fetches an authenticated object URL for an attachment's bytes.
   * Provide this when the file URL is permission-gated (Bearer auth) so the
   * field can display/download it via blob instead of a direct, unauthenticated
   * <img src>. Pass `{ thumbnail: true }` to fetch a small thumbnail (list rows)
   * instead of the full content (viewer / download). The thumbnail is read from
   * `{base}/{attachmentId}/thumbnail?size=<size>` (128 when `size` is omitted),
   * the content from `{base}/{attachmentId}/download`. When omitted, the field
   * falls back to the record's public `url`.
   */
  fetchBlobUrl?: (
    attachmentId: string,
    opts?: { thumbnail?: boolean; size?: number },
  ) => Promise<string>
  /**
   * Asks the server for the address the browser saves an attachment from, so
   * the file is downloaded by the browser itself instead of being read into
   * memory as a blob. When provided, a download takes it over `fetchBlobUrl`
   * and the record's public `url`; thumbnails and previews do not use it.
   */
  fetchDownloadUrl?: (attachmentId: string) => Promise<string>
}

/**
 * Source descriptor for the standard per-module attachment API.
 *
 * Lets a screen wire FileField/ImageField by passing only the module's
 * attachment address; {@link createFileFieldApi} builds the FileFieldApi against
 * the uniform endpoint shape `{basePath}/{id}/attachment/{group}/{op}`. The
 * field accepts this via its `source` prop as an alternative to a hand-built
 * `api` (which stays the escape hatch for non-conforming backends).
 */
export interface FileFieldSource {
  /** Module attachment base, e.g. `"/api/v1/admin/banner"`. */
  basePath: string
  /** Attachment group/slot, e.g. `"banner"` (server allowlist-validated). */
  group: string
  /** Saved entity id (edit mode). Absent → pre-save `TEMP_<tempEntityId>`. */
  entityId?: string
  /** Stable id scoping pre-save temp uploads before the entity exists. */
  tempEntityId?: string
  /** Mutator strategy name registered by the host (default `"boot"`). */
  strategy?: string
  /**
   * When true and a blob transport is registered, expose `fetchBlobUrl` so the
   * field displays/downloads bytes via the authenticated download/thumbnail
   * endpoints. Omit (default) to rely on the record's public `url`.
   */
  authenticatedBlob?: boolean
  /**
   * Rewrites a record's display `url`/`thumbnailUrl` to a token-free public URL
   * (e.g. public-site logo/favicon served without Bearer auth). Applied to
   * upload / list / updateDescription results; return `undefined` to keep the
   * record's existing url. MUTUALLY EXCLUSIVE with `authenticatedBlob` — when
   * set, `fetchBlobUrl` is NOT exposed (public url takes precedence).
   */
  publicUrlBuilder?: (
    group: string,
    attachmentId: string,
    opts?: { thumbnail?: boolean },
  ) => string | undefined
  /**
   * When true, `upload` sends the file straight to the storage instead of
   * posting it to the server as multipart: it asks `{base}/upload-ticket` for
   * an {@link AttachmentUploadTicket}, sends the file to the ticket's address
   * and confirms with `{base}/{attachmentId}/upload-complete`, which answers
   * the same record the multipart upload answers. Use it for a file too large
   * to pass through the server (a video), on a backend that serves the two
   * endpoints. Omit (default) to keep the multipart `{base}/upload`.
   */
  directUpload?: boolean
  /**
   * When true, a download saves the file from an address the server names
   * instead of fetching it as a blob: the API exposes `fetchDownloadUrl`,
   * which asks `{base}/{attachmentId}/download-ticket` for an
   * {@link AttachmentDownloadTicket} and answers the ticket's address. Use it
   * for a file too large to hold in memory (a video), on a backend whose
   * attachment controller serves the endpoint. Omit (default) to download
   * through `fetchBlobUrl` or the record's public `url`.
   */
  directDownload?: boolean
  /**
   * Called after a successful mutating op (upload / delete / reorder /
   * representative / updateDescription) — e.g. to invalidate host caches. NOT
   * called for read ops (list / fetchBlobUrl).
   */
  onMutated?: () => void
}

/**
 * Permission the server issues for one direct upload
 * ({@link FileFieldSource.directUpload}): where to send the file, and how.
 *
 * The address is a presigned storage URL on another origin, so the file is sent
 * with exactly this method and these headers, and with no auth header.
 */
export interface AttachmentUploadTicket {
  /** Id of the attachment the server reserved for the file. */
  attachmentId: string
  /** Presigned storage address the file is sent to. */
  url: string
  /** HTTP method the storage expects, e.g. `"PUT"`. */
  method: string
  /** Headers the storage expects with the file (they are part of the signature). */
  headers: Record<string, string>
  /** ISO-8601 instant after which the storage refuses the address. */
  expiresAt: string
}

/**
 * Permission the server issues for one direct download
 * ({@link FileFieldSource.directDownload}): where the browser saves the file from.
 *
 * The address is one the browser can open on its own, e.g. a same-origin path
 * the answer's cookie grants for a short time, so it is saved with an
 * `<a download>` and no auth header.
 */
export interface AttachmentDownloadTicket {
  /** Address the browser saves the file from. */
  url: string
}

/** Upload lifecycle state for a single item in the hook's internal list. */
export type AttachmentStatus = 'pending' | 'uploading' | 'completed' | 'error'

/**
 * Internal item model managed by useFileAttachment.
 * Mirrors matilo AttachmentFileItem (types.ts:48-69).
 */
export interface FileAttachmentItem {
  /** Stable client-side key, never sent to server. */
  localId: string
  /** Present for items that haven't been uploaded yet. */
  file?: File
  /** Object URL created pre-upload for image preview; revoked on unmount. */
  preview?: string
  /** Present once the server returns a record (status === 'completed'). */
  attachment?: AttachmentRecord
  /** Upload progress 0-100. */
  progress: number
  status: AttachmentStatus
  /** Human-readable error message when status === 'error'. */
  error?: string
  /**
   * With status === 'error': the server answered that it does not take this file (its size, its type
   * or its content), so sending the same file again ends the same way and the field offers another
   * one in its place. Left unset where the upload did not arrive.
   */
  refused?: boolean
}

/**
 * Component-internal defaults applied when the host provides no config.
 * Single source for both display (dropzone labels) and validation (the hook).
 */
export const DEFAULT_MAX_FILES = 10
export const DEFAULT_MAX_FILE_SIZE = 10 * 1024 * 1024

/** Resolves the effective max file size, falling back to the default when unset or < 1024 (UD-8). */
export function resolveMaxFileSize(config?: { maxFileSize?: number }): number {
  return config?.maxFileSize && config.maxFileSize >= 1024 ? config.maxFileSize : DEFAULT_MAX_FILE_SIZE
}

/** Per-field capacity / MIME constraints. */
export interface FileFieldConfig {
  maxAttachments?: number
  /**
   * Maximum allowed file size in bytes.
   * When unset or < 1024 the hook falls back to 10 MB (UD-8).
   */
  maxFileSize?: number
  /** Allowed file extensions, e.g. ['pdf', 'docx']. Case-insensitive. */
  allowedExtensions?: string[]
  /** Allowed MIME types or wildcards, e.g. ['image/*', 'application/pdf']. */
  allowedMimeTypes?: string[]
  /**
   * The sentence shown when a picked file's extension or MIME type is not allowed, in place of
   * the translated `file.validation.extensionNotAllowed` and `file.validation.mimeNotAllowed`
   * that name the refused value. For a field that takes one kind of file, so the reader is told
   * what it takes, in the words its server refuses with.
   */
  typeRefusalMessage?: string
  /**
   * Defers deleting a stored file until the form is saved (default `false`).
   *
   * When `true`, removing an item that came from the initial value only drops it from the
   * field value and does not call `api.delete`; the server removes files the saved record no
   * longer names. A file uploaded in this form session is still deleted at once, and removing
   * one that is still uploading aborts its upload. A description saved in the description
   * dialog is held the same way: it changes the file's record in the field value and calls no
   * `api.updateDescription`, so the form's save delivers it and a form left unsaved drops it.
   */
  deleteOnSave?: boolean
}

/**
 * Props for the FileField form component.
 * Extends CommonFieldProps (label, error, disabled, layout, size, etc.).
 *
 * NOTE (DEC-1/UD-8): initialAttachments is the SINGLE init path — the hook
 * does NOT call api.list() on mount. Callers pre-fetch and pass the list here.
 */
export interface FileFieldProps extends CommonFieldProps {
  /** Controlled list of completed attachments (server records). */
  value: AttachmentRecord[]
  /** Called whenever the completed attachment list changes. */
  onChange: (value: AttachmentRecord[]) => void
  /** Called when an API call returns 401 or 403 (R2-5/R2-6). */
  onAuthError?: (error: unknown) => void
  /**
   * Called with `true` when a file starts uploading and with `false` when no file is uploading any
   * more. A form uses it to hold its save while an upload is on its way, because the value does not
   * name the file until the upload finishes. When the field unmounts during an upload it is called
   * with `false`, so a held form is released. It is not called for a field that never uploaded.
   */
  onUploadingChange?: (uploading: boolean) => void
  /**
   * Called with the number of files that stand in the field and could not be uploaded, each time the
   * number changes: such a file is not in the value, so a form uses it to hold its save until the reader
   * sent the file again or removed it. A file being sent again is not counted. When the field unmounts
   * over a failed file it is called with `0`. It is not called for a field no upload failed in.
   */
  onFailedCountChange?: (count: number) => void
  /**
   * Called with the number of stored files taken out of a field with `deleteOnSave` that can still be put
   * back, each time the number changes. The way back stands in the field alone, so a form keeps the field
   * mounted while there is one, as over a hidden tab. When the field unmounts over one it is called with `0`.
   */
  onHeldRemovalsChange?: (count: number) => void
  /**
   * Seed for the hook's internal items state (DEC-1/UD-8).
   * Pass the pre-fetched attachment list from the server here.
   * The hook will NOT call api.list() on mount.
   */
  initialAttachments?: AttachmentRecord[]
  /** API implementation provided by the caller. */
  api: FileFieldApi
  /** Capacity / MIME constraints. */
  config?: FileFieldConfig
  /**
   * Supported locale list for the i18n description dialog.
   * When omitted the dialog renders a single plain-text input.
   */
  languages?: LocaleConfig[]
  /**
   * The language the description dialog opens on, the one the form edits in. With
   * `onLanguageChange` it is a controlled pair, as on `I18nTextField`. Omitted, the dialog opens
   * on the first of `languages`. A file's row shows its description in the reader's language
   * first, then in this one (see `shownDescription`).
   */
  selectedLanguage?: LocaleCode
  /** Told when the reader switches the description dialog's language. */
  onLanguageChange?: (language: LocaleCode) => void
}

/** Return value of useFileAttachment. */
export interface UseFileAttachmentReturn {
  items: FileAttachmentItem[]
  /** True while any item is in 'uploading' state. */
  isUploading: boolean
  /** Count of items with status === 'completed'. */
  completedCount: number
  /** Count of items whose upload failed and that still stand in the field. */
  failedCount: number
  /** Validation errors from the last addFiles() call. */
  validationErrors: string[]
  addFiles: (files: File[]) => Promise<void>
  removeItem: (localId: string) => Promise<void>
  /**
   * Uploads another file in the place of one that could not be uploaded. The row stands until the
   * new file passes the field's own check of its size and type.
   */
  replaceFile: (localId: string, file: File) => Promise<void>
  /**
   * The stored files taken out of a field that defers deletion to the save (`deleteOnSave`), in the
   * order they were taken out: the save deletes them, and {@link restoreItem} puts one back.
   */
  heldRemovals: FileAttachmentItem[]
  /** Whether a held removal can be put back: the field holds fewer files than it takes. */
  canRestore: boolean
  /** Puts a stored file of {@link heldRemovals} back where it stood. */
  restoreItem: (localId: string) => void
  retryUpload: (localId: string) => Promise<void>
  reorderItems: (fromIndex: number, toIndex: number) => Promise<void>
  updateDescription: (localId: string, dto: AttachmentDescriptionUpdate) => Promise<void>
  setRepresentative: (localId: string) => Promise<void>
  /** Items whose MIME type starts with 'image/' (UD-8). */
  getImageItems: () => FileAttachmentItem[]
  /** Items whose MIME type does NOT start with 'image/' (UD-8). */
  getFileItems: () => FileAttachmentItem[]
}

/** Discriminated union for validation errors returned by validateFile. */
export type ValidationErrorType =
  | { type: 'maxAttachments'; max: number }
  | { type: 'maxFileSize'; maxMB: number }
  | { type: 'extension'; ext: string }
  | { type: 'mimeType'; mimeType: string }
