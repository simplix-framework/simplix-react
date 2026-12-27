import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '@simplix-react/i18n/react'
import { FieldWrapper } from '../shared/field-wrapper'
import { slotAttributes } from '../../design/slot-style'
import {
  fieldUploadStackStyle,
  fieldValidationListStyle,
} from '../shared/field-parts.style'
import { useFlatUIComponents } from '../../provider/ui-provider'
import { useFileAttachment } from '../file-attachment/use-file-attachment'
import { useResolvedImageSrc } from '../file-attachment/use-resolved-image-src'
import { useAttachmentDownload } from '../file-attachment/use-attachment-download'
import { FileDropzone } from '../file-attachment/atoms/file-dropzone'
import { FileSection } from '../file-attachment/components/file-section'
import { HeldRemovals } from '../file-attachment/components/held-removals'
import { useReplacePick } from '../file-attachment/use-replace-pick'
import { DeleteConfirmDialog } from '../file-attachment/components/delete-confirm-dialog'
import { ImageViewerModal } from '../file-attachment/components/image-viewer-modal'
import { PickedFileViewer } from '../file-attachment/components/picked-file-viewer'
import { DescriptionEditDialog } from '../file-attachment/components/description-edit-dialog'
import { descriptionLanguageOf } from '../file-attachment/description-language'
import { takenTypes } from '../file-attachment/taken-types'
import { DEFAULT_MAX_FILES, resolveMaxFileSize } from '../file-attachment/types'
import { useResolvedFileFieldConfig } from '../../config/file-policy-context'
import { formatBytes } from '../../utils/format-bytes'
import type { FileAttachmentItem } from '../file-attachment/types'
import type { FileFieldProps } from '../file-attachment/types'

export type { FileFieldProps }

/**
 * The chooser's filter for a field limited to some kinds of file: each allowed MIME type and each
 * allowed extension (`.pdf`), so the system's file dialog offers those files first. The upload
 * still checks every file against both lists, as a reader can switch the dialog to all files or
 * drop one onto the field. `undefined` where the field takes any file.
 */
function acceptOf(extensions: readonly string[] | undefined, mimeTypes: readonly string[] | undefined): string | undefined {
  const tokens = [...(mimeTypes ?? []), ...(extensions ?? []).map((ext) => `.${ext.replace(/^\./, '')}`)]
  return tokens.length > 0 ? tokens.join(',') : undefined
}

/**
 * FileField — general-purpose file attachment form field.
 *
 * Wraps FieldWrapper (layout default top, DEC-4 inline body div).
 * Hook wired to dropzone, two file sections (files / images), and 5 dialogs (preview of an image,
 * preview of a PDF or a video picked in this edit, description edit, delete confirm, validation errors).
 *
 * §J: validationErrors are shown in a Dialog popup, not inline.
 *     FieldWrapper.error carries only the externally-injected error prop.
 */
export function FileField({
  value: _value,
  onChange,
  api,
  onAuthError,
  onUploadingChange,
  onFailedCountChange,
  initialAttachments,
  config: configProp,
  languages,
  selectedLanguage,
  onLanguageChange,
  label,
  labelKey,
  error,
  warning,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: FileFieldProps) {
  const { t } = useTranslation('simplix/ui')
  // Precedence Y: injected server policy wins per field, instance config fills gaps.
  const config = useResolvedFileFieldConfig(configProp)
  const {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    Button,
  } = useFlatUIComponents()

  const {
    items,
    isUploading,
    failedCount,
    addFiles,
    removeItem,
    replaceFile,
    heldRemovals,
    canRestore,
    restoreItem,
    retryUpload,
    reorderItems,
    updateDescription,
    setRepresentative,
    getFileItems,
    getImageItems,
    validationErrors,
  } = useFileAttachment({
    initialAttachments: initialAttachments ?? [],
    api,
    config: config ?? {},
    onChange,
    onAuthError,
  })

  // Tells the form when an upload starts and stops. The ref keeps a changed callback from
  // re-running the effect, and the cleanup releases a form held by an upload the field leaves.
  const uploadingChange = useRef(onUploadingChange)
  uploadingChange.current = onUploadingChange
  const told = useRef(false)
  useEffect(() => {
    if (isUploading === told.current) return
    told.current = isUploading
    uploadingChange.current?.(isUploading)
  }, [isUploading])
  useEffect(
    () => () => {
      if (told.current) uploadingChange.current?.(false)
    },
    [],
  )

  // Tells the form how many files could not be uploaded, by the same rules.
  const failedCountChange = useRef(onFailedCountChange)
  failedCountChange.current = onFailedCountChange
  const toldFailed = useRef(0)
  useEffect(() => {
    if (failedCount === toldFailed.current) return
    toldFailed.current = failedCount
    failedCountChange.current?.(failedCount)
  }, [failedCount])
  useEffect(
    () => () => {
      if (toldFailed.current > 0) failedCountChange.current?.(0)
    },
    [],
  )

  // §J: validation dialog open state — opens whenever new errors arrive, closable by user.
  const [validationDialogOpen, setValidationDialogOpen] = useState(false)
  useEffect(() => {
    if (validationErrors.length > 0) {
      setValidationDialogOpen(true)
    }
  }, [validationErrors])

  // Dialog state for preview / edit / delete
  const [previewTarget, setPreviewTarget] = useState<FileAttachmentItem | null>(null)
  // Kept as the file and not as its row, which changes under the open viewer when the upload ends.
  const [pickedTarget, setPickedTarget] = useState<File | null>(null)
  const [editTarget, setEditTarget] = useState<FileAttachmentItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<FileAttachmentItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const fileItems = getFileItems()
  const imageItems = getImageItems()
  const descriptionLanguage = descriptionLanguageOf(selectedLanguage, languages)

  // Viewer image src: 1024px preview for display (download fetches the original separately).
  const previewSrc = useResolvedImageSrc({
    preview: previewTarget?.preview,
    attachmentId: previewTarget?.attachment?.attachmentId,
    fallbackUrl: previewTarget?.attachment?.thumbnailUrl ?? previewTarget?.attachment?.url,
    fetchBlobUrl: api.fetchBlobUrl,
    thumbnail: true,
    size: 1024,
  })

  // §C: currentCount = all items regardless of status (brief §D.1)
  const currentCount = items.length

  // Issue 8: hardcode 10개/10MB defaults when the host provides no config —
  // display (dropzone) and validation (hook) share the same DEFAULT_* source.
  const maxFiles = config?.maxAttachments ?? DEFAULT_MAX_FILES
  const maxFileSize = resolveMaxFileSize(config)
  const maxSizeLabel = t('file.dropzone.maxSize', { size: formatBytes(maxFileSize) })
  // A field that holds one file draws that file where the dropzone stood, at the same height, so
  // the field is as tall empty, uploading and filled; the next file is picked once this one is deleted.
  const single = maxFiles === 1
  const accept = acceptOf(config?.allowedExtensions, config?.allowedMimeTypes)
  const replace = useReplacePick(accept, (localId, file) => void replaceFile(localId, file))

  // Only a deletion that happens now is asked about. A stored file of a field that defers deletion to
  // the save is dropped from the value, which HeldRemovals says with the way back; a file that could
  // not be uploaded is nowhere but in this row, so nothing is lost with it.
  function requestDelete(item: FileAttachmentItem) {
    if (item.status === 'error' || (config?.deleteOnSave === true && !item.file)) {
      void removeItem(item.localId)
      return
    }
    setDeleteTarget(item)
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      await removeItem(deleteTarget.localId)
    } finally {
      setIsDeleting(false)
      setDeleteTarget(null)
    }
  }

  // Download ticket address (fetchDownloadUrl) first, then the authenticated path (Bearer via
  // fetchBlobUrl) + original filename; the public url where the field has neither.
  const handleDownload = useAttachmentDownload(api)

  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      error={error}
      warning={warning}
      description={description}
      required={required}
      disabled={disabled}
      className={className}
      {...variantProps}
    >
      {/* FileAttachmentBody — inline div (DEC-4: no separate component file).
          No container of its own, and none is needed: neither the dropzone nor the rows query a width.
          Chrome leaves a container inside a fieldset without a layout box when its content changes in the
          frame that adds a sibling, and a failed upload does both: the row fails and the form says so. */}
      <div className="flex flex-col" {...slotAttributes(fieldUploadStackStyle, {})}>
        {/* §J: validation errors as Dialog popup (§C dropzone props per brief) */}
        <Dialog
          open={validationDialogOpen && validationErrors.length > 0}
          onOpenChange={(v) => !v && setValidationDialogOpen(false)}
        >
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>{t('file.validation.title')}</DialogTitle>
            </DialogHeader>
            <ul {...slotAttributes(fieldValidationListStyle, {})}>
              {validationErrors.map((msg, idx) => (
                // eslint-disable-next-line react/no-array-index-key
                <li key={idx}>{msg}</li>
              ))}
            </ul>
            <DialogFooter>
              <Button variant="outline" onClick={() => setValidationDialogOpen(false)}>
                {t('file.validation.close')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* §C: dropzone receives currentCount (all statuses), maxFiles, allowedExtensions, maxSizeLabel */}
        {single && currentCount > 0 ? null : (
          <FileDropzone
            onDrop={addFiles}
            disabled={disabled}
            multiple={!single}
            currentCount={currentCount}
            maxFiles={maxFiles}
            allowedExtensions={config?.allowedExtensions}
            types={accept === undefined ? undefined : takenTypes(config ?? {})}
            accept={accept}
            maxSizeLabel={maxSizeLabel}
          />
        )}

        <FileSection
          type="file"
          bare={single}
          descriptionLanguage={descriptionLanguage}
          languages={languages}
          items={fileItems}
          onReorder={reorderItems}
          onDelete={(localId) => {
            const item = fileItems.find((i) => i.localId === localId)
            if (item) requestDelete(item)
          }}
          onEdit={(localId) => {
            const item = fileItems.find((i) => i.localId === localId)
            if (item) setEditTarget(item)
          }}
          onPreview={(localId) => setPickedTarget(fileItems.find((i) => i.localId === localId)?.file ?? null)}
          onRetry={retryUpload}
          onReplace={replace.open}
          onCancel={removeItem}
          fetchBlobUrl={api.fetchBlobUrl}
          fetchDownloadUrl={api.fetchDownloadUrl}
        />

        <FileSection
          type="image"
          bare={single}
          descriptionLanguage={descriptionLanguage}
          languages={languages}
          items={imageItems}
          onReorder={reorderItems}
          onDelete={(localId) => {
            const item = imageItems.find((i) => i.localId === localId)
            if (item) requestDelete(item)
          }}
          onEdit={(localId) => {
            const item = imageItems.find((i) => i.localId === localId)
            if (item) setEditTarget(item)
          }}
          onPreview={(localId) => {
            const item = imageItems.find((i) => i.localId === localId)
            if (item) setPreviewTarget(item)
          }}
          onRetry={retryUpload}
          onReplace={replace.open}
          onCancel={removeItem}
          onSetRepresentative={setRepresentative}
          fetchBlobUrl={api.fetchBlobUrl}
          fetchDownloadUrl={api.fetchDownloadUrl}
        />

        <HeldRemovals items={heldRemovals} canRestore={canRestore} disabled={disabled} onRestore={restoreItem} />
        {replace.input}

        {/* Image preview modal */}
        <ImageViewerModal
          open={!!previewTarget}
          onClose={() => setPreviewTarget(null)}
          fileName={
            previewTarget?.attachment?.originalName ?? previewTarget?.file?.name
          }
          fileSize={
            previewTarget?.attachment?.fileSize != null
              ? formatBytes(previewTarget.attachment.fileSize)
              : undefined
          }
          dimension={
            previewTarget?.attachment?.width && previewTarget?.attachment?.height
              ? `${previewTarget.attachment.width} x ${previewTarget.attachment.height}`
              : undefined
          }
          preview={
            previewSrc ? (
              // raw <img> permitted for content media (AG-6)
              <img
                src={previewSrc}
                alt={
                  previewTarget?.attachment?.originalName ?? previewTarget?.file?.name ?? ''
                }
                className="max-h-[50vh] max-w-full object-contain sm:max-h-[60vh]"
              />
            ) : null
          }
          onDownload={
            previewTarget?.attachment?.attachmentId || previewTarget?.attachment?.url
              ? () => handleDownload(previewTarget)
              : undefined
          }
        />

        <PickedFileViewer file={pickedTarget} onClose={() => setPickedTarget(null)} />

        {/* Description edit dialog */}
        <DescriptionEditDialog
          open={!!editTarget}
          onClose={() => setEditTarget(null)}
          onSave={async (dto) => {
            if (editTarget) await updateDescription(editTarget.localId, { descriptionI18n: dto })
          }}
          keptForSave={config?.deleteOnSave === true}
          fileName={editTarget?.attachment?.originalName ?? editTarget?.file?.name}
          initialValue={editTarget?.attachment?.descriptionI18n ?? {}}
          languages={languages ?? []}
          selectedLanguage={selectedLanguage}
          onLanguageChange={onLanguageChange}
        />

        {/* Delete confirm dialog */}
        <DeleteConfirmDialog
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          fileName={deleteTarget?.attachment?.originalName ?? deleteTarget?.file?.name}
          isDeleting={isDeleting}
        />
      </div>
    </FieldWrapper>
  )
}
