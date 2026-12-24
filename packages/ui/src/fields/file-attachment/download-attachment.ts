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
 *
 * Answers whether an address was handed to the browser: false when the fetcher
 * failed or there is no address. A failed fetcher is not made up for with the
 * public `url`, which answers an error page for a file kept private.
 */
export async function downloadAttachment({
  attachmentId,
  fileName,
  url,
  fetchBlobUrl,
  fetchDownloadUrl,
}: DownloadAttachmentOptions): Promise<boolean> {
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
    return false
  }

  if (!href) return false

  saveHref(href, name)
  if (isObjectUrl) URL.revokeObjectURL(href)
  return true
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

/**
 * Whether the browser would leave the page for the address: it ignores `download` on another
 * origin and opens the address where the link stands. A `blob:` or `data:` address is saved.
 */
function leavesThePage(href: string): boolean {
  try {
    const { protocol, origin } = new URL(href, window.location.href)
    return protocol.startsWith('http') && origin !== window.location.origin
  } catch {
    return false
  }
}

function saveHref(href: string, name: string): void {
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.download = name
  // A page with a form half written is never given up for a file: an address of another origin
  // opens beside it, where the browser saves it or shows it as the server says.
  if (leavesThePage(href)) anchor.target = '_blank'
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}
