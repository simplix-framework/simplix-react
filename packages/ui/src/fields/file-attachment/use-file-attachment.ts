import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getHttpStatus, serverMessage } from '@simplix-react/api'
import { useTranslation } from '@simplix-react/i18n/react'
import { formatBytes } from '../../utils/format-bytes'
import { generateLocalId } from '../../utils/local-id'
import {
  DEFAULT_MAX_FILES,
  resolveMaxFileSize,
} from './types'
import { takenTypes } from './taken-types'
import type {
  AttachmentDescriptionUpdate,
  AttachmentOrderUpdate,
  AttachmentRecord,
  AttachmentStatus,
  FileAttachmentItem,
  FileFieldApi,
  FileFieldConfig,
  UseFileAttachmentReturn,
  ValidationErrorType,
} from './types'

// ── Pure helpers ───────────────────────────────────────────────────────────────

/**
 * Routes 401/403 errors to onAuthError; re-throws everything else (R2-5/R2-6).
 * NEW helper — no matilo equivalent (matilo calls axios directly).
 */
function handleApiError(error: unknown, onAuthError?: (e: unknown) => void): void {
  const status =
    typeof error === 'object' && error !== null && 'response' in error
      ? (error as { response?: { status?: number } }).response?.status
      : undefined
  if (status === 401 || status === 403) {
    if (onAuthError) onAuthError(error)
    else console.warn('[FileField] Auth error (401/403). Provide an onAuthError prop.')
    return
  }
  throw error
}

/** The statuses by which a server says that it does not take the file it was sent. */
const FILE_REFUSED_STATUSES = new Set([400, 413, 415, 422])

/** Whether a failed upload is an answer about the file itself, which the same file gets again. */
function isFileRefused(error: unknown): boolean {
  const status = getHttpStatus(error)
  return status !== null && FILE_REFUSED_STATUSES.has(status)
}

/**
 * What a failed upload says under its file: the server's own sentence where its answer carried one. An error
 * without a status met no answer, so the row says that the file is not what is wrong and how it is sent again.
 */
function uploadFailure(error: unknown, t: (key: string) => string): string {
  const unanswered = error instanceof Error && getHttpStatus(error) === null
  return serverMessage(error) ?? t(unanswered ? 'file.uploadUnreached' : 'file.uploadFailed')
}

/** Image classification used for preview creation and section sorting (UD-8). */
function isImageMime(mimeType: string | undefined): boolean {
  return !!mimeType?.startsWith('image/')
}

/**
 * Pure file validator — port of matilo use-attachment-upload.ts:73-118.
 * Returns the first violation, or null when the file is acceptable.
 */
function validateFile(
  file: File,
  config: FileFieldConfig,
  currentCount: number,
): ValidationErrorType | null {
  const maxSize = resolveMaxFileSize(config)
  // Default to 10 when the host provides no count limit (issue 8: display + validation share the default).
  const maxAttachments =
    typeof config.maxAttachments === 'number' ? config.maxAttachments : DEFAULT_MAX_FILES

  if (currentCount >= maxAttachments) {
    return { type: 'maxAttachments', max: maxAttachments }
  }
  if (file.size > maxSize) {
    return { type: 'maxFileSize', maxMB: Math.round(maxSize / (1024 * 1024)) }
  }
  if (config.allowedExtensions && config.allowedExtensions.length > 0) {
    const parts = file.name.split('.')
    const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ''
    if (!config.allowedExtensions.map((e) => e.toLowerCase()).includes(ext)) {
      return { type: 'extension', ext }
    }
  }
  if (config.allowedMimeTypes && config.allowedMimeTypes.length > 0) {
    const matched = config.allowedMimeTypes.some((pattern) =>
      pattern.endsWith('/*')
        ? file.type.startsWith(pattern.slice(0, -1))
        : file.type === pattern,
    )
    if (!matched) return { type: 'mimeType', mimeType: file.type }
  }
  return null
}

// ── Hook interface ─────────────────────────────────────────────────────────────

export interface UseFileAttachmentOptions {
  /** Seed for internal state (DEC-1/UD-8). Hook does NOT call api.list() on mount. */
  initialAttachments: AttachmentRecord[]
  api: FileFieldApi
  config: FileFieldConfig
  onChange: (value: AttachmentRecord[]) => void
  onAuthError?: (error: unknown) => void
}

// ── Hook ───────────────────────────────────────────────────────────────────────

/**
 * Core state hook for FileField.
 *
 * NOTE (R2-3): NEW abstraction delegating all HTTP to props.api.*. NOT a copy
 * of matilo's inline-axios implementation. Only validateFile is a pure port.
 *
 * Invariants:
 *   DEC-1   — items seeded from initialAttachments; no api.list() on mount.
 *   R2-1/UD-2 — setRepresentative calls api.list() after success to re-sync.
 *   R2-2    — reorderItems uses optimistic splice + rollback on failure.
 *   UD-8    — image/file split via mimeType.startsWith('image/').
 */
export function useFileAttachment(options: UseFileAttachmentOptions): UseFileAttachmentReturn {
  const { initialAttachments, api, config, onChange, onAuthError } = options
  const { t } = useTranslation('simplix/ui')

  // ── State ──────────────────────────────────────────────────────────────────

  const [items, setItems] = useState<FileAttachmentItem[]>(() =>
    initialAttachments.map((attachment) => ({
      localId: attachment.attachmentId ?? generateLocalId(),
      attachment,
      progress: 100,
      status: 'completed' as AttachmentStatus,
    })),
  )
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  // The stored files a field with deleteOnSave dropped, each with the place it stood in.
  const [held, setHeld] = useState<{ item: FileAttachmentItem; index: number }[]>([])

  // In-flight upload abort controllers, keyed by item localId. Aborting on remove/cancel
  // stops the HTTP request so no ACTIVE orphan is created — the backend treats the
  // incomplete upload as a cleanable UPLOADING orphan (daily orphan-cleanup scheduler).
  const uploadControllers = useRef<Map<string, AbortController>>(new Map())

  // ── Derived state ──────────────────────────────────────────────────────────

  const isUploading = useMemo(() => items.some((i) => i.status === 'uploading'), [items])
  const completedCount = useMemo(() => items.filter((i) => i.status === 'completed').length, [items])
  const failedCount = useMemo(() => items.filter((i) => i.status === 'error').length, [items])
  const heldRemovals = useMemo(() => held.map((one) => one.item), [held])

  // ── Effects ────────────────────────────────────────────────────────────────

  // Emit completed-only attachments to onChange (matilo :251-256).
  useEffect(() => {
    onChange(
      items
        .filter((i) => i.status === 'completed' && i.attachment != null)
        .map((i) => i.attachment!),
    )
  }, [items, onChange])

  // Revoke preview object URLs on unmount (matilo :652-661).
  useEffect(() => {
    return () => {
      setItems((current) => {
        current.forEach((i) => { if (i.preview) URL.revokeObjectURL(i.preview) })
        return current
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Method 2: addFiles (matilo :318-398) ──────────────────────────────────

  // `replacing` is the row a new file takes the place of; it counts for nothing against the limit.
  const takeFiles = useCallback(
    async (files: File[], replacing?: FileAttachmentItem): Promise<void> => {
      const standing = items.length - (replacing ? 1 : 0)
      // All-or-nothing on count: if the whole batch would exceed the limit, reject it
      // entirely (upload nothing) so the user re-selects fewer files (no partial fill).
      const maxAttachments =
        typeof config.maxAttachments === 'number' ? config.maxAttachments : DEFAULT_MAX_FILES
      if (standing + files.length > maxAttachments) {
        setValidationErrors([t('file.validation.maxAttachments', { max: maxAttachments })])
        return
      }

      const errors: string[] = []
      // A refusal of a type says again what the field takes, where the field names it.
      const taken = takenTypes(config)
      const withTaken = (message: string) =>
        taken ? `${message} ${t('file.validation.taken', { types: taken })}` : message
      // Running total: all current items (any status) + files accepted so far in this batch.
      let acceptedInBatch = 0
      for (const file of files) {
        const currentCount = standing + acceptedInBatch
        const err = validateFile(file, config, currentCount)
        if (err) {
          const maxSize = resolveMaxFileSize(config)
          let message: string
          switch (err.type) {
            case 'maxAttachments':
              message = t('file.validation.maxAttachments', { max: err.max })
              break
            case 'maxFileSize':
              message = t('file.validation.maxFileSize', { size: formatBytes(maxSize) })
              break
            case 'extension':
              message = config.typeRefusalMessage ?? withTaken(t('file.validation.extensionNotAllowed', { ext: err.ext }))
              break
            case 'mimeType':
              message = config.typeRefusalMessage ?? withTaken(t('file.validation.mimeNotAllowed', { mime: err.mimeType }))
              break
            default:
              message = ''
          }
          errors.push(message)
          continue
        }
        acceptedInBatch++

        const localId = generateLocalId()
        const preview = isImageMime(file.type) ? URL.createObjectURL(file) : undefined
        const controller = new AbortController()
        uploadControllers.current.set(localId, controller)

        if (replacing?.preview) URL.revokeObjectURL(replacing.preview)
        setItems((prev) => [
          ...prev.filter((i) => i.localId !== replacing?.localId),
          { localId, file, preview, progress: 0, status: 'pending' as AttachmentStatus },
        ])
        setItems((prev) =>
          prev.map((i) =>
            i.localId === localId ? { ...i, status: 'uploading' as AttachmentStatus } : i,
          ),
        )

        try {
          const attachment = await api.upload(
            file,
            (progress) => {
              setItems((prev) =>
                prev.map((i) => (i.localId === localId ? { ...i, progress } : i)),
              )
            },
            controller.signal,
          )
          setItems((prev) =>
            prev.map((i) =>
              i.localId === localId
                ? { ...i, attachment, progress: 100, status: 'completed' as AttachmentStatus, error: undefined }
                : i,
            ),
          )
        } catch (error) {
          // Aborted by the user (cancel/remove) — the row is already gone; don't flag an error.
          if (controller.signal.aborted) {
            // no-op
          } else {
            const message = uploadFailure(error, t)
            setItems((prev) =>
              prev.map((i) =>
                i.localId === localId
                  ? { ...i, progress: 0, status: 'error' as AttachmentStatus, error: message, refused: isFileRefused(error) }
                  : i,
              ),
            )
            try { handleApiError(error, onAuthError) } catch { /* reflected in item state */ }
          }
        } finally {
          uploadControllers.current.delete(localId)
        }
      }
      // Dedupe identical messages (e.g. one "max N files" per rejected overflow file).
      setValidationErrors([...new Set(errors)])
    },
    [api, config, items, onAuthError, t],
  )

  const addFiles = useCallback((files: File[]) => takeFiles(files), [takeFiles])

  const replaceFile = useCallback(
    async (localId: string, file: File): Promise<void> => {
      const item = items.find((i) => i.localId === localId)
      if (item?.status === 'error') await takeFiles([file], item)
    },
    [items, takeFiles],
  )

  // ── Method 3: removeItem (matilo :403-436) ────────────────────────────────

  const removeItem = useCallback(
    async (localId: string): Promise<void> => {
      // Abort an in-flight upload for this row so the backend never finalizes it as ACTIVE
      // (the incomplete upload becomes a cleanable UPLOADING orphan instead).
      const controller = uploadControllers.current.get(localId)
      if (controller) {
        controller.abort()
        uploadControllers.current.delete(localId)
      }
      // Always remove from UI via the functional updater — never gate on a closure lookup
      // (a stale `items` could early-return and leave an in-flight upload row stuck). The
      // closure lookup below is best-effort cleanup metadata only.
      const item = items.find((i) => i.localId === localId)
      if (item?.preview) URL.revokeObjectURL(item.preview)
      setItems((prev) => prev.filter((i) => i.localId !== localId))
      // With deleteOnSave a stored item (no uploaded File) is only dropped from the value;
      // the server removes it when the record is saved.
      const deferred = config.deleteOnSave === true && !item?.file
      if (deferred && item) setHeld((prev) => [...prev, { item, index: items.indexOf(item) }])
      if (!deferred && item?.attachment?.attachmentId) {
        try {
          await api.delete(item.attachment.attachmentId)
        } catch (error) {
          // Item already removed from UI (matilo :426-429); only handle auth errors.
          try { handleApiError(error, onAuthError) } catch { /* swallowed */ }
        }
      }
    },
    [api, config.deleteOnSave, items, onAuthError],
  )

  const canRestore =
    items.length < (typeof config.maxAttachments === 'number' ? config.maxAttachments : DEFAULT_MAX_FILES)

  const restoreItem = useCallback(
    (localId: string): void => {
      const back = held.find((one) => one.item.localId === localId)
      if (!back || !canRestore) return
      setHeld((prev) => prev.filter((one) => one.item.localId !== localId))
      setItems((prev) => [...prev.slice(0, back.index), back.item, ...prev.slice(back.index)])
    },
    [canRestore, held],
  )

  // ── Method 4: retryUpload (matilo :546-588) ───────────────────────────────

  const retryUpload = useCallback(
    async (localId: string): Promise<void> => {
      const item = items.find((i) => i.localId === localId)
      if (!item || item.status !== 'error' || !item.file) return

      setItems((prev) =>
        prev.map((i) =>
          i.localId === localId
            ? { ...i, status: 'uploading' as AttachmentStatus, progress: 0, error: undefined, refused: undefined }
            : i,
        ),
      )
      try {
        const attachment = await api.upload(item.file, (progress) => {
          setItems((prev) => prev.map((i) => (i.localId === localId ? { ...i, progress } : i)))
        })
        setItems((prev) =>
          prev.map((i) =>
            i.localId === localId
              ? { ...i, attachment, progress: 100, status: 'completed' as AttachmentStatus, error: undefined }
              : i,
          ),
        )
      } catch (error) {
        const message = uploadFailure(error, t)
        setItems((prev) =>
          prev.map((i) =>
            i.localId === localId
              ? { ...i, progress: 0, status: 'error' as AttachmentStatus, error: message, refused: isFileRefused(error) }
              : i,
          ),
        )
        try { handleApiError(error, onAuthError) } catch { /* reflected in item state */ }
      }
    },
    [api, items, onAuthError, t],
  )

  // ── Method 5: reorderItems (matilo :484-541) — R2-2 ─────────────────────

  const reorderItems = useCallback(
    async (fromIndex: number, toIndex: number): Promise<void> => {
      if (fromIndex === toIndex) return
      const snapshot = [...items]
      const reordered = [...items]
      const [moved] = reordered.splice(fromIndex, 1)
      reordered.splice(toIndex, 0, moved)
      setItems(reordered)
      if (!api.reorder) return

      const orders: AttachmentOrderUpdate[] = reordered
        .filter((i) => i.status === 'completed' && i.attachment?.attachmentId)
        .map((i, idx) => ({ attachmentId: i.attachment!.attachmentId!, sortOrder: idx }))

      try {
        await api.reorder(orders)
      } catch (error) {
        setItems(snapshot) // rollback (matilo :530-537)
        try { handleApiError(error, onAuthError) } catch { /* snapshot restored */ }
      }
    },
    [api, items, onAuthError],
  )

  // ── Method 6: updateDescription (matilo :441-479) ────────────────────────

  const updateDescription = useCallback(
    async (localId: string, dto: AttachmentDescriptionUpdate): Promise<void> => {
      // A field whose changes the form's save delivers holds the description in its value, with
      // the file it describes; the save carries it and a form left unsaved drops it.
      if (config.deleteOnSave === true) {
        setItems((prev) =>
          prev.map((i) =>
            i.localId === localId && i.attachment ? { ...i, attachment: { ...i.attachment, ...dto } } : i,
          ),
        )
        return
      }
      if (!api.updateDescription) return
      const item = items.find((i) => i.localId === localId)
      if (!item?.attachment?.attachmentId) return
      try {
        const updated = await api.updateDescription(item.attachment.attachmentId, dto)
        setItems((prev) =>
          prev.map((i) => (i.localId === localId ? { ...i, attachment: updated } : i)),
        )
      } catch (error) {
        // The caller learns of every refusal, a refused session included, so its dialog does
        // not close over a description that was not saved.
        try { handleApiError(error, onAuthError) } catch { /* rethrown below */ }
        throw error
      }
    },
    [api, config.deleteOnSave, items, onAuthError],
  )

  // ── Method 7: setRepresentative (matilo :623-650) — UD-2/R2-1 ───────────

  const setRepresentative = useCallback(
    async (localId: string): Promise<void> => {
      // Toggle semantics: clicking the current representative clears it (deselect → none).
      // A field may legitimately have no representative; consumers fall back to the first item.
      const target = items.find((i) => i.localId === localId)
      const willUnset = target?.attachment?.representative === true

      // Optimistic local toggle, visible immediately regardless of api support.
      setItems((prev) =>
        prev.map((i) => {
          if (!i.attachment) return i
          return {
            ...i,
            attachment: {
              ...i.attachment,
              representative: willUnset ? false : i.localId === localId,
            },
          }
        }),
      )

      if (!api.setRepresentative) return
      if (!target?.attachment?.attachmentId) return

      try {
        // One endpoint handles both directions: pass the desired state — set when selecting,
        // clear when deselecting (toggling the current representative off).
        await api.setRepresentative(target.attachment.attachmentId, !willUnset)
        // ★ UD-2 re-sync: rebuild items from authoritative server list (set + unset).
        // Prevents representative-duplication regression (R2-1).
        // A file taken out until the save still stands in that list and stays out of the field.
        const out = new Set(held.map((one) => one.item.attachment?.attachmentId))
        const refreshed = await api.list()
        setItems(
          refreshed.filter((attachment) => !out.has(attachment.attachmentId)).map((attachment) => ({
            localId: attachment.attachmentId ?? generateLocalId(),
            attachment,
            progress: 100,
            status: 'completed' as AttachmentStatus,
          })),
        )
      } catch (error) {
        handleApiError(error, onAuthError)
      }
    },
    [api, held, items, onAuthError],
  )

  // ── Method 8: getImageItems (matilo :593-602) — UD-8 ────────────────────

  const getImageItems = useCallback((): FileAttachmentItem[] => {
    return items.filter((i) =>
      i.file ? isImageMime(i.file.type) : isImageMime(i.attachment?.mimeType),
    )
  }, [items])

  // ── Method 9: getFileItems (matilo :607-616) — UD-8 ─────────────────────

  const getFileItems = useCallback((): FileAttachmentItem[] => {
    return items.filter((i) =>
      i.file ? !isImageMime(i.file.type) : !isImageMime(i.attachment?.mimeType),
    )
  }, [items])

  // ── Return ─────────────────────────────────────────────────────────────────

  return {
    items,
    isUploading,
    completedCount,
    failedCount,
    validationErrors,
    addFiles,
    removeItem,
    replaceFile,
    heldRemovals,
    canRestore,
    restoreItem,
    retryUpload,
    reorderItems,
    updateDescription,
    setRepresentative,
    getImageItems,
    getFileItems,
  }
}
