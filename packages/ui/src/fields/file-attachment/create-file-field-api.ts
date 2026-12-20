import { getHttpStatus, getMutator, statusOnlyMessage } from '@simplix-react/api'
import { getAttachmentTransport } from './attachment-transport'
import type {
  AttachmentDownloadTicket,
  AttachmentRecord,
  AttachmentUploadTicket,
  FileFieldApi,
  FileFieldSource,
} from './types'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

/** Statuses of the 4xx range that ask the caller to try again, so the request was not refused. */
const RETRYABLE_STATUSES = new Set([408, 425, 429])

/** Whether the server refused a request for good: a 4xx other than the ones that ask for a retry. */
function isRefused(error: unknown): boolean {
  const status = getHttpStatus(error)
  return status !== null && status >= 400 && status < 500 && !RETRYABLE_STATUSES.has(status)
}

/**
 * Builds a {@link FileFieldApi} for the standard per-module attachment endpoints.
 *
 * The screen passes only its module attachment address ({@link FileFieldSource});
 * this wires the uniform endpoint shape
 *
 *   {basePath}/{id}/attachment/{group}/{op}
 *
 * where `{id}` is the saved `entityId`, or `TEMP_<tempEntityId>` for a pre-save
 * upload the backend links on create.
 *
 * JSON ops (list/delete/reorder/representative/description) go through the
 * host-registered mutator (default strategy `"boot"`). Upload and blob reads use
 * the host-registered {@link AttachmentTransport} when present — giving real
 * upload progress and authenticated blob bytes — and fall back to the mutator
 * (terminal progress, public `url`) otherwise.
 *
 * With {@link FileFieldSource.directUpload}, `upload` asks
 * `{base}/upload-ticket` for an {@link AttachmentUploadTicket}, sends the file
 * to the ticket's storage address (the transport's `put`, else `fetch`) and
 * confirms with `{base}/{attachmentId}/upload-complete`. Progress stays at 99
 * or below until the confirmation answers. When the transfer or the
 * confirmation fails or is aborted, the reserved attachment is deleted and the
 * error is thrown again; a delete that fails as well does not replace it. A
 * confirmation the server refused with a 4xx other than 408, 425 and 429 sends no
 * delete, because the server has already removed the attachment.
 *
 * With {@link FileFieldSource.directDownload}, the API exposes
 * `fetchDownloadUrl`, which asks `{base}/{attachmentId}/download-ticket` for an
 * {@link AttachmentDownloadTicket} through the mutator and answers the ticket's
 * `url`. It rejects when the ticket carries none.
 */
export function createFileFieldApi(source: FileFieldSource): FileFieldApi {
  const { basePath, group, entityId, tempEntityId, strategy = 'boot', authenticatedBlob, publicUrlBuilder, directUpload, directDownload, onMutated } = source
  const id = entityId ?? `TEMP_${tempEntityId}`
  const base = `${basePath}/${id}/attachment/${group}`
  const transport = getAttachmentTransport()

  const mapRecord = (rec: AttachmentRecord): AttachmentRecord => {
    if (!publicUrlBuilder || !rec.attachmentId) return rec
    const url = publicUrlBuilder(group, rec.attachmentId)
    const thumbnailUrl = publicUrlBuilder(group, rec.attachmentId, { thumbnail: true })
    return {
      ...rec,
      ...(url !== undefined ? { url } : {}),
      ...(thumbnailUrl !== undefined ? { thumbnailUrl } : {}),
    }
  }

  const transfer = async (
    ticket: AttachmentUploadTicket,
    file: File,
    onProgress?: (progress: number) => void,
    signal?: AbortSignal,
  ): Promise<void> => {
    const { url, method, headers } = ticket
    if (transport.put) {
      await transport.put(url, file, {
        method,
        headers,
        onProgress: (percent) => onProgress?.(Math.min(percent, 99)),
        signal,
      })
      return
    }
    const response = await fetch(url, { method, headers, body: file, signal })
    if (!response.ok) {
      throw Object.assign(new Error(statusOnlyMessage(response.status)), { status: response.status })
    }
  }

  const uploadDirect = async (
    file: File,
    onProgress?: (progress: number) => void,
    signal?: AbortSignal,
  ): Promise<AttachmentRecord> => {
    const mutator = getMutator(strategy)
    const ticket = await mutator<AttachmentUploadTicket>(`${base}/upload-ticket`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ fileName: file.name, mimeType: file.type, fileSize: file.size }),
      signal,
    })
    let record: AttachmentRecord
    let completing = false
    try {
      await transfer(ticket, file, onProgress, signal)
      completing = true
      record = await mutator<AttachmentRecord>(`${base}/${ticket.attachmentId}/upload-complete`, {
        method: 'POST',
        signal,
      })
    } catch (error) {
      if (completing && isRefused(error)) throw error
      // The server may have completed the upload before the cancel or the failure reached it, and
      // no row refers to the attachment any more. The delete carries no signal: it must be sent
      // after a cancel too.
      try {
        await mutator(`${base}/${ticket.attachmentId}`, { method: 'DELETE' })
      } catch {
        // The row shows why the upload failed, not why the delete after it did.
      }
      throw error
    }
    onProgress?.(100)
    onMutated?.()
    return mapRecord(record)
  }

  return {
    async upload(file, onProgress, signal) {
      if (directUpload) return uploadDirect(file, onProgress, signal)
      const form = new FormData()
      form.append('file', file)
      if (transport.upload) {
        const record = await transport.upload<AttachmentRecord>(`${base}/upload`, form, { onProgress, signal })
        onMutated?.()
        return mapRecord(record)
      }
      const record = await getMutator(strategy)<AttachmentRecord>(`${base}/upload`, {
        method: 'POST',
        body: form,
        signal,
      })
      onProgress?.(100)
      onMutated?.()
      return mapRecord(record)
    },
    async list() {
      const records = await getMutator(strategy)<AttachmentRecord[]>(`${base}/list`, {
        method: 'GET',
      })
      return Array.isArray(records) ? records.map(mapRecord) : []
    },
    async delete(attachmentId) {
      await getMutator(strategy)(`${base}/${attachmentId}`, { method: 'DELETE' })
      onMutated?.()
    },
    async reorder(orders) {
      await getMutator(strategy)(`${base}/order`, {
        method: 'PATCH',
        headers: JSON_HEADERS,
        body: JSON.stringify({ orders }),
      })
      onMutated?.()
    },
    async setRepresentative(attachmentId, representative) {
      await getMutator(strategy)(
        `${base}/${attachmentId}/representative?representative=${representative}`,
        { method: 'PATCH' },
      )
      onMutated?.()
    },
    async updateDescription(attachmentId, dto) {
      const record = await getMutator(strategy)<AttachmentRecord>(`${base}/${attachmentId}`, {
        method: 'PUT',
        headers: JSON_HEADERS,
        body: JSON.stringify(dto),
      })
      onMutated?.()
      return mapRecord(record)
    },
    ...(authenticatedBlob && transport.fetchBlob && !publicUrlBuilder
      ? {
          async fetchBlobUrl(attachmentId: string, opts?: { thumbnail?: boolean; size?: number }) {
            const url = opts?.thumbnail
              ? `${base}/${attachmentId}/thumbnail?width=${opts.size ?? 128}&height=${opts.size ?? 128}`
              : `${base}/${attachmentId}/download`
            return URL.createObjectURL(await transport.fetchBlob!(url))
          },
        }
      : {}),
    ...(directDownload
      ? {
          async fetchDownloadUrl(attachmentId: string) {
            const ticket = await getMutator(strategy)<AttachmentDownloadTicket>(
              `${base}/${attachmentId}/download-ticket`,
              { method: 'POST' },
            )
            if (typeof ticket?.url !== 'string' || ticket.url === '') {
              throw new Error('Attachment download ticket carries no url')
            }
            return ticket.url
          },
        }
      : {}),
  }
}
