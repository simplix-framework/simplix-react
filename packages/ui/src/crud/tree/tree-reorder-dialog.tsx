import { closestCenter, DndContext, type Announcements, type DragEndEvent, KeyboardSensor, MouseSensor, TouchSensor, type UniqueIdentifier, useSensor, useSensors } from "@dnd-kit/core";
import { ActionBar } from "../shared/action-bar";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslation } from "@simplix-react/i18n/react";
import { useCallback, useState, type ReactNode } from "react";

import { Stack } from "../../primitives";
import { cn } from "../../utils/cn";
import { slotAttributes } from "../../design/slot-style";
import {
  treeReorderEmptyStyle,
  treeReorderGripStyle,
  treeReorderItemStyle,
  treeReorderLabelStyle,
  treeReorderListStyle,
} from "./tree-reorder-dialog.style";
import { useFlatUIComponents } from "../../provider/ui-provider";
import type { TreeReorderConfig } from "./tree-types";

// ── Grip icon ──

function GripIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" className="shrink-0" aria-hidden="true">
      <circle cx="5" cy="4" r="1.5" />
      <circle cx="11" cy="4" r="1.5" />
      <circle cx="5" cy="8" r="1.5" />
      <circle cx="11" cy="8" r="1.5" />
      <circle cx="5" cy="12" r="1.5" />
      <circle cx="11" cy="12" r="1.5" />
    </svg>
  );
}

// ── Sortable item ──

interface SortableItemProps {
  id: string;
  label: string | ReactNode;
  /** What a screen reader calls the row: its name, or its place in the list where the name is not text. */
  name: string;
}

function SortableItem({ id, label, name }: SortableItemProps) {
  const { t } = useTranslation("simplix/ui");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn("flex items-center", isDragging && "z-10")}
      {...slotAttributes(treeReorderItemStyle, { dragging: isDragging })}
    >
      <button
        type="button"
        aria-label={t("tree.reorderItem", { name })}
        className="cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
        {...slotAttributes(treeReorderGripStyle, {})}
      >
        <GripIcon />
      </button>
      <span className="truncate" {...slotAttributes(treeReorderLabelStyle, {})}>{label}</span>
    </div>
  );
}

// ── TreeReorderDialog ──

export interface TreeReorderDialogProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentId: string | null;
  siblings: T[];
  config: TreeReorderConfig<T>;
  getDisplayName: (item: T) => string | ReactNode;
  title?: string;
  description?: string;
}

export function TreeReorderDialog<T>({
  open,
  onOpenChange,
  parentId,
  siblings,
  config,
  getDisplayName,
  title,
  description,
}: TreeReorderDialogProps<T>) {
  const { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  const idField = config.idField ?? ("id" as keyof T & string);

  const [items, setItems] = useState(() =>
    siblings.map((s) => ({
      id: String((s as Record<string, unknown>)[idField]),
      data: s,
    })),
  );

  // Reset items when dialog opens with new siblings
  const [prevSiblings, setPrevSiblings] = useState(siblings);
  if (siblings !== prevSiblings) {
    setPrevSiblings(siblings);
    setItems(
      siblings.map((s) => ({
        id: String((s as Record<string, unknown>)[idField]),
        data: s,
      })),
    );
  }

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    // Space or Enter on a grip picks the row up, the arrow keys move it and Space or Enter drops it.
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // A row is announced by the name the list shows, never by its key, and by its place where the name is not text.
  const nameOf = (id: UniqueIdentifier): string => {
    const at = items.findIndex((item) => item.id === String(id));
    const shown = at === -1 ? undefined : getDisplayName(items[at]!.data);
    return typeof shown === "string" && shown !== "" ? shown : t("tree.reorderPlace", { position: at + 1 });
  };
  const placeOf = (id: UniqueIdentifier): number => items.findIndex((item) => item.id === String(id)) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("tree.reorderPicked", { name: nameOf(active.id), position: placeOf(active.id), total: items.length }),
    onDragOver: ({ active, over }) => (over ? t("tree.reorderMoved", { name: nameOf(active.id), position: placeOf(over.id), total: items.length }) : undefined),
    onDragEnd: ({ active, over }) => (over ? t("tree.reorderDropped", { name: nameOf(active.id), position: placeOf(over.id), total: items.length }) : t("tree.reorderCancelled", { name: nameOf(active.id) })),
    onDragCancel: ({ active }) => t("tree.reorderCancelled", { name: nameOf(active.id) }),
  };

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setItems((prev) => {
      const oldIndex = prev.findIndex((item) => item.id === String(active.id));
      const newIndex = prev.findIndex((item) => item.id === String(over.id));
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }, []);

  const handleConfirm = useCallback(() => {
    config.onReorder(
      parentId,
      items.map((item) => item.data),
    );
    onOpenChange(false);
  }, [config, parentId, items, onOpenChange]);

  const sortableIds = items.map((item) => item.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title ?? t("tree.reorderTitle")}</DialogTitle>
          <DialogDescription>{description ?? t("tree.reorderDescription")}</DialogDescription>
        </DialogHeader>
        <div className="max-h-72 overflow-y-auto" {...slotAttributes(treeReorderListStyle, {})}>
          {items.length <= 1 ? (
            <p {...slotAttributes(treeReorderEmptyStyle, {})}>{t("tree.reorderEmpty")}</p>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
              accessibility={{ announcements, screenReaderInstructions: { draggable: t("tree.reorderInstructions") } }}
            >
              <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                <Stack gap="xs">
                  {items.map((item) => (
                    <SortableItem
                      key={item.id}
                      id={item.id}
                      label={getDisplayName(item.data)}
                      name={nameOf(item.id)}
                    />
                  ))}
                </Stack>
              </SortableContext>
            </DndContext>
          )}
        </div>
        <DialogFooter>
          {/* Applying the new order saves it: the standard group's commit, then the way out. */}
          <ActionBar
            confirm={items.length > 1 ? { label: t("tree.confirm"), onClick: handleConfirm } : undefined}
            exit={{ label: items.length <= 1 ? t("common.close") : t("common.cancel"), onClick: () => onOpenChange(false) }}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
