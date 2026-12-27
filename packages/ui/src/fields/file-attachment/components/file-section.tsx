import type { ReactNode } from 'react'
import { File, Image } from 'lucide-react'
import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { LocaleConfig } from '@simplix-react/i18n'
import { useTranslation } from '@simplix-react/i18n/react'
import { formatBytes } from '../../../utils/format-bytes'
import { slotAttributes } from '../../../design/slot-style'
import { ReorderContext } from '../../../crud/reorder/reorder-context'
import { FileListItem } from './file-list-item'
import { FileTypeIcon } from '../atoms/file-type-icon'
import { FileThumbnail } from '../atoms/file-thumbnail'
import { FileActionButton } from './file-action-button'
import { pickedFileKind } from './picked-file-viewer'
import { useResolvedImageSrc } from '../use-resolved-image-src'
import { useAttachmentDownload } from '../use-attachment-download'
import { shownDescription } from '../description-language'
import type { FileAttachmentItem } from '../types'
import {
  fileSectionCountStyle,
  fileSectionHeaderStyle,
  fileSectionListStyle,
  fileSectionStyle,
} from './file-section.style'

// ── SortableFileListItem ──────────────────────────────────────────────────────
// Inline sortable wrapper per DEC-5: useSortable + FileListItem in this file.

interface SortableFileListItemProps {
  /** No drag handle: the one file of a field that holds one has nothing to be moved past. */
  hideHandle?: boolean
  /** The language the form edits in: the row shows the reader's language first (see `shownDescription`). */
  descriptionLanguage: string
  languages?: readonly LocaleConfig[]
  item: FileAttachmentItem
  type: 'file' | 'image'
  onDelete: (localId: string) => void
  onEdit: (localId: string) => void
  onPreview?: (localId: string) => void
  onRetry: (localId: string) => void
  onReplace?: (localId: string) => void
  onCancel: (localId: string) => void
  onSetRepresentative?: (localId: string) => void
  fetchBlobUrl?: (attachmentId: string) => Promise<string>
  fetchDownloadUrl?: (attachmentId: string) => Promise<string>
}


function SortableFileListItem({
  descriptionLanguage,
  languages,
  item,
  type,
  hideHandle,
  onDelete,
  onEdit,
  onPreview,
  onRetry,
  onReplace,
  onCancel,
  onSetRepresentative,
  fetchBlobUrl,
  fetchDownloadUrl,
}: SortableFileListItemProps) {
  const { t, locale } = useTranslation('simplix/ui')
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: item.localId,
    disabled: item.status !== 'completed',
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const name =
    item.attachment?.originalName ?? item.file?.name ?? t('file.unknownFile')
  const sizeBytes =
    item.attachment?.fileSize ?? item.file?.size

  // The size is the row's caption once the upload is done; before, the state of the upload stands there with
  // the share and what was sent of the size (brief §E)
  const isInProgress = item.status === 'uploading' || item.status === 'pending'
  const sizeLabel = !isInProgress && sizeBytes != null ? formatBytes(sizeBytes) : undefined

  const extension = name.includes('.')
    ? name.split('.').pop()
    : undefined

  // Resolve the thumbnail src: local preview → authenticated blob (when the host
  // provides fetchBlobUrl) → public `url` fallback. `thumbnailUrl` is a last resort.
  // Only image rows fetch - passing no attachmentId for file rows stops the hook from
  // calling the (image-only) thumbnail endpoint, which 500s for non-image files.
  const isImageRow = type === 'image'
  const download = useAttachmentDownload({ fetchBlobUrl, fetchDownloadUrl })
  const resolvedSrc = useResolvedImageSrc({
    preview: isImageRow ? item.preview : undefined,
    attachmentId: isImageRow ? item.attachment?.attachmentId : undefined,
    fallbackUrl: isImageRow ? (item.attachment?.thumbnailUrl ?? item.attachment?.url) : undefined,
    fetchBlobUrl,
    thumbnail: true,
  })
  const hasImage =
    isImageRow &&
    !!(item.preview ||
      item.attachment?.url ||
      item.attachment?.thumbnailUrl ||
      (fetchBlobUrl && item.attachment?.attachmentId))
  const iconSlot =
    hasImage ? (
      <FileThumbnail
        src={resolvedSrc ?? ''}
        representative={item.attachment?.representative}
        onToggleRepresentative={
          item.status === 'completed' && onSetRepresentative
            ? () => onSetRepresentative(item.localId)
            : undefined
        }
        size={40}
      />
    ) : (
      <FileTypeIcon
        extension={extension}
        mimeType={item.attachment?.mimeType ?? item.file?.type}
        fileName={name}
        size={32}
      />
    )

  // Per-state action buttons (brief §E):
  // - uploading/pending: cancel only (no delete, no size)
  // - completed + file: download, edit, delete
  // - a PDF or a video picked in this edit: preview from the reader's own copy, whatever became of the
  //   upload, and no download of what the reader already has
  // - completed + image: preview, edit, delete (no download)
  // - error: retry, delete; a file the server refused is offered another one in the retry's place,
  //   since the same file is refused again
  const previewsPicked = type === 'file' && onPreview !== undefined && pickedFileKind(item.file) !== undefined
  const actions = (
    <>
      {previewsPicked && item.status !== 'error' && (
        <FileActionButton kind="preview" onClick={() => onPreview(item.localId)} />
      )}
      {isInProgress && (
        <FileActionButton kind="cancel" onClick={() => onCancel(item.localId)} />
      )}
      {item.status === 'completed' && type === 'image' && onPreview && (
        <FileActionButton kind="preview" onClick={() => onPreview(item.localId)} />
      )}
      {item.status === 'completed' && type === 'file' && !previewsPicked && (
        <FileActionButton kind="download" onClick={() => download(item)} />
      )}
      {item.status === 'completed' && (
        <FileActionButton kind="edit" onClick={() => onEdit(item.localId)} />
      )}
      {item.status === 'error' && (
        item.refused && onReplace ? (
          <FileActionButton kind="replace" onClick={() => onReplace(item.localId)} />
        ) : (
          <FileActionButton kind="retry" onClick={() => onRetry(item.localId)} />
        )
      )}
      {/* what a failed file waits for leads its row, and a refused save puts the focus there */}
      {previewsPicked && item.status === 'error' && (
        <FileActionButton kind="preview" onClick={() => onPreview(item.localId)} />
      )}
      {/* delete shown for completed and error only - NOT for uploading/pending (brief §E) */}
      {!isInProgress && (
        <FileActionButton kind="delete" onClick={() => onDelete(item.localId)} />
      )}
    </>
  )

  return (
    <div ref={setNodeRef} style={style}>
      <FileListItem
        name={name}
        sizeLabel={sizeLabel}
        sizeBytes={sizeBytes}
        description={shownDescription(item.attachment?.descriptionI18n, locale, descriptionLanguage, languages)}
        status={item.status}
        progress={item.progress}
        errorMessage={item.error}
        iconSlot={iconSlot}
        actions={actions}
        hideHandle={hideHandle}
        dragListeners={listeners}
        dragAttributes={attributes}
        isDragging={isDragging}
      />
    </div>
  )
}

// ── FileSection ───────────────────────────────────────────────────────────────

export interface FileSectionProps {
  /**
   * Draws the rows alone, with no header and no drag handle: for a field that holds one file,
   * where a header counting one and a handle moving nothing only add height.
   */
  bare?: boolean
  type: 'file' | 'image'
  title?: string
  /**
   * The language the form edits in (see `descriptionLanguageOf`). A row shows its file's description
   * in the reader's language, then in this one, then in the first of `languages` that holds one
   * (see `shownDescription`).
   */
  descriptionLanguage: string
  /** The languages the field offers, in their order. */
  languages?: readonly LocaleConfig[]
  items: FileAttachmentItem[]
  onReorder: (fromIndex: number, toIndex: number) => void
  onDelete: (localId: string) => void
  onEdit: (localId: string) => void
  /** Shows an image, or a PDF or a video picked in this edit (its item still holds the `File`). */
  onPreview?: (localId: string) => void
  onRetry: (localId: string) => void
  /** Offers another file in the place of one the server refused; without it such a row offers the retry. */
  onReplace?: (localId: string) => void
  onCancel: (localId: string) => void
  onSetRepresentative?: (localId: string) => void
  fetchBlobUrl?: (attachmentId: string) => Promise<string>
  fetchDownloadUrl?: (attachmentId: string) => Promise<string>
  children?: ReactNode
}

const SECTION_META = {
  file:  { Icon: File,  i18nKey: 'file.section.files' },
  image: { Icon: Image, i18nKey: 'file.section.images' },
} as const

/**
 * Section with header (icon + title + count) and a sortable dnd-kit list.
 *
 * DEC-5: SortableContext + DndContext scoped per section.
 * SortableFileListItem inline (not a separate file).
 * Returns null when items.length === 0 (UD-9 no empty section).
 * Section titles via t() (brief §A, §E). Count = ALL items in section.
 */
export function FileSection({
  type,
  bare,
  title,
  descriptionLanguage,
  languages,
  items,
  onReorder,
  onDelete,
  onEdit,
  onPreview,
  onRetry,
  onReplace,
  onCancel,
  onSetRepresentative,
  fetchBlobUrl,
  fetchDownloadUrl,
}: FileSectionProps) {
  const { t } = useTranslation('simplix/ui')
  const sensors = useSensors(
    useSensor(PointerSensor),
    // The handle is a button a keyboard reaches, and it moved nothing there.
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  if (items.length === 0) return null

  const { Icon, i18nKey } = SECTION_META[type]

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const fromIndex = items.findIndex((i) => i.localId === active.id)
    const toIndex = items.findIndex((i) => i.localId === over.id)
    if (fromIndex !== -1 && toIndex !== -1) {
      onReorder(fromIndex, toIndex)
    }
  }

  return (
    <div className="flex flex-col" {...slotAttributes(fileSectionStyle, {})}>
      {/* Section header: i18n title + total count (all statuses) */}
      {!bare && (
        <div className="inline-flex items-center" {...slotAttributes(fileSectionHeaderStyle, {})}>
          <Icon size={12} aria-hidden="true" />
          <span>{title ?? t(i18nKey)}</span>
          <span {...slotAttributes(fileSectionCountStyle, {})}>({items.length})</span>
        </div>
      )}

      {/* Sortable list */}
      <ReorderContext
        ids={items.map((i) => i.localId)}
        nameOf={(id) => {
          const item = items.find((i) => i.localId === id)
          return item?.attachment?.originalName ?? item?.file?.name
        }}
        sensors={sensors}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={items.map((i) => i.localId)}
          strategy={verticalListSortingStrategy}
        >
          <div className="flex flex-col" {...slotAttributes(fileSectionListStyle, {})}>
            {items.map((item) => (
              <SortableFileListItem
                key={item.localId}
                item={item}
                type={type}
                hideHandle={bare}
                descriptionLanguage={descriptionLanguage}
                languages={languages}
                onDelete={onDelete}
                onEdit={onEdit}
                onPreview={onPreview}
                onRetry={onRetry}
                onReplace={onReplace}
                onCancel={onCancel}
                onSetRepresentative={onSetRepresentative}
                fetchBlobUrl={fetchBlobUrl}
                fetchDownloadUrl={fetchDownloadUrl}
              />
            ))}
          </div>
        </SortableContext>
      </ReorderContext>
    </div>
  )
}
