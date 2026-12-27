import { useRef } from 'react'
import { Upload, Layers, HardDrive, FileCheck } from 'lucide-react'
import { useTranslation } from '@simplix-react/i18n/react'
import { cn } from '../../../utils/cn'
import { partAttributes, slotAttributes } from '../../../design/slot-style'
import { useFlatUIComponents } from '../../../provider/ui-provider'
import { PillDot } from '../../shared/pill-dot'
import { useDropzoneDrag } from '../../shared/use-dropzone-drag'
import { takenTypes } from '../taken-types'
import {
  fileDropzoneBodyStyle,
  fileDropzoneCountStyle,
  fileDropzoneIconStyle,
  fileDropzoneMetaStyle,
  fileDropzonePillStyle,
  fileDropzoneStyle,
  fileDropzoneTitleStyle,
} from './file-dropzone.style'

export interface FileDropzoneProps {
  multiple?: boolean
  accept?: string
  disabled?: boolean
  title?: string
  cta?: string
  currentCount: number
  maxFiles?: number
  maxSizeLabel?: string
  allowedExtensions?: string[]
  /**
   * The types the field takes as a reader knows them (`PDF · JPG`), where `allowedExtensions` alone
   * does not tell them: a field limited by MIME types. An empty text says that a limit stands which
   * the field cannot name, and the zone then says nothing of types.
   */
  types?: string
  onDrop: (files: File[]) => void
}

/** What the zone says of the types it takes; `undefined` where a limit stands that it cannot name. */
function typesText(types: string | undefined, allowedExtensions: readonly string[] | undefined, all: string): string | undefined {
  if (types !== undefined) return types || undefined
  return allowedExtensions?.length ? takenTypes({ allowedExtensions: [...allowedExtensions] }) : all
}

/**
 * Horizontal dashed-border dropzone atom: the control that opens the picker, drawn as an upload
 * icon in the upload colour, beside the zone's title over what the field takes.
 * Supports click-to-select and drag-and-drop file input.
 * The control uses useFlatUIComponents().Button and is named by `cta`.
 *
 * Prop contract (brief §C):
 *   currentCount  - total item count (all statuses) from file-field
 *   maxFiles      - config.maxAttachments
 *   maxSizeLabel  - pre-formatted size string
 *   allowedExtensions - raw extension array (e.g. ["pdf","docx"]), or undefined/empty for all
 *                   (written out in the zone: what a field takes is read before a file is picked, not on a pointer)
 *   title / cta   - override i18n defaults
 */
export function FileDropzone({
  multiple,
  accept,
  disabled,
  title,
  cta,
  currentCount,
  maxFiles,
  maxSizeLabel,
  allowedExtensions,
  types,
  onDrop,
}: FileDropzoneProps) {
  const { t } = useTranslation('simplix/ui')
  const { Button } = useFlatUIComponents()
  const inputRef = useRef<HTMLInputElement>(null)

  const resolvedTitle = title ?? t('file.dropzone.title')
  const resolvedCta = cta ?? t('file.dropzone.cta')
  const typeText = typesText(types, allowedExtensions, t('file.dropzone.extensionsAll'))

  function handleFiles(files: FileList | null) {
    if (!files || disabled) return
    const arr = Array.from(files)
    if (arr.length > 0) onDrop(arr)
  }

  const { isDragOver, dragProps, resetInput } = useDropzoneDrag({
    onFiles: handleFiles,
    disabled,
  })

  return (
    // A drop target and a mouse shortcut, not a control: the CTA inside it is the control, and a
    // control nested in a control leaves the keyboard and assistive technology to guess which of
    // the two a press belongs to. The zone therefore takes no role, no tab stop, and no key
    // handler - reaching the picker from the keyboard goes through the CTA.
    <div
      role="group"
      aria-label={resolvedTitle}
      // Compact single row at any width: the picking control, then the title over the constraint meta.
      className={cn('flex items-center', disabled && 'pointer-events-none')}
      {...dragProps}
      onClick={() => inputRef.current?.click()}
      {...slotAttributes(fileDropzoneStyle, { over: isDragOver && !disabled, disabled })}
    >
      {/* The control that opens the picker, drawn in the upload colour */}
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label={resolvedCta}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation()
          inputRef.current?.click()
        }}
        {...partAttributes(fileDropzoneIconStyle, {})}
      >
        <Upload aria-hidden="true" />
      </Button>

      <div className="flex min-w-0 flex-1 flex-col" {...slotAttributes(fileDropzoneBodyStyle, {})}>
        <span className="min-w-0 truncate" {...slotAttributes(fileDropzoneTitleStyle, {})}>{resolvedTitle}</span>

        {/* Constraint pills: lucide icon + label. Each pill is an atomic inline-flex unit and
            carries its separator dot as a TRAILING child, so a wrapped second line never starts
            with a dot. gap-x for inline spacing, smaller gap-y for the wrapped line. */}
        <div className="flex min-w-0 flex-wrap items-center" {...slotAttributes(fileDropzoneMetaStyle, {})}>
          {maxFiles != null && (
            <span className="inline-flex items-center" {...slotAttributes(fileDropzonePillStyle, {})}>
              <Layers size={12} aria-hidden="true" />
              {t('file.dropzone.maxFiles', { max: maxFiles, count: maxFiles })}
              <span {...slotAttributes(fileDropzoneCountStyle, {})}>
                {t('file.dropzone.count', { current: currentCount, max: maxFiles })}
              </span>
              <PillDot />
            </span>
          )}
          {maxSizeLabel && (
            <span className="inline-flex items-center" {...slotAttributes(fileDropzonePillStyle, {})}>
              <HardDrive size={12} aria-hidden="true" />
              {maxSizeLabel}
              {typeText && <PillDot />}
            </span>
          )}
          {typeText && (
            <span className="inline-flex min-w-0 items-center" {...slotAttributes(fileDropzonePillStyle, {})}>
              <FileCheck size={12} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0">{typeText}</span>
            </span>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        multiple={multiple}
        accept={accept}
        disabled={disabled}
        onChange={(e) => {
          handleFiles(e.target.files)
          // Reset so selecting the same file again still fires onChange (re-upload).
          resetInput(e.target)
        }}
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  )
}
