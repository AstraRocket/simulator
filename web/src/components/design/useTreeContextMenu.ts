import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';

export interface MenuAt {
  id: string;
  x: number;
  y: number;
}

/** iOS sends no `contextmenu`, so a held touch opens the menu itself. */
const LONG_PRESS_MS = 500;
const PRESS_SLOP_PX = 10;

const rowOf = (target: EventTarget): HTMLElement | null =>
  (target as HTMLElement).closest<HTMLElement>('[data-tree-row]');

/** Right-click, the menu key or Shift+F10, or a long press on a row selects it and opens the menu there. */
export function useTreeContextMenu(enabled: boolean, onSelect?: (id: string) => void) {
  const [at, setAt] = useState<MenuAt | null>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => cancelPress, []);

  if (!enabled) return { at: null, close: () => {}, returnRef, handlers: {} };

  // Android also sends `contextmenu` after the hold; setting the same place twice is harmless.
  const openAt = (row: HTMLElement, x: number, y: number) => {
    const id = row.getAttribute('data-id');
    if (!id) return;
    returnRef.current = row;
    onSelect?.(id);
    setAt({ id, x, y });
  };

  const handlers = {
    onContextMenu: (e: MouseEvent<HTMLDivElement>) => {
      const row = rowOf(e.target);
      if (!row) return;
      e.preventDefault();
      cancelPress();
      // From the keyboard the point can be anywhere, so the menu opens under the row instead.
      const box = row.getBoundingClientRect();
      const onRow = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
      openAt(row, onRow ? e.clientX : box.left + 24, onRow ? e.clientY : box.bottom);
    },
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'touch') return;
      const row = rowOf(e.target);
      if (!row) return;
      cancelPress();
      const { clientX: x, clientY: y } = e;
      press.current = {
        x,
        y,
        timer: window.setTimeout(() => {
          press.current = null;
          openAt(row, x, y);
        }, LONG_PRESS_MS),
      };
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const p = press.current;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > PRESS_SLOP_PX) cancelPress();
    },
    onPointerUp: cancelPress,
    onPointerCancel: cancelPress,
  };
  return { at, close: () => setAt(null), returnRef, handlers };
}
