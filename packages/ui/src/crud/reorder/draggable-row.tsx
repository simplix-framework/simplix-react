import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { flexRender } from "@tanstack/react-table";
import type { Row } from "@tanstack/react-table";

import { partAttributes } from "../../design/slot-style";
import { cn } from "../../utils/cn";
import { type ColumnSizing, type ColumnWidths, cellFitClass, columnAlignClass, columnPinProps, sizedCellProps } from "../list/column-widths";
import { useFlatUIComponents } from "../../provider/ui-provider";
import type { ReorderConfig } from "../shared";
import { rowClickHandler, rowClickIgnoreForColumn, rowClickIgnoreProps } from "../shared";
import { DragHandleCell } from "./drag-handle";
import { draggableRowHandleCellStyle, draggableRowStyle } from "./draggable-row.style";

interface DraggableRowProps<T> {
  row: Row<T>;
  rowId: string;
  /** What the row is called, for its handle. */
  name?: string;
  isActive?: boolean;
  isSelected?: boolean;
  isDragEnabled: boolean;
  reorderConfig: ReorderConfig<T>;
  onRowClick?: (row: T) => void;
  /** Widths the reader has set, so a sized column's cell is released the same way. */
  columnWidths?: ColumnWidths;
}

export function DraggableRow<T>({
  row,
  rowId,
  name,
  isActive,
  isSelected,
  isDragEnabled,
  reorderConfig,
  onRowClick,
  columnWidths,
}: DraggableRowProps<T>) {
  const { TableCell, TableRow } = useFlatUIComponents();
  const canDrag = isDragEnabled && (reorderConfig.canDrag?.(row.original) ?? true);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: rowId,
    disabled: !canDrag,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <TableRow
      ref={setNodeRef}
      style={style}
      className={cn(
        isDragging && "z-10",
        onRowClick && "cursor-pointer",
      )}
      onClick={rowClickHandler(row.original, onRowClick)}
      data-testid={`list-row-${rowId}`}
      {...partAttributes(draggableRowStyle, { selected: !!isSelected, active: !!isActive, dragging: isDragging })}
    >
      <TableCell className="w-10" {...rowClickIgnoreProps} {...partAttributes(draggableRowHandleCellStyle, {})}>
        <DragHandleCell
          name={name}
          disabled={!canDrag}
          listeners={listeners}
          attributes={attributes}
        />
      </TableCell>
      {row.getVisibleCells().map((cell) => (
        <TableCell
          key={cell.id}
          className={cn(cellFitClass(cell.column.columnDef.meta as ColumnSizing | undefined), columnAlignClass(cell.column.columnDef.meta as ColumnSizing | undefined))}
          {...columnPinProps(cell.column.columnDef.meta as ColumnSizing | undefined)}
          {...rowClickIgnoreForColumn(cell.column.id)}
          {...sizedCellProps(
            cell.column.id,
            columnWidths ?? {},
            cell.column.columnDef.meta as ColumnSizing | undefined,
          )}
        >
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
      ))}
    </TableRow>
  );
}
