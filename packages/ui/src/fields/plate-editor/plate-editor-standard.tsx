
import { type ChangeEvent, useEffect, useMemo, useRef } from 'react'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Image,
  Code,
  FileCode,
} from 'lucide-react'
import { Plate, usePlateEditor } from 'platejs/react'
import { KEYS } from 'platejs'

import { useTranslation } from '@simplix-react/i18n/react'
import { describedByIds } from '../../utils/described-by'
import { keyHint } from '../../utils/key-hint'
import type { PlateEditorStandardProps } from './types'
import { EMPTY_EDITOR_VALUE, DEFAULT_IMAGE_CONFIG } from './types'
import { EditorContainer, EditorWrapper, Editor } from './components/editor-container'
import { EditorKeysHint, useEditorKeys } from './components/editor-keys'
import {
  FixedToolbar,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarButton,
} from './components/toolbar'
import { MarkToolbarButton } from './components/mark-toolbar-button'
import { TurnIntoToolbarButton } from './components/turn-into-toolbar-button'
import { LinkToolbarButton } from './components/link-toolbar-button'
import { ListToolbarButton } from './components/list-toolbar-button'
import { BasicMarksKit } from './plugins/basic-marks-kit'
import { BasicBlocksKit } from './plugins/basic-blocks-kit'
import { ListKit } from './plugins/list-kit'
import { LeaveKit } from './plugins/leave-kit'
import { LinkKit } from './plugins/link-kit'
import { CodeBlockKit } from './plugins/code-block-kit'
import { createMediaKit } from './plugins/media-kit'

/**
 * Level 2: Standard Plate Editor
 *
 * Features (extends Basic):
 * - All Basic features
 * - Image upload/embed
 * - Code block with syntax highlighting
 * - Inline code
 */
export function PlateEditorStandard({
  value,
  onChange,
  placeholder,
  readOnly = false,
  disabled = false,
  className,
  style,
  defaultHeight = 250,
  minHeight = 150,
  maxHeight,
  resizable = true,
  showToolbar = true,
  autoFocus = false,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  onImageUpload,
  maxImageSize = DEFAULT_IMAGE_CONFIG.maxSize,
  acceptedImageFormats = DEFAULT_IMAGE_CONFIG.acceptedFormats,
}: PlateEditorStandardProps) {
  const { t } = useTranslation("simplix/ui")

  // Create media kit with upload handler
  const mediaKit = useMemo(
    () =>
      createMediaKit({
        uploadHandler: onImageUpload,
        maxImageSize,
        acceptedFormats: acceptedImageFormats,
      }),
    [onImageUpload, maxImageSize, acceptedImageFormats]
  )

  const editor = usePlateEditor({
    plugins: [
      ...BasicMarksKit,
      ...BasicBlocksKit,
      ...ListKit,
      ...LinkKit,
      ...CodeBlockKit,
      ...mediaKit,
      ...LeaveKit,
    ],
    value: value || EMPTY_EDITOR_VALUE,
  })

  const { frame, hintId } = useEditorKeys(editor, !readOnly && !disabled)

  // Handle auto focus
  useEffect(() => {
    if (autoFocus && !readOnly && !disabled) {
      editor.tf.focus()
    }
  }, [editor, autoFocus, readOnly, disabled])

  const turnIntoOptions = [
    { label: t('plateEditor.toolbar.paragraph'), value: KEYS.p },
    { label: t('plateEditor.toolbar.heading1'), value: KEYS.h1 },
    { label: t('plateEditor.toolbar.heading2'), value: KEYS.h2 },
    { label: t('plateEditor.toolbar.heading3'), value: KEYS.h3 },
    { label: t('plateEditor.toolbar.blockquote'), value: KEYS.blockquote },
    { label: t('plateEditor.toolbar.codeBlock'), value: KEYS.codeBlock },
  ]

  // Handle image upload via file input
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImageButtonClick = () => {
    fileInputRef.current?.click()
  }

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !onImageUpload) return

    try {
      const url = await onImageUpload(file)
      editor.tf.insertNodes({ type: KEYS.img, url, children: [{ text: '' }] })
    } catch (error) {
      console.error('Image upload failed:', error)
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // Code block toggle
  const handleCodeBlockToggle = () => {
    editor.tf.toggleBlock(KEYS.codeBlock)
  }

  return (
    <EditorWrapper ref={frame} className={className} style={style} disabled={disabled}>
      <Plate
        editor={editor}
        onChange={({ value: newValue }) => {
          onChange?.(newValue)
        }}
      >
        {showToolbar && !readOnly && !disabled && (
          <FixedToolbar aria-label={t('plateEditor.toolbar.label')}>
            <ToolbarGroup>
              <TurnIntoToolbarButton options={turnIntoOptions} />
            </ToolbarGroup>

            <ToolbarSeparator />

            <ToolbarGroup>
              <MarkToolbarButton
                nodeType={KEYS.bold}
                tooltip={`${t('plateEditor.toolbar.bold')} (${keyHint('mod+b')})`}
              >
                <Bold className="h-3.5 w-3.5" />
              </MarkToolbarButton>
              <MarkToolbarButton
                nodeType={KEYS.italic}
                tooltip={`${t('plateEditor.toolbar.italic')} (${keyHint('mod+i')})`}
              >
                <Italic className="h-3.5 w-3.5" />
              </MarkToolbarButton>
              <MarkToolbarButton
                nodeType={KEYS.underline}
                tooltip={`${t('plateEditor.toolbar.underline')} (${keyHint('mod+u')})`}
              >
                <Underline className="h-3.5 w-3.5" />
              </MarkToolbarButton>
              <MarkToolbarButton
                nodeType={KEYS.strikethrough}
                tooltip={`${t('plateEditor.toolbar.strikethrough')} (${keyHint('mod+shift+x')})`}
              >
                <Strikethrough className="h-3.5 w-3.5" />
              </MarkToolbarButton>
              <MarkToolbarButton
                nodeType={KEYS.code}
                tooltip={`${t('plateEditor.toolbar.code')} (${keyHint('mod+e')})`}
              >
                <Code className="h-3.5 w-3.5" />
              </MarkToolbarButton>
            </ToolbarGroup>

            <ToolbarSeparator />

            <ToolbarGroup>
              <ListToolbarButton
                nodeType="ul"
                tooltip={t('plateEditor.toolbar.bulletList')}
              />
              <ListToolbarButton
                nodeType="ol"
                tooltip={t('plateEditor.toolbar.numberedList')}
              />
            </ToolbarGroup>

            <ToolbarSeparator />

            <ToolbarGroup>
              <LinkToolbarButton tooltip={t('plateEditor.toolbar.link')} />
              {onImageUpload && (
                <>
                  <ToolbarButton
                    tooltip={t('plateEditor.toolbar.image')}
                    onClick={handleImageButtonClick}
                  >
                    <Image className="h-3.5 w-3.5" />
                  </ToolbarButton>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={acceptedImageFormats.join(',')}
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                </>
              )}
              <ToolbarButton
                tooltip={`${t('plateEditor.toolbar.codeBlock')} (${keyHint('mod+alt+8')})`}
                onClick={handleCodeBlockToggle}
              >
                <FileCode className="h-3.5 w-3.5" />
              </ToolbarButton>
            </ToolbarGroup>
          </FixedToolbar>
        )}

        <EditorContainer
          defaultHeight={defaultHeight}
          minHeight={minHeight}
          maxHeight={maxHeight}
          resizable={resizable}
          disabled={disabled}
        >
          <Editor
            readOnly={readOnly}
            disabled={disabled}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={describedByIds(ariaDescribedBy, hintId)}
            placeholder={placeholder || t('plateEditor.placeholder.default')}
          />
        </EditorContainer>
        {hintId ? <EditorKeysHint id={hintId} /> : null}
      </Plate>
    </EditorWrapper>
  )
}

export default PlateEditorStandard
