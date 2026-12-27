import { useTranslation } from '@simplix-react/i18n/react'
import { slotAttributes } from '../../../design/slot-style'
import { useFlatUIComponents } from '../../../provider/ui-provider'
import type { FileAttachmentItem } from '../types'
import { heldRemovalStyle } from './held-removals.style'

export interface HeldRemovalsProps {
  items: readonly FileAttachmentItem[]
  /** Whether the field has room for a file that is put back. */
  canRestore: boolean
  disabled?: boolean
  onRestore: (localId: string) => void
}

/**
 * The stored files a field with `deleteOnSave` dropped: each is said to be deleted by the form's
 * save, and is put back from the same line. A field without room (another file was picked in the
 * place) offers no way back until that file is gone.
 */
export function HeldRemovals({ items, canRestore, disabled, onRestore }: HeldRemovalsProps) {
  const { t } = useTranslation('simplix/ui')
  const { Button } = useFlatUIComponents()

  if (items.length === 0) return null
  return (
    <div role="status" className="flex flex-col">
      {items.map((item) => (
        <div key={item.localId} className="flex flex-wrap items-center" {...slotAttributes(heldRemovalStyle, {})}>
          <span className="min-w-0 break-words">
            {t('file.held.message', { fileName: item.attachment?.originalName ?? t('file.unknownFile') })}
          </span>
          {canRestore && !disabled && (
            <Button type="button" variant="outline" size="xs" onClick={() => onRestore(item.localId)}>
              {t('file.held.restore')}
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}
