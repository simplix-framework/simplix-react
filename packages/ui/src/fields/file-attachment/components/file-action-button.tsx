import { Download, Eye, SquarePen, Trash2, RotateCw, X } from 'lucide-react'
import { useTranslation } from '@simplix-react/i18n/react'
import { partAttributes } from '../../../design/slot-style'
import { useFlatUIComponents } from '../../../provider/ui-provider'
import { fileActionButtonStyle } from './file-list-item.style'

export type FileActionKind = 'download' | 'edit' | 'delete' | 'preview' | 'retry' | 'cancel'

export interface FileActionButtonProps {
  kind: FileActionKind
  label?: string
  disabled?: boolean
  onClick?: () => void
}

const ACTION_ICON: Record<FileActionKind, React.ElementType> = {
  download: Download,
  edit:     SquarePen,
  delete:   Trash2,
  preview:  Eye,
  retry:    RotateCw,
  cancel:   X,
}

const ACTION_I18N_KEY: Record<FileActionKind, string> = {
  download: 'file.action.download',
  edit:     'file.action.edit',
  delete:   'file.action.delete',
  preview:  'file.action.preview',
  retry:    'file.action.retry',
  cancel:   'file.action.cancel',
}

/**
 * Action button for file list items, drawn as its icon alone in an outlined square.
 * 6 kinds: download, edit, delete, preview, retry, cancel.
 *
 * The name is what a screen reader says and what a pointer resting on the button is shown; the
 * button brings its own tooltip scope, since a field is also drawn where no shell provides one.
 * The retry of a failed upload takes the tone of the failure it answers.
 *
 * ★ UD-7: delete kind does NOT call removeItem directly.
 *   The caller wires onClick to open DeleteConfirmDialog.
 */
export function FileActionButton({ kind, label, disabled, onClick }: FileActionButtonProps) {
  const { Button, TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } = useFlatUIComponents()
  const { t } = useTranslation('simplix/ui')
  const Icon = ACTION_ICON[kind]
  const name = label ?? t(ACTION_I18N_KEY[kind])

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={name}
            disabled={disabled}
            onClick={onClick}
            {...partAttributes(fileActionButtonStyle, { retry: kind === 'retry' })}
          >
            <Icon aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{name}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
