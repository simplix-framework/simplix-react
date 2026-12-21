import type { ReactNode } from 'react'
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { useTranslation } from '@simplix-react/i18n/react'
import { slotAttributes } from '../../../design/slot-style'
import { DragHandleCell } from '../../../crud/reorder/drag-handle'
import { UploadProgressBar } from '../atoms/upload-progress-bar'
import type { AttachmentStatus } from '../types'
import {
  fileListItemActionsStyle,
  fileListItemBodyStyle,
  fileListItemCaptionStyle,
  fileListItemDescriptionStyle,
  fileListItemErrorIconStyle,
  fileListItemErrorMessageStyle,
  fileListItemErrorStyle,
  fileListItemFactsStyle,
  fileListItemNameStyle,
  fileListItemRowStyle,
  fileListItemSpinStyle,
  fileListItemStyle,
} from './file-list-item.style'

export interface FileListItemProps {
  name: string
  sizeLabel?: string
  /** The file's description, after its facts on the same line with the whole text as its title; none draws nothing. */
  description?: string
  status: AttachmentStatus
  progress?: number
  errorMessage?: string
  /** Icon or thumbnail slot, rendered as the second column. */
  iconSlot: ReactNode
  /** Action buttons slot, rendered at the end of the row. */
  actions?: ReactNode
  dragListeners?: DraggableSyntheticListeners
  dragAttributes?: DraggableAttributes
  isDragging?: boolean
  /** Hide the drag handle (e.g. image single-active row where reorder lives on the thumb strip). */
  hideHandle?: boolean
}

/**
 * File/image list row atom: the file's mark, its name over one line of facts and description, and its actions.
 * The row is as tall with a description as without one.
 * Status-branching display: an upload turns a mark beside the name and moves a bar along the row's lower edge, in the
 * upload colour; a failed one takes the destructive tone and shows the error panel.
 *
 * Carries className="group" for file-thumbnail hover-star cooperation (plan §5.5-3).
 * DragHandleCell reused from crud/reorder (DEC-5).
 *
 * UD-6: per-item error messages appear inside the row body, not in FieldWrapper.
 */
export function FileListItem({
  name,
  sizeLabel,
  description,
  status,
  progress = 0,
  errorMessage,
  iconSlot,
  actions,
  dragListeners,
  dragAttributes,
  isDragging,
  hideHandle,
}: FileListItemProps) {
  const { t } = useTranslation('simplix/ui')
  const busy = status === 'uploading' || status === 'pending'
  const failed = status === 'error'
  const caption = busy ? t('file.status.uploading') : failed ? t('file.status.failed') : sizeLabel

  return (
    <div
      data-status={status}
      className="group flex flex-col"
      {...slotAttributes(fileListItemStyle, {
        tone: failed ? 'error' : 'default',
        dragging: isDragging,
      })}
    >
      {/* Main row: the mark, the name over its facts, then the state mark and the actions */}
      <div className="flex items-center" {...slotAttributes(fileListItemRowStyle, {})}>
        {!hideHandle && (
          <DragHandleCell
            disabled={status !== 'completed'}
            disabledLabel={t('file.handle.reorderDisabled')}
            listeners={dragListeners}
            attributes={dragAttributes}
          />
        )}

        {/* Icon / thumbnail */}
        <div className="shrink-0">{iconSlot}</div>

        <div className="flex min-w-0 flex-1 flex-col" {...slotAttributes(fileListItemBodyStyle, {})}>
          <span className="min-w-0 truncate" title={name} {...slotAttributes(fileListItemNameStyle, {})}>{name}</span>
          {(caption || description) && (
            <div className="flex min-w-0 items-center" {...slotAttributes(fileListItemFactsStyle, {})}>
              {caption && (
                <span
                  className={description ? "shrink-0" : "min-w-0 truncate"}
                  aria-live={busy || failed ? 'polite' : undefined}
                  {...slotAttributes(fileListItemCaptionStyle, { tone: failed ? 'failed' : busy ? 'upload' : 'muted' })}
                >
                  {caption}
                </span>
              )}
              {caption && description && <span className="shrink-0" aria-hidden="true">·</span>}
              {description && (
                <span className="min-w-0 truncate" title={description} {...slotAttributes(fileListItemDescriptionStyle, {})}>
                  {description}
                </span>
              )}
            </div>
          )}
        </div>

        {busy && <UploadProgressBar value={progress} label={t('file.status.uploading')} />}
        {busy && <LoaderCircle aria-hidden="true" {...slotAttributes(fileListItemSpinStyle, {})} />}

        {/* Actions */}
        {actions && (
          <div className="inline-flex shrink-0" {...slotAttributes(fileListItemActionsStyle, {})}>{actions}</div>
        )}
      </div>

      {/* Error expansion: per-item error body (UD-6) */}
      {failed && errorMessage && (
        <div className="flex items-center" {...slotAttributes(fileListItemErrorStyle, {})}>
          <TriangleAlert size={12} className="shrink-0" aria-hidden="true" {...slotAttributes(fileListItemErrorIconStyle, {})} />
          <span {...slotAttributes(fileListItemErrorMessageStyle, {})}>{errorMessage}</span>
        </div>
      )}
    </div>
  )
}
