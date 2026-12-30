
import { useEffect } from 'react'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
} from 'lucide-react'
import { Plate, usePlateEditor } from 'platejs/react'
import { KEYS } from 'platejs'

import { useTranslation } from '@simplix-react/i18n/react'
import { describedByIds } from '../../utils/described-by'
import { keyHint } from '../../utils/key-hint'
import type { PlateEditorBasicProps } from './types'
import { EMPTY_EDITOR_VALUE } from './types'
import { EditorContainer, EditorWrapper, Editor } from './components/editor-container'
import { EditorKeysHint, useEditorKeys } from './components/editor-keys'
import {
  FixedToolbar,
  ToolbarGroup,
  ToolbarSeparator,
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

/**
 * Level 1: Basic Plate Editor
 *
 * Features:
 * - Text formatting: Bold, Italic, Underline, Strikethrough
 * - Block types: Heading 1-3, Paragraph, Blockquote
 * - Lists: Bullet list, Numbered list
 * - Links
 */
export function PlateEditorBasic({
  value,
  onChange,
  placeholder,
  readOnly = false,
  disabled = false,
  className,
  style,
  defaultHeight = 200,
  minHeight = 150,
  maxHeight,
  resizable = true,
  showToolbar = true,
  autoFocus = false,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: PlateEditorBasicProps) {
  const { t } = useTranslation("simplix/ui")

  const editor = usePlateEditor({
    plugins: [
      ...BasicMarksKit,
      ...BasicBlocksKit,
      ...ListKit,
      ...LinkKit,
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
  ]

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

export default PlateEditorBasic
