import { useEffect, useState } from 'react'
import { useTranslation } from '@simplix-react/i18n/react'
import { MediaEmbed } from '../../../base/display/media-embed'
import { ActionBar } from '../../../crud/shared/action-bar'
import { slotAttributes } from '../../../design/slot-style'
import { useFlatUIComponents } from '../../../provider/ui-provider'
import { pickedFileViewerNoteStyle } from './picked-file-viewer.style'

/** How a browser shows a picked file beside an image: a PDF in a frame, a video in a player; `undefined` for any other. */
export function pickedFileKind(file: File | undefined): 'frame' | 'video' | undefined {
  if (file?.type === 'application/pdf') return 'frame'
  return file?.type.startsWith('video/') ? 'video' : undefined
}

export interface PickedFileViewerProps {
  /** The reader's own copy of the file, or `null` while the viewer is closed. */
  file: File | null
  onClose: () => void
}

/**
 * A PDF or a video the reader picked and has not saved yet, shown from the reader's own copy: the
 * server is asked for nothing, and the copy's address is released when the viewer closes.
 */
export function PickedFileViewer({ file, onClose }: PickedFileViewerProps) {
  const { t } = useTranslation('simplix/ui')
  const { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } = useFlatUIComponents()

  return (
    <Dialog open={file !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[90vw] sm:max-w-4xl">
        <DialogHeader className="min-w-0">
          <DialogTitle className="min-w-0 break-words">{file?.name}</DialogTitle>
        </DialogHeader>
        {file && <PickedFile file={file} />}
        <DialogFooter>
          <ActionBar exit={{ label: t('file.viewer.close'), onClick: onClose }} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PickedFile({ file }: { file: File }) {
  const { t } = useTranslation('simplix/ui')
  const [url, setUrl] = useState<string | null>(null)
  // A file named a video may hold a codec this browser has none for.
  const [unplayable, setUnplayable] = useState(false)

  useEffect(() => {
    const made = URL.createObjectURL(file)
    setUrl(made)
    setUnplayable(false)
    return () => URL.revokeObjectURL(made)
  }, [file])

  const kind = pickedFileKind(file)
  if (unplayable || !kind) return <p {...slotAttributes(pickedFileViewerNoteStyle, {})}>{t('file.viewer.notShown')}</p>
  return url ? <MediaEmbed kind={kind} src={url} title={file.name} height={kind === 'frame' ? '70vh' : undefined} className={kind === 'video' ? 'max-h-[70vh]' : undefined} onError={() => setUnplayable(true)} /> : null
}
