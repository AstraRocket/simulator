import { must } from '../app/must';
import type { RocketTree } from '../../engine/openRocketEngine';
import { canHost } from '../../tree/componentKinds';
import { editCopy } from './treeEdit';
import { findNode } from '../../tree/findParts';
import { dropArrivingFlags, type PastePlace } from './clipboard';
import { findSiblings, findWithParent, lineageOf } from '../../tree/treeWalk';

/** Where a dragged part lands against a row: beside it, last inside it, or first inside it. */
export type DropZone = 'before' | 'after' | 'inside' | 'first';

/** Null when the part cannot go there, including into its own subtree. */
export function dropPlace(tree: RocketTree, dragId: string, targetId: string, zone: DropZone): PastePlace | null {
  if (dragId === targetId) return null;
  const drag = findNode(tree, dragId);
  const lineage = lineageOf(tree.components, targetId);
  if (!drag || !lineage.length || lineage.some((n) => n.id === dragId)) return null;
  const target = lineage[0]!;
  if (zone === 'inside' || zone === 'first') {
    if (!canHost(target.type, drag.type)) return null;
    return { parentId: targetId, index: zone === 'first' ? 0 : (target.children?.length ?? 0) };
  }
  const parent = lineage[1] ?? null;
  if (!canHost(parent ? parent.type : 'rocket', drag.type)) return null;
  const at = (parent ? (parent.children ?? []) : tree.components).indexOf(target);
  return { parentId: parent ? (parent.id as string) : null, index: zone === 'before' ? at : at + 1 };
}

/** Moves the part with its whole subtree, keeping every id. Returns the same tree when nothing moves. */
export function moveNodeTo(tree: RocketTree, id: string, place: PastePlace): RocketTree {
  const from = findWithParent(tree.components, id);
  if (!from) return tree;
  let index = place.index;
  if ((from.parent?.id ?? null) === place.parentId) {
    const fromIndex = (from.parent ? (from.parent.children ?? []) : tree.components).indexOf(from.node);
    // Taking the part out first shifts every later sibling up by one.
    if (index > fromIndex) index--;
    if (index === fromIndex) return tree;
  }
  return editCopy(tree, (next) => {
    const hit = must(findSiblings(next.components, id), 'moved part');
    const node = hit.siblings.splice(hit.index, 1)[0]!;
    const dest = place.parentId
      ? (must(findNode(next, place.parentId), 'drop parent').children ??= [])
      : next.components;
    dest.splice(index, 0, node);
    dropArrivingFlags(next, node);
  });
}
