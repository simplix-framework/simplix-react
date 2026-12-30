
import {
  Trash2,
  Combine,
  SplitSquareHorizontal,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react'
import { useEditorRef, useEditorSelector } from 'platejs/react'
import { useTableMergeState } from '@platejs/table/react'
import {
  insertTableRow,
  insertTableColumn,
  deleteRow,
  deleteColumn,
  deleteTable,
  mergeTableCells,
  splitTableCell,
  getTableAbove,
} from '@platejs/table'

import { cn } from '../../../utils/cn'
import { Button } from '../../../base/controls/button'
import { Separator } from '../../../base/display/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../../../base/overlay/tooltip'
import { partAttributes, slotAttributes } from '../../../design/slot-style'
import { useTranslation } from '@simplix-react/i18n/react'
import {
  plateTableToolbarDangerStyle,
  plateTableToolbarSeparatorStyle,
  plateTableToolbarStyle,
  plateTableToolbarTooltipStyle,
} from './table-floating-toolbar.style'
import { useToolbarStop } from './use-toolbar-stop'

export interface TableFloatingToolbarProps {
  className?: string
}

/**
 * Floating toolbar that appears when cursor is inside a table
 * Shows quick actions for row/column operations
 */
export function TableFloatingToolbar({ className }: TableFloatingToolbarProps) {
  const editor = useEditorRef()
  const { t } = useTranslation("simplix/ui")
  const { canMerge, canSplit } = useTableMergeState()
  const stop = useToolbarStop()

  // Check if cursor is inside a table
  const isInTable = useEditorSelector(
    (editor) => !!getTableAbove(editor),
    []
  )

  // Get table element for positioning
  const tableEntry = useEditorSelector(
    (editor) => getTableAbove(editor),
    []
  )

  // Don't render if not in a table
  if (!isInTable || !tableEntry) {
    return null
  }

  // Row operations
  const handleInsertRowAbove = () => {
    insertTableRow(editor, { before: true })
  }

  const handleInsertRowBelow = () => {
    insertTableRow(editor)
  }

  const handleDeleteRow = () => {
    deleteRow(editor)
  }

  // Column operations
  const handleInsertColumnLeft = () => {
    insertTableColumn(editor, { before: true })
  }

  const handleInsertColumnRight = () => {
    insertTableColumn(editor)
  }

  const handleDeleteColumn = () => {
    deleteColumn(editor)
  }

  // Cell operations
  const handleMergeCells = () => {
    mergeTableCells(editor)
  }

  const handleSplitCell = () => {
    splitTableCell(editor)
  }

  // Table operations
  const handleDeleteTable = () => {
    deleteTable(editor)
  }

  return (
    <TooltipProvider delayDuration={0}>
      <div
        role="toolbar"
        aria-label={t('plateEditor.table.table')}
        {...stop}
        className={cn('flex items-center animate-in fade-in-0 zoom-in-95', className)}
        {...slotAttributes(plateTableToolbarStyle, {})}
      >
        {/* Row operations */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label={t('plateEditor.table.insertRowAbove')}
              onClick={handleInsertRowAbove}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.insertRowAbove')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label={t('plateEditor.table.insertRowBelow')}
              onClick={handleInsertRowBelow}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.insertRowBelow')}
          </TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" className="h-5" {...partAttributes(plateTableToolbarSeparatorStyle, {})} />

        {/* Column operations */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label={t('plateEditor.table.insertColumnLeft')}
              onClick={handleInsertColumnLeft}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.insertColumnLeft')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label={t('plateEditor.table.insertColumnRight')}
              onClick={handleInsertColumnRight}
            >
              <ArrowRight className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.insertColumnRight')}
          </TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" className="h-5" {...partAttributes(plateTableToolbarSeparatorStyle, {})} />

        {/* Cell operations */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label={t('plateEditor.table.mergeCells')}
              onClick={handleMergeCells}
              disabled={!canMerge}
            >
              <Combine className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.mergeCells')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label={t('plateEditor.table.splitCell')}
              onClick={handleSplitCell}
              disabled={!canSplit}
            >
              <SplitSquareHorizontal className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.splitCell')}
          </TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" className="h-5" {...partAttributes(plateTableToolbarSeparatorStyle, {})} />

        {/* Delete operations */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              {...partAttributes(plateTableToolbarDangerStyle, {})}
              aria-label={t('plateEditor.table.deleteRow')}
              onClick={handleDeleteRow}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.deleteRow')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              {...partAttributes(plateTableToolbarDangerStyle, {})}
              aria-label={t('plateEditor.table.deleteColumn')}
              onClick={handleDeleteColumn}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.deleteColumn')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              {...partAttributes(plateTableToolbarDangerStyle, {})}
              aria-label={t('plateEditor.table.deleteTable')}
              onClick={handleDeleteTable}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" {...partAttributes(plateTableToolbarTooltipStyle, {})}>
            {t('plateEditor.table.deleteTable')}
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  )
}
