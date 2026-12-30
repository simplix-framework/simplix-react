
import { createPlatePlugin } from 'platejs/react'

/** The editors the reader pressed Escape in: the next Tab goes on from them, whatever it would do at the caret. */
const leaving = new WeakSet<object>()

/** Lets the next Tab or Shift+Tab leave the editor, or takes that back. */
export function letLeave(editor: object, leaves: boolean): void {
  if (leaves) leaving.add(editor)
  else leaving.delete(editor)
}

/** Whether the next Tab leaves the editor. */
export const isLeaving = (editor: object): boolean => leaving.has(editor)

/**
 * Gives Tab back to the browser once Escape was pressed in the editor (`useEditorKeys`), also in a list, a table and a code
 * block, which use the key themselves. A plugin is asked ahead of the ones it is listed after, so this kit stands last.
 */
export const LeaveKit = [
  createPlatePlugin({ key: 'leaveEditor' }).overrideEditor(({ editor, tf: { tab } }) => ({
    transforms: { tab: (options) => (isLeaving(editor) ? false : tab(options)) },
  })),
]
