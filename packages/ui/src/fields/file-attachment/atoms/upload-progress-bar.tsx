import { slotAttributes } from '../../../design/slot-style'
import {
  uploadProgressBarFillStyle,
  uploadProgressBarStyle,
  uploadProgressBarTrackStyle,
} from './upload-progress-bar.style'

export interface UploadProgressBarProps {
  /** Progress value 0-100. */
  value: number
  /** What the bar measures, for a reader who cannot see it. */
  label?: string
}

/**
 * Upload progress bar atom, drawn in the upload colour along the lower edge of the nearest
 * positioned ancestor, so the row it belongs to keeps its height while the file is uploaded.
 *
 * A transport that reports progress fills the track to its value. One that reports nothing until
 * the upload is complete leaves the value at 0, and the bar then moves a third of the track across
 * it, so an upload in progress is never drawn as a bar standing still.
 */
export function UploadProgressBar({ value, label }: UploadProgressBarProps) {
  const pct = Math.min(100, Math.max(0, value))
  const known = pct > 0

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={known ? pct : undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      {...slotAttributes(uploadProgressBarStyle, {})}
    >
      <div {...slotAttributes(uploadProgressBarTrackStyle, {})}>
        <div
          style={known ? { width: `${pct}%` } : undefined}
          {...slotAttributes(uploadProgressBarFillStyle, { known })}
        />
      </div>
    </div>
  )
}
