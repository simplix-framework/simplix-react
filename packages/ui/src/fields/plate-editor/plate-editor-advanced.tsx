
import { useEffect } from 'react'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  FileCode,
  Subscript,
  Superscript,
  Highlighter,
  Palette,
} from 'lucide-react'
import { Plate, usePlateEditor } from 'platejs/react'
import { KEYS } from 'platejs'

import { useTranslation } from '@simplix-react/i18n/react'
import { describedByIds } from '../../utils/described-by'
import { keyHint } from '../../utils/key-hint'
import type { PlateEditorAdvancedProps } from './types'
import { EMPTY_EDITOR_VALUE } from './types'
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
import { FontSizeToolbarButton } from './components/font-size-toolbar-button'
import { ColorToolbarButton } from './components/color-toolbar-button'
import { AlignToolbarButton } from './components/align-toolbar-button'
import { TableDropdownMenu } from './components/table-dropdown-menu'
import { TableFloatingToolbar } from './components/table-floating-toolbar'
import { BasicMarksKit } from './plugins/basic-marks-kit'
import { BasicBlocksKit } from './plugins/basic-blocks-kit'
import { ListKit } from './plugins/list-kit'
import { LeaveKit } from './plugins/leave-kit'
import { LinkKit } from './plugins/link-kit'
import { CodeBlockKit } from './plugins/code-block-kit'
import { FontStylesKit } from './plugins/font-styles-kit'
import { TableKit } from './plugins/table-kit'

/**
 * Level 3: Advanced Plate Editor
 *
 * Features (extends Standard):
 * - All Standard features (except image/mention)
 * - Font size control
 * - Font color and background color
 * - Text alignment (left, center, right, justify)
 * - Subscript and Superscript
 * - Highlight (background color for text)
 * - Tables with cell formatting
 */
export function PlateEditorAdvanced({
  value,
  onChange,
  placeholder,
  readOnly = false,
  disabled = false,
  className,
  style,
  defaultHeight = 300,
  minHeight = 150,
  maxHeight,
  resizable = true,
  showToolbar = true,
  autoFocus = false,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: PlateEditorAdvancedProps) {
  const { t } = useTranslation("simplix/ui")

  const editor = usePlateEditor({
    plugins: [
      ...BasicMarksKit,
      ...BasicBlocksKit,
      ...ListKit,
      ...LinkKit,
      ...CodeBlockKit,
      ...FontStylesKit,
      ...TableKit,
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

  // Sync value prop changes in readOnly mode
  useEffect(() => {
    if (readOnly && value) {
      editor.tf.setValue(value)
    }
  }, [value, editor, readOnly])

  const turnIntoOptions = [
    { label: t('plateEditor.toolbar.paragraph'), value: KEYS.p },
    { label: t('plateEditor.toolbar.heading1'), value: KEYS.h1 },
    { label: t('plateEditor.toolbar.heading2'), value: KEYS.h2 },
    { label: t('plateEditor.toolbar.heading3'), value: KEYS.h3 },
    { label: t('plateEditor.toolbar.blockquote'), value: KEYS.blockquote },
    { label: t('plateEditor.toolbar.codeBlock'), value: KEYS.codeBlock },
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
          <FixedToolbar aria-label={t('plateEditor.toolbar.label')} className="flex-wrap">
            {/* Block type */}
            <ToolbarGroup>
              <TurnIntoToolbarButton options={turnIntoOptions} />
            </ToolbarGroup>

            <ToolbarSeparator />

            {/* Font size */}
            <ToolbarGroup>
              <FontSizeToolbarButton
                decreaseTooltip={t('plateEditor.toolbar.fontSizeDecrease')}
                increaseTooltip={t('plateEditor.toolbar.fontSizeIncrease')}
              />
            </ToolbarGroup>

            <ToolbarSeparator />

            {/* Basic text formatting */}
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

            {/* Subscript, Superscript */}
            <ToolbarGroup>
              <MarkToolbarButton
                nodeType="subscript"
                tooltip={`${t('plateEditor.toolbar.subscript')} (${keyHint('mod+,')})`}
              >
                <Subscript className="h-3.5 w-3.5" />
              </MarkToolbarButton>
              <MarkToolbarButton
                nodeType="superscript"
                tooltip={`${t('plateEditor.toolbar.superscript')} (${keyHint('mod+.')})`}
              >
                <Superscript className="h-3.5 w-3.5" />
              </MarkToolbarButton>
            </ToolbarGroup>

            <ToolbarSeparator />

            {/* Font color, Background color */}
            <ToolbarGroup>
              <ColorToolbarButton
                nodeType={KEYS.color}
                tooltip={t('plateEditor.toolbar.fontColor')}
              >
                <Palette className="h-3.5 w-3.5" />
              </ColorToolbarButton>
              <ColorToolbarButton
                nodeType={KEYS.backgroundColor}
                tooltip={t('plateEditor.toolbar.backgroundColor')}
                isBackground
              >
                <Highlighter className="h-3.5 w-3.5" />
              </ColorToolbarButton>
            </ToolbarGroup>

            <ToolbarSeparator />

            {/* Text alignment */}
            <ToolbarGroup>
              <AlignToolbarButton tooltip={t('plateEditor.toolbar.align')} />
            </ToolbarGroup>

            <ToolbarSeparator />

            {/* Lists */}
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

            {/* Link, Code block, Table */}
            <ToolbarGroup>
              <LinkToolbarButton tooltip={t('plateEditor.toolbar.link')} />
              <ToolbarButton
                tooltip={`${t('plateEditor.toolbar.codeBlock')} (${keyHint('mod+alt+8')})`}
                onClick={() => editor.tf.toggleBlock(KEYS.codeBlock)}
              >
                <FileCode className="h-3.5 w-3.5" />
              </ToolbarButton>
              <TableDropdownMenu />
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

        {/* Table floating toolbar - appears when cursor is inside a table */}
        {!readOnly && !disabled && (
          <div className="relative">
            <div className="absolute left-2 top-2 z-50">
              <TableFloatingToolbar />
            </div>
          </div>
        )}
      </Plate>
    </EditorWrapper>
  )
}

export default PlateEditorAdvanced
