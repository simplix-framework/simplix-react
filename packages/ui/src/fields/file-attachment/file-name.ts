/** The last part of a path, trimmed: a name never carries a folder of the machine it came from. */
function lastPart(name: string): string {
  return name.split(/[\\/]/).pop()!.trim()
}

/** A header is read one byte a character; a server that wrote UTF-8 into it is read as UTF-8. */
function fromHeaderBytes(value: string): string {
  const units = Array.from({ length: value.length }, (_, at) => value.charCodeAt(at))
  if (units.every((unit) => unit < 0x80) || units.some((unit) => unit > 0xff)) return value
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(units))
  } catch {
    return value
  }
}

/**
 * The name a `Content-Disposition` header gives its file, or `undefined` where it gives none.
 *
 * `filename*` is read ahead of `filename` (RFC 6266). A plain `filename` that holds a `?` is no
 * name: it is what a server leaves in the place of a letter the header cannot carry (a Korean name
 * arrives as `????.jpg`), and no file system of Windows takes it.
 */
export function dispositionFileName(header: string | null | undefined): string | undefined {
  if (!header) return undefined
  const extended = /(?:^|;)\s*filename\*\s*=\s*UTF-8'[^']*'([^;\s]+)/i.exec(header)?.[1]
  if (extended) {
    try {
      const name = lastPart(decodeURIComponent(extended))
      if (name) return name
    } catch {
      // Not percent-encoded as it says: the plain name below is read.
    }
  }
  const plain = /(?:^|;)\s*filename\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^;\s]+))/i.exec(header)
  const name = lastPart(fromHeaderBytes((plain?.[1]?.replace(/\\(.)/g, '$1') ?? plain?.[2]) ?? ''))
  return name && !name.includes('?') ? name : undefined
}

/**
 * The bytes of an answer, as a `File` under the name its `Content-Disposition` gives and as a plain
 * `Blob` where it gives none. An attachment transport's `fetchBlob` answers with it, so that a part
 * that was handed no name of the file still saves it under its own.
 *
 * @example
 * ```ts
 * configureAttachmentTransport({
 *   fetchBlob: async (url) => {
 *     const response = await authFetch(url);
 *     if (!response.ok) throw new Error(`The file could not be read: ${response.status}`);
 *     return namedBlobOf(response);
 *   },
 * });
 * ```
 */
export async function namedBlobOf(response: Response): Promise<Blob> {
  const name = dispositionFileName(response.headers.get('content-disposition'))
  const blob = await response.blob()
  return name ? new File([blob], name, { type: blob.type }) : blob
}

/** The endings whose content type is not spelled as the ending is. */
const ENDINGS: Record<string, string> = {
  jpeg: 'jpg',
  'svg+xml': 'svg',
  'x-icon': 'ico',
  'vnd.microsoft.icon': 'ico',
  quicktime: 'mov',
  plain: 'txt',
}

/**
 * The name a file is saved under: the one that is known, else the one the bytes were answered with
 * ({@link namedBlobOf}), else a name of its kind and type (`image.jpg`, `file.pdf`), which reads the
 * same in every language. A translated word is never a file's name.
 */
export function savedFileName(blob: Blob, known?: string | null): string {
  if (known?.trim()) return known
  if (blob instanceof File && blob.name) return blob.name
  const [kind = '', subtype = ''] = (blob.type.split(';')[0] ?? '').trim().toLowerCase().split('/')
  const ending = ENDINGS[subtype] ?? (/^[a-z0-9]{1,5}$/.test(subtype) ? subtype : undefined)
  const stem = kind === 'image' || kind === 'video' || kind === 'audio' ? kind : 'file'
  return ending ? `${stem}.${ending}` : stem
}
