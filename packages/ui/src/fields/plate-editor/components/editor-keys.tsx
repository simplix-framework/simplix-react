
import { type RefObject, useEffect, useId, useRef } from 'react'
import { LinkPlugin } from '@platejs/link/react'
import { getEditorPlugin, type PlateEditor } from 'platejs/react'

import { useTranslation } from '@simplix-react/i18n/react'
import { slotAttributes } from '../../../design/slot-style'
import { isLeaving, letLeave } from '../plugins/leave-kit'
import { plateEditorKeysStyle } from './editor-keys.style'

/** The keys that only accompany another one: Shift comes ahead of Tab. */
const ALONGSIDE = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'])

/** A control of the editor whose menu or box stands open, which closes itself on Escape. */
const HOLDS_OPEN = '[aria-haspopup][aria-expanded="true"]'

/**
 * Closes the box of a link, as its plugin does on Escape, which hears no key that was taken, and returns to the text.
 *
 * @param inText whether the focus is in the text already, and not on a control of the box
 * @returns whether a box stood open
 */
function closeLinkBox(editor: PlateEditor, inText: boolean): boolean {
  const { api, getOptions, setOption } = getEditorPlugin(editor, LinkPlugin)
  const { isEditing, mode, openEditorId } = getOptions()
  if (!mode || openEditorId !== editor.id) return false
  const chosen = { at: editor.selection ?? undefined }
  if (mode === 'edit' && isEditing) {
    // The address of a link that was being changed gives way to the verbs of the link. What was typed is forgotten with it:
    // the plugin sets it on the next Enter in any field or on any button of the page otherwise (F-S-930).
    setOption('url', '')
    api.floatingLink.show('edit', editor.id)
    editor.tf.focus(chosen)
    return true
  }
  if (mode === 'insert') editor.tf.focus(chosen)
  // The caret stays as it is here: set anew in a link, it opens the box again.
  else if (!inText) editor.tf.focus()
  api.floatingLink.hide()
  return true
}

export interface EditorKeys {
  /** The frame that holds the toolbar and the text: `ref` of `EditorWrapper`. */
  readonly frame: RefObject<HTMLDivElement | null>
  /** The id of the line that says how to leave (`EditorKeysHint`), for the description of the text. */
  readonly hintId: string | undefined
}

/**
 * The way out of an editor for a reader who works by the keyboard. A list, a table and a code block take Tab for
 * themselves, so Escape pressed in the editor is kept there once and lets the next Tab or Shift+Tab go on to the next or
 * the previous field (`LeaveKit`). Pressed again it goes on to the form or the dialog around the editor, and typing or a
 * press of the pointer takes it back.
 *
 * Escape first closes what stands open in the editor, a menu or the box of a link. Pressed on the toolbar it returns to the
 * text. One that ends the composition of an input method is kept as well and counts for nothing: the last syllable of a
 * Korean word is being composed until the next key.
 *
 * Kept means that the event is default-prevented, which a dialog and a form around the editor skip. A dialog reads the key
 * in the capture phase of the document, so it is taken in that of the window, as every part does that closes on it.
 *
 * @param editor the editor
 * @param active whether its text can be changed; an editor that is only read takes no key
 */
export function useEditorKeys(editor: PlateEditor, active: boolean): EditorKeys {
  const frame = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    const box = frame.current
    if (!active || !box) return
    const stay = () => letLeave(editor, false)
    const handleKeyDown = (event: KeyboardEvent) => {
      const { target } = event
      if (!(target instanceof Element) || !box.contains(target)) return
      if (event.key !== 'Escape') {
        if (event.key !== 'Tab' && !ALONGSIDE.has(event.key)) stay()
        return
      }
      if (box.querySelector(HOLDS_OPEN)) return
      // A key that is held down repeats, and is the same press.
      const samePress = event.isComposing || event.repeat
      if (!samePress && isLeaving(editor)) return
      event.preventDefault()
      if (samePress) return
      const inText = target.closest('[contenteditable="true"]') !== null
      if (closeLinkBox(editor, inText)) return
      if (!inText) editor.tf.focus()
      letLeave(editor, true)
    }
    const handleFocusOut = ({ relatedTarget }: FocusEvent) => {
      if (!(relatedTarget instanceof Node) || !box.contains(relatedTarget)) stay()
    }
    window.addEventListener('keydown', handleKeyDown, true)
    box.addEventListener('pointerdown', stay)
    box.addEventListener('focusout', handleFocusOut)
    return () => {
      stay()
      window.removeEventListener('keydown', handleKeyDown, true)
      box.removeEventListener('pointerdown', stay)
      box.removeEventListener('focusout', handleFocusOut)
    }
  }, [editor, active])

  return { frame, hintId: active ? id : undefined }
}

/** The line under the text that says how the keyboard leaves the editor. The text is described by it. */
export function EditorKeysHint({ id }: { readonly id: string }) {
  const { t } = useTranslation('simplix/ui')
  return (
    <p id={id} {...slotAttributes(plateEditorKeysStyle, {})}>
      {t('plateEditor.leaveHint')}
    </p>
  )
}
