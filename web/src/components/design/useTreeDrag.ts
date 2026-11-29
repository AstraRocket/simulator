import { useRef, useState, type DragEvent } from 'react';
import type { RocketTree } from '../../engine/openRocketEngine';
import type { PastePlace } from '../../services/design/clipboard';
import { dropPlace, type DropZone } from '../../services/design/treeMove';

export interface DropMark {
  id: string;
  zone: DropZone;
}

const DRAG_TYPE = 'application/x-astrarocket-part';

const rowOf = (e: DragEvent): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('[data-tree-row]');

/**
 * The row's top quarter drops before it, the bottom quarter after it, the middle inside it; each
 * falls back to its neighbor when the part cannot go there. An expanded row's lower edge reads as
 * its first child, since that is the row drawn right below it.
 */
function resolveDrop(
  tree: RocketTree,
  dragId: string,
  row: HTMLElement,
  clientY: number,
): { mark: DropMark; place: PastePlace } | null {
  const id = row.getAttribute('data-id');
  if (!id) return null;
  const box = row.getBoundingClientRect();
  const f = box.height > 0 ? (clientY - box.top) / box.height : 0.5;
  const open = row.getAttribute('data-haskids') === '1' && row.getAttribute('data-collapsed') !== '1';
  const lower: DropZone[] = open ? ['first', 'after'] : ['after'];
  const zones: DropZone[] =
    f < 0.25
      ? ['before', 'inside']
      : f > 0.75
        ? [...lower, 'inside']
        : ['inside', ...(f < 0.5 ? ['before' as const] : lower)];
  for (const zone of zones) {
    const place = dropPlace(tree, dragId, id, zone);
    if (place) return { mark: { id, zone }, place };
  }
  return null;
}

/** Drag-and-drop on the tree's rows, delegated from the tree element. Ignores drags that did not start on a row. */
export function useTreeDrag(tree: RocketTree, onMove?: (id: string, place: PastePlace, mark: DropMark) => void) {
  const dragId = useRef<string | null>(null);
  const [mark, setMark] = useState<DropMark | null>(null);
  const show = (next: DropMark | null) => setMark((m) => (m?.id === next?.id && m?.zone === next?.zone ? m : next));
  const end = () => {
    dragId.current = null;
    show(null);
  };

  if (!onMove) return { mark: null, handlers: {} };

  const target = (e: DragEvent) => {
    const row = rowOf(e);
    return dragId.current && row ? resolveDrop(tree, dragId.current, row, e.clientY) : null;
  };

  const handlers = {
    onDragStart: (e: DragEvent<HTMLDivElement>) => {
      const id = rowOf(e)?.getAttribute('data-id');
      if (!id) return;
      dragId.current = id;
      e.dataTransfer.effectAllowed = 'move';
      // Firefox starts no drag without data.
      e.dataTransfer.setData(DRAG_TYPE, id);
    },
    onDragOver: (e: DragEvent<HTMLDivElement>) => {
      if (!dragId.current) return;
      const hit = target(e);
      show(hit?.mark ?? null);
      if (!hit) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    },
    onDragLeave: (e: DragEvent<HTMLDivElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) show(null);
    },
    onDrop: (e: DragEvent<HTMLDivElement>) => {
      const id = dragId.current;
      const hit = target(e);
      end();
      if (!id || !hit) return;
      e.preventDefault();
      onMove(id, hit.place, hit.mark);
    },
    onDragEnd: end,
  };
  return { mark, handlers };
}

/** An inset line or ring on the marked row, so marking it never shifts the rows around it. */
export function dropMarkStyle(mark: DropMark | null | undefined, id: string | undefined): string | undefined {
  const c = 'var(--color-accent-400)';
  switch (mark && mark.id === id ? mark.zone : undefined) {
    case 'before':
      return `inset 0 2px 0 0 ${c}`;
    case 'after':
    case 'first':
      return `inset 0 -2px 0 0 ${c}`;
    case 'inside':
      return `inset 0 0 0 2px ${c}`;
    default:
      return undefined;
  }
}
