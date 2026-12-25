import { type MouseEvent, useCallback, useRef } from "react";

/**
 * Tells a pointer that moved from a list that moved under it. A list scrolled by the arrow keys
 * brings another row under a resting pointer, and the browser reports that row as entered: read as
 * a move, it takes the active row back from the keyboard.
 *
 * @returns whether a mouse move is a real one: its place on the screen is not the last one's
 */
export function usePointerMoved(): (event: MouseEvent) => boolean {
  const last = useRef<{ x: number; y: number } | null>(null);
  return useCallback((event) => {
    const { clientX: x, clientY: y } = event;
    // The first event says only where the pointer rests: a list may have opened under it.
    const moved = last.current !== null && (last.current.x !== x || last.current.y !== y);
    last.current = { x, y };
    return moved;
  }, []);
}
