import { formatBytes } from '../../utils/format-bytes'

/** The sentence a row says while its file is on its way, as a key of the `ui` catalog and its values. */
export interface UploadCaption {
  key: 'file.status.uploading' | 'file.status.uploadingPercent' | 'file.status.uploadingProgress'
  values?: {
    /** The share sent, in whole percent: never 100 before the transport reports the last byte. */
    percent: number
    /** What was sent, as a number in the unit of `total` (`3.4`). */
    sent?: string
    /** The file's whole size, as the row of a stored file writes it (`8 MB`). */
    total?: string
  }
}

const KB = 1024
const MB = 1024 * KB
const GB = 1024 * MB

/**
 * What a file's row says while the file is uploaded, from the progress its bar already holds.
 *
 * A transport that reports progress gives the share and what was sent of the whole
 * (「업로드 중 · 42% · 3.4 / 8 MB」); a file whose size is not known gives the share alone; and a
 * transport that reports nothing until the upload is complete leaves the progress at 0, where the
 * row says only that the file is on its way, as its bar moves without a value.
 *
 * The whole is written as `formatBytes` writes the size of a stored file, so the row reads the same
 * size before and after the upload, and what was sent is counted in that unit and never reads more
 * than it: megabytes and gigabytes to one decimal, smaller units whole.
 *
 * @param progress - The upload's progress, 0 to 100.
 * @param sizeBytes - The file's whole size in bytes, when it is known.
 */
export function uploadCaption(progress: number | undefined, sizeBytes: number | undefined): UploadCaption {
  const share = Math.min(100, Math.max(0, progress ?? 0))
  if (!(share > 0)) return { key: 'file.status.uploading' }
  const percent = Math.floor(share)
  if (sizeBytes == null || !(sizeBytes > 0)) return { key: 'file.status.uploadingPercent', values: { percent } }

  const unit = sizeBytes >= GB ? GB : sizeBytes >= MB ? MB : sizeBytes >= KB ? KB : 1
  const whole = Math.round(sizeBytes / unit)
  const sent = Math.min((sizeBytes * share) / 100 / unit, whole)
  return {
    key: 'file.status.uploadingProgress',
    values: { percent, sent: unit >= MB ? sent.toFixed(1) : String(Math.floor(sent)), total: formatBytes(sizeBytes) },
  }
}
