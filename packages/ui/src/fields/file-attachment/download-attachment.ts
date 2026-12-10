export interface DownloadAttachmentOptions {
  /** Server attachment id (used with fetchDownloadUrl and fetchBlobUrl). */
  attachmentId?: string
  /** Filename to save as. Falls back to "download". */
  fileName?: string
  /** Public direct URL, used only when no authenticated fetcher is available. */
  url?: string
  /** Authenticated blob fetcher (FileFieldApi.fetchBlobUrl). */
  fetchBlobUrl?: (attachmentId: string) => Promise<string>
  /**
   * Fetcher of the address the browser saves the file from
   * (FileFieldApi.fetchDownloadUrl). Taken over fetchBlobUrl and `url`.
   */
  fetchDownloadUrl?: (attachmentId: string) => Promise<string>
}

/**
 * Saves an attachment to disk with its original filename.
 *
 * Prefers the address fetchDownloadUrl answers, which the browser downloads by
 * itself without holding the file in memory; then the authenticated blob path
 * (Bearer-carrying fetchBlobUrl) so gated files download for permitted users;
 * and falls back to the public `url` only when no fetcher is provided. Uses an
 * `<a download>` so the saved name is the real filename, not the storage UUID.
 * Best-effort: silently no-ops on fetch failure.
 */
export async function downloadAttachment({
  attachmentId,
  fileName,
  url,
  fetchBlobUrl,
  fetchDownloadUrl,
}: DownloadAttachmentOptions): Promise<void> {
  const name = fileName ?? 'download'
  let href: string | undefined
  let isObjectUrl = false

  try {
    if (fetchDownloadUrl && attachmentId) {
      href = await fetchDownloadUrl(attachmentId)
    } else if (fetchBlobUrl && attachmentId) {
      href = await fetchBlobUrl(attachmentId)
      isObjectUrl = true
    } else if (url) {
      href = url
    }
  } catch {
    return
  }

  if (!href) return

  saveHref(href, name)
  if (isObjectUrl) URL.revokeObjectURL(href)
}

/**
 * Saves bytes the client already holds (a CSV export, a generated report) to disk under
 * `fileName`, through the same `<a download>` an attachment uses.
 */
export function saveBlob(blob: Blob, fileName: string): void {
  const href = URL.createObjectURL(blob)
  try {
    saveHref(href, fileName)
  } finally {
    URL.revokeObjectURL(href)
  }
}

function saveHref(href: string, name: string): void {
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.download = name
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}
