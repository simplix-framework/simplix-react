
import { indent, outdent } from '@platejs/indent'
import { IndentPlugin } from '@platejs/indent/react'
import { moveListItems } from '@platejs/list-classic'
import {
  BulletedListPlugin,
  ListItemContentPlugin,
  ListItemPlugin,
  ListPlugin,
  NumberedListPlugin,
} from '@platejs/list-classic/react'
import { KEYS } from 'platejs'

import {
  BulletedListElement,
  NumberedListElement,
  ListItemElement,
  ListItemContentElement,
} from '../components/list-node'
import { isApplePlatform } from '../../../utils/key-hint'

/**
 * The indent of a paragraph, a heading and a quote, by Ctrl+] and Ctrl+[ (Cmd on a Mac).
 *
 * <p>Tab is the browser's there and goes to the next field: taken for the indent, it left a reader who works by the keyboard
 * no way out of the editor. The plugins of a list, a table and a code block, which are asked ahead of this one, take it.
 */
export const IndentKit = [
  IndentPlugin.configure({
    handlers: {
      onKeyDown: ({ editor, event }) => {
        const modified = isApplePlatform() ? event.metaKey : event.ctrlKey
        if (!modified || event.altKey || event.shiftKey || (event.key !== ']' && event.key !== '[')) return
        event.preventDefault()
        const increase = event.key === ']'
        if (editor.api.some({ match: { type: editor.getType(KEYS.li) } })) moveListItems(editor, { increase })
        else if (increase) indent(editor)
        else outdent(editor)
        return true
      },
    },
    inject: {
      targetPlugins: [
        ...KEYS.heading,
        KEYS.p,
        KEYS.blockquote,
      ],
    },
  }).overrideEditor(() => ({ transforms: { tab: () => false } })),
]

/**
 * List functionality (Classic HTML lists: ul, ol, li)
 * Includes: Bullet list, Numbered list with indentation support
 */
export const ListKit = [
  ...IndentKit,
  ListPlugin,
  ListItemContentPlugin.withComponent(ListItemContentElement),
  BulletedListPlugin.configure({
    node: { component: BulletedListElement },
    shortcuts: { toggle: { keys: 'mod+alt+5' } },
  }),
  NumberedListPlugin.configure({
    node: { component: NumberedListElement },
    shortcuts: { toggle: { keys: 'mod+alt+6' } },
  }),
  ListItemPlugin.withComponent(ListItemElement),
]
