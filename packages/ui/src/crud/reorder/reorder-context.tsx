import { closestCenter, DndContext, type Announcements, type DndContextProps, type UniqueIdentifier } from "@dnd-kit/core";
import { useTranslation } from "@simplix-react/i18n/react";
import { useEffect, useRef } from "react";

/** Props for {@link ReorderContext}: the drag context's own, without what this one states. */
export interface ReorderContextProps extends Omit<DndContextProps, "accessibility"> {
  /** The keys of the members, in the order they are drawn. */
  ids: readonly string[];
  /** What a member is called on the screen. Without one it is spoken of by its place, never by its key. */
  nameOf: (id: string) => string | undefined;
  /** How a member is moved with the keyboard. The default says Space or Enter picks it up. */
  instructions?: string;
}

/** Marks an Escape as taken, which keeps the overlay the list stands in open. */
function takeEscape(event: KeyboardEvent): void {
  if (event.key === "Escape") event.preventDefault();
}

/**
 * The drag context of a list whose members change their order, spoken in the reader's language: a
 * member is announced by its name and its place among how many. The library's own sentences are
 * English and name a member by its key.
 *
 * <p>Escape while a member is held ends the move alone. The overlays read the key before the drag
 * does, so a dialog closed under the reader who only wanted the member back.
 */
export function ReorderContext({ ids, nameOf, instructions, onDragStart, onDragEnd, onDragCancel, collisionDetection = closestCenter, children, ...context }: ReorderContextProps) {
  const { t } = useTranslation("simplix/ui");
  // The place that was spoken last: picking a member up reports it over itself, which is no move.
  const spoken = useRef(0);
  const release = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => release.current?.(), []);

  const hold = () => {
    release.current?.();
    window.addEventListener("keydown", takeEscape, true);
    release.current = () => {
      window.removeEventListener("keydown", takeEscape, true);
      release.current = undefined;
    };
  };

  const placeOf = (id: UniqueIdentifier): number => ids.indexOf(String(id)) + 1;
  const said = (id: UniqueIdentifier): string => nameOf(String(id)) || t("tree.reorderPlace", { position: placeOf(id) });
  const total = ids.length;
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      spoken.current = placeOf(active.id);
      return t("tree.reorderPicked", { name: said(active.id), position: spoken.current, total });
    },
    onDragOver: ({ active, over }) => {
      if (!over || placeOf(over.id) === spoken.current) return undefined;
      spoken.current = placeOf(over.id);
      return t("tree.reorderMoved", { name: said(active.id), position: spoken.current, total });
    },
    onDragEnd: ({ active, over }) =>
      over ? t("tree.reorderDropped", { name: said(active.id), position: placeOf(over.id), total }) : t("tree.reorderCancelled", { name: said(active.id) }),
    onDragCancel: ({ active }) => t("tree.reorderCancelled", { name: said(active.id) }),
  };

  return (
    <DndContext
      {...context}
      collisionDetection={collisionDetection}
      onDragStart={(event) => {
        hold();
        onDragStart?.(event);
      }}
      onDragEnd={(event) => {
        release.current?.();
        onDragEnd?.(event);
      }}
      onDragCancel={(event) => {
        release.current?.();
        onDragCancel?.(event);
      }}
      accessibility={{ announcements, screenReaderInstructions: { draggable: instructions ?? t("tree.reorderInstructions") } }}
    >
      {children}
    </DndContext>
  );
}
