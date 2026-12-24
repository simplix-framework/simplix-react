import { savedFileName } from './file-name'

/**
 * The largest public file of another origin that is read into the page before it is saved: 50 MB,
 * which holds every picture and document a form takes. A larger one is handed to the browser.
 */
export const PUBLIC_READ_MAX_BYTES = 50 * 1024 * 1024

/**
 * How long a storage of another origin may take to begin its answer. A tab is opened only while the
 * reader's press still counts, about five seconds, so the wait ends before that.
 */
const PUBLIC_ANSWER_WAIT_MS = 3000

export interface DownloadAttachmentOptions {
  /** Server attachment id (used with fetchDownloadUrl and fetchBlobUrl). */
  attachmentId?: string
  /** Filename to save as. Falls back to "download". */
  fileName?: string
  /** Public direct URL, used only when no authenticated fetcher is available. */
  url?: string
  /** The file's size in bytes, where it is known: a public file over the limit is not read first. */
  fileSize?: number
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
 * A browser ignores that name for an address of another origin, so a public file
 * there is read first and saved from the page, up to {@link PUBLIC_READ_MAX_BYTES}.
 * Where the storage refuses the read (its CORS rules, the page's `connect-src`),
 * the file is larger or no answer begins, the address opens in a tab of its own.
 *
 * Answers whether a file or an address was handed to the browser: false when the fetcher
 * failed, there is no address, or a tab would no longer open. A failed fetcher is not made up for with the
 * public `url`, which answers an error page for a file kept private.
 */
export async function downloadAttachment({
  attachmentId,
  fileName,
  fileSize,
  url,
  fetchBlobUrl,
  fetchDownloadUrl,
}: DownloadAttachmentOptions): Promise<boolean> {
  const name = fileName ?? 'download'
  let href: string | undefined
  let isObjectUrl = false
  let isPublic = false

  try {
    if (fetchDownloadUrl && attachmentId) {
      href = await fetchDownloadUrl(attachmentId)
    } else if (fetchBlobUrl && attachmentId) {
      href = await fetchBlobUrl(attachmentId)
      isObjectUrl = true
    } else if (url) {
      href = url
      isPublic = true
    }
  } catch {
    return false
  }

  if (!href) return false

  if (isPublic && leavesThePage(href)) {
    const blob = await readPublicFile(href, fileSize)
    if (blob) {
      saveBlob(blob, savedFileName(blob, fileName))
      return true
    }
    // Past the press a browser blocks the tab in silence, which would read as a dead button.
    if (navigator.userActivation?.isActive === false) return false
  }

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

/**
 * The bytes of a public file of another origin, or `undefined` where they are not to be had. The
 * browser's cache is passed by: the picture a page drew is kept there without the storage's CORS
 * answer, and a read of it is refused.
 */
async function readPublicFile(href: string, fileSize: number | undefined): Promise<Blob | undefined> {
  if (fileSize !== undefined && fileSize > PUBLIC_READ_MAX_BYTES) return undefined
  const control = new AbortController()
  const wait = setTimeout(() => control.abort(), PUBLIC_ANSWER_WAIT_MS)
  try {
    const response = await fetch(href, { credentials: 'omit', cache: 'no-store', signal: control.signal })
    clearTimeout(wait)
    const bytes = response.ok ? await bytesWithin(response, PUBLIC_READ_MAX_BYTES) : undefined
    if (!bytes) control.abort()
    return bytes
  } catch {
    return undefined
  } finally {
    clearTimeout(wait)
  }
}

/** The bytes of an answer while they stay within `limit`, counted as they arrive: a length may be left out. */
async function bytesWithin(response: Response, limit: number): Promise<Blob | undefined> {
  if (Number(response.headers.get('content-length')) > limit) return undefined
  const type = response.headers.get('content-type') ?? ''
  const reader = response.body?.getReader()
  if (!reader) return response.blob()
  const parts: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return new Blob(parts, { type })
    size += value.byteLength
    if (size > limit) return undefined
    parts.push(value)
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
