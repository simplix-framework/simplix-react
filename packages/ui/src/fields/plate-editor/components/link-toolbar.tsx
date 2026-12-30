
import { type ChangeEvent, type FocusEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { Link, Unlink, ExternalLink } from 'lucide-react'
import {
  LinkPlugin,
  submitFloatingLink,
  useFloatingLinkEditState,
  useFloatingLinkEdit,
  useFloatingLinkInsertState,
  useFloatingLinkInsert,
  useFloatingLinkUrlInput,
  useFloatingLinkUrlInputState,
} from '@platejs/link/react'
import { flip, shift, offset } from '@platejs/floating'
import { useEditorPlugin, useEditorReadOnly, useEditorRef, useEditorSelector, usePluginOption } from 'platejs/react'
import { KEYS } from 'platejs'
import { cn } from '../../../utils/cn'
import { partAttributes, slotAttributes } from '../../../design/slot-style'
import { Input } from '../../../base/inputs/input'
import { Button } from '../../../base/controls/button'
import { Separator } from '../../../base/display/separator'
import { useTranslation } from '@simplix-react/i18n/react'
import {
  plateLinkErrorStyle,
  plateLinkInputStyle,
  plateLinkToolbarIconStyle,
  plateLinkToolbarOpenStyle,
  plateLinkToolbarStyle,
  plateLinkUnlinkStyle,
} from './link-toolbar.style'

// Floating options to keep toolbar within editor bounds
const floatingOptions = {
  middleware: [
    offset(8),
    flip({ padding: 12 }),
    shift({ padding: 12 }),
  ],
}

/**
 * Closes the box of a link once its reader goes elsewhere, by a press or with the keyboard, and leaves the focus where they
 * took it (F-S-930). The editor's own way out gives the text the focus back a moment after the press, with its words still
 * chosen: what was typed in the field that was pressed took their place. It hears Enter in every field while the box is open too.
 */
function useLeaveLink() {
  const { api, getOptions } = useEditorPlugin(LinkPlugin)
  const box = useRef<HTMLDivElement>(null)
  const leave = useRef(() => {})
  leave.current = () => {
    const { mode, isEditing } = getOptions()
    if (mode === 'insert' || isEditing) api.floatingLink.hide()
  }
  // The toolbar around the address is the box: a press beside its field, on its own ground, is no way out.
  const holds = (target: EventTarget | null) => target instanceof Node && !!box.current?.parentElement?.contains(target)

  useEffect(() => {
    // Ahead of the editor's own listener, which finds the box closed then and moves no focus.
    const press = (event: PointerEvent) => {
      if (!holds(event.target)) leave.current()
    }
    window.addEventListener('pointerdown', press, true)
    return () => window.removeEventListener('pointerdown', press, true)
  }, [])

  return {
    ref: box,
    // A focus that goes nowhere is a window that was left, or a box that has closed. One that goes to what the box stands in,
    // as a dialog takes it at a press on the ground of the box, has left nothing.
    onBlur: ({ relatedTarget }: FocusEvent) => {
      if (relatedTarget && !holds(relatedTarget) && !relatedTarget.contains(box.current)) leave.current()
    },
  }
}

/**
 * The address of a link and the button that sets it, by a press or by Enter. An address that is none is told under the field,
 * which keeps it. Drawn anew each time its box opens, since it starts from the link it is opened for.
 */
function LinkAddress({ submitLabel }: { readonly submitLabel: string }) {
  const { t } = useTranslation("simplix/ui")
  const editor = useEditorRef()
  const { props, ref } = useFloatingLinkUrlInput(useFloatingLinkUrlInputState())
  const [refused, setRefused] = useState(false)
  const errorId = useId()
  const leaving = useLeaveLink()

  const submit = () => setRefused(!submitFloatingLink(editor))
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    if (event.nativeEvent.isComposing) {
      // The key ends a syllable. The editor hears it on the document, and would set the link with it.
      event.stopPropagation()
      return
    }
    // The form around the editor would be sent by the key.
    event.preventDefault()
    submit()
  }

  return (
    <div {...leaving} className="flex flex-col">
      <div className="flex items-center gap-2">
        <Input
          ref={ref}
          {...props}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            props.onChange?.(event)
            setRefused(false)
          }}
          onKeyDown={handleKeyDown}
          // The editor keeps the text that was chosen while the focus is here.
          data-plate-focus
          inputMode="url"
          autoComplete="off"
          aria-label={t('plateEditor.link.address')}
          aria-invalid={refused || undefined}
          aria-describedby={refused ? errorId : undefined}
          placeholder={t('plateEditor.link.placeholder')}
          className="h-8 w-60"
          {...partAttributes(plateLinkInputStyle, {})}
        />
        <Button type="button" size="sm" variant="default" className="h-8" onClick={submit}>
          <Link className="h-4 w-4" {...slotAttributes(plateLinkToolbarIconStyle, {})} />
          {submitLabel}
        </Button>
      </div>
      {refused ? (
        <p id={errorId} role="alert" {...slotAttributes(plateLinkErrorStyle, {})}>
          {t('plateEditor.link.invalid')}
        </p>
      ) : null}
    </div>
  )
}

/**
 * Floating toolbar for link insertion
 */
export function LinkInsertToolbar() {
  const { t } = useTranslation("simplix/ui")
  const insertState = useFloatingLinkInsertState({ floatingOptions })
  const {
    hidden,
    props: insertProps,
    ref: insertRef,
  } = useFloatingLinkInsert(insertState)
  // The editor calls this box open while a link is changed too, and only hides it: a second address would stand in the page.
  const setting = usePluginOption(LinkPlugin, 'mode') === 'insert'

  return (
    <div
      ref={insertRef}
      className="z-50 flex items-center animate-in fade-in-0 zoom-in-95"
      {...insertProps}
      {...slotAttributes(plateLinkToolbarStyle, {})}
    >
      {hidden || !setting ? null : <LinkAddress submitLabel={t('plateEditor.link.insert')} />}
    </div>
  )
}

/**
 * Floating toolbar for editing existing links
 */
export function LinkEditToolbar() {
  const { t } = useTranslation("simplix/ui")
  const editState = useFloatingLinkEditState({ floatingOptions })
  const {
    props: editProps,
    ref: editRef,
    editButtonProps,
    unlinkButtonProps,
  } = useFloatingLinkEdit(editState)

  const linkUrl = useEditorSelector((editor) => {
    const entry = editor.api.node({ above: true, match: { type: KEYS.link } })
    const node = entry?.[0] as { url?: string } | undefined
    return node?.url
  }, [])

  // The address of the link takes the place of its verbs while it is changed.
  const changing = editState.isEditing

  return (
    <div
      ref={editRef}
      className="z-50 flex items-center animate-in fade-in-0 zoom-in-95"
      {...editProps}
      {...slotAttributes(plateLinkToolbarStyle, {})}
    >
      {changing ? <LinkAddress submitLabel={t('common.save')} /> : (
      <>
      <Button
        size="sm"
        variant="ghost"
        className="h-8"
        {...editButtonProps}
      >
        <Link className="h-4 w-4" {...slotAttributes(plateLinkToolbarIconStyle, {})} />
        {t('plateEditor.link.edit')}
      </Button>
      <Separator orientation="vertical" className="h-6" />
      <Button
        size="sm"
        variant="ghost"
        className="h-8"
        {...partAttributes(plateLinkUnlinkStyle, {})}
        {...unlinkButtonProps}
      >
        <Unlink className="h-4 w-4" {...slotAttributes(plateLinkToolbarIconStyle, {})} />
        {t('plateEditor.link.unlink')}
      </Button>
      <Separator orientation="vertical" className="h-6" />
      <a
        href={linkUrl ?? '#'}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!linkUrl}
        tabIndex={linkUrl ? 0 : -1}
        onClick={(e) => {
          if (!linkUrl) e.preventDefault()
        }}
        className={cn('inline-flex h-8 items-center justify-center', !linkUrl && 'pointer-events-none')}
        {...slotAttributes(plateLinkToolbarOpenStyle, { disabled: !linkUrl })}
      >
        <ExternalLink className="h-4 w-4" />
      </a>
      </>
      )}
    </div>
  )
}

/**
 * Combined floating toolbar for links (renders both insert and edit toolbars)
 * Plate.js handles visibility internally through the floating UI state
 */
export function LinkFloatingToolbar() {
  // A value that is only read has no link to insert or edit. Its toolbars are not drawn, so a page
  // that shows a document gets no tab stop for a toolbar nobody can open.
  const readOnly = useEditorReadOnly()
  if (readOnly) return null
  return (
    <>
      <LinkInsertToolbar />
      <LinkEditToolbar />
    </>
  )
}
