import type { ComponentNode, RocketTree } from '../engine/types';
import { mapTreePreserving } from './treeWalk';

export const FAIRING_SHAPES = ['streamlined', 'halfround', 'box'] as const;
export type FairingEnd = (typeof FAIRING_SHAPES)[number];

const asEnd = (v: unknown): FairingEnd | null =>
  typeof v === 'string' && (FAIRING_SHAPES as readonly string[]).includes(v) ? (v as FairingEnd) : null;

/** A fairing's two ends. An end with no shape stored is half-round, as astra builds it. */
export function fairingEnds(n: ComponentNode): { fore: FairingEnd; aft: FairingEnd } {
  return { fore: asEnd(n['fairingForeShape']) ?? 'halfround', aft: asEnd(n['fairingAftShape']) ?? 'halfround' };
}

/**
 * Writes both ends of each fairing that stores the single `fairingShape` both ends share, or an end that is not a
 * shape, and drops `fairingShape`. Each end takes its own shape, else that one, else half-round, as astra reads them
 * (`fairing_ends` in engine-astra/kernel/src/front/attachments.rs), so the shapes flown are unchanged and the app
 * reads the two keys alone. Runs first in `settleSizes`, which every design passes through.
 */
export function withFairingEnds(tree: RocketTree): RocketTree {
  const components = mapTreePreserving(
    tree.components,
    (n) => {
      if (n.type !== 'fairing') return n;
      const unreadable = (key: string) => key in n && asEnd(n[key]) === null;
      if (!('fairingShape' in n) && !unreadable('fairingForeShape') && !unreadable('fairingAftShape')) return n;
      const legacy = asEnd(n['fairingShape']) ?? 'halfround';
      const { fairingShape: _dropped, ...rest } = n;
      return {
        ...rest,
        fairingForeShape: asEnd(n['fairingForeShape']) ?? legacy,
        fairingAftShape: asEnd(n['fairingAftShape']) ?? legacy,
      };
    },
    'pre',
  );
  return components === tree.components ? tree : { ...tree, components };
}
