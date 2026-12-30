
import {
  TablePlugin,
  TableRowPlugin,
  TableCellPlugin,
  TableCellHeaderPlugin,
} from '@platejs/table/react'

import { getCellTypes, getNextTableCell, getPreviousTableCell, getTableEntries } from '@platejs/table'
import { createPlatePlugin, type AnyPlatePlugin } from 'platejs/react'

import {
  TableElement,
  TableRowElement,
  TableCellElement,
  TableHeaderCellElement,
} from '../components/table-node'

/**
 * Table kit options
 */
export interface TableKitOptions {
  /** Initial table width in pixels (default: 100%) */
  initialTableWidth?: number
  /** Minimum column width in pixels (default: 48) */
  minColumnWidth?: number
  /** Disable cell merging (default: false - merging enabled) */
  disableMerge?: boolean
}

/**
 * Lets Tab leave a table past its last cell, and Shift+Tab past its first one. The table's own plugin takes the key there too
 * and moves nowhere.
 */
const TableEdgePlugin = createPlatePlugin({ key: 'tableEdge' }).overrideEditor(({ editor, tf: { tab } }) => ({
  transforms: {
    tab: (options) => {
      const entries = getTableEntries(editor)
      const cells = editor.selection ? [...editor.api.nodes({ at: editor.selection, match: { type: getCellTypes(editor) } })] : []
      // Tab over several chosen cells lets them go first.
      if (entries && cells.length <= 1) {
        const { cell, row } = entries
        const beside = (options.reverse ? getPreviousTableCell : getNextTableCell)(editor, cell, cell[1], row)
        if (!beside) return false
      }
      return tab(options)
    },
  },
}))

/**
 * Create table kit with custom options
 */
export const createTableKit = (options?: TableKitOptions): AnyPlatePlugin[] => {
  const {
    initialTableWidth,
    minColumnWidth = 48,
    disableMerge = false,
  } = options || {}

  return [
    TablePlugin.configure({
      node: { component: TableElement },
      options: {
        initialTableWidth,
        minColumnWidth,
        disableMerge,
      },
    }),
    TableEdgePlugin,
    TableRowPlugin.withComponent(TableRowElement),
    TableCellPlugin.withComponent(TableCellElement),
    TableCellHeaderPlugin.withComponent(TableHeaderCellElement),
  ]
}

/**
 * Table functionality with default options
 * Features:
 * - Cell merging enabled
 * - Minimum column width: 48px
 * - Row/column insert/delete operations
 */
export const TableKit: AnyPlatePlugin[] = createTableKit()
