import type { ComponentNode, RocketTree } from '../engine/types';
import { clusterCount } from './cluster';
import { KERNEL_DEFAULTS } from './kernelDefaults';
import { countOf } from './nodeProps';

// How many copies the kernel places of this node, and so of everything inside it (ComponentFactory.instancesOf).
export function instancesOf(n: ComponentNode): number {
  switch (n.type) {
    case 'podset':
    case 'parallelstage':
      return countOf(n, 'instanceCount', KERNEL_DEFAULTS[n.type].instanceCount);
    case 'launchlug':
    case 'railbutton':
    case 'centeringring':
    case 'bulkhead':
    case 'engineblock':
      return countOf(n, 'instanceCount', 1);
    case 'trapezoidfinset':
    case 'ellipticalfinset':
    case 'freeformfinset':
      return countOf(n, 'finCount', 3);
    case 'tubefinset':
      return countOf(n, 'finCount', 6);
    case 'innertube':
      return clusterCount(n['cluster'] as string | undefined);
    default:
      return 1;
  }
}

/** How many copies the kernel places of everything a part sits in: pod sets, boosters and clustered tubes. */
export function enclosingCopies(tree: RocketTree, nodeId: string): number {
  const walk = (nodes: readonly ComponentNode[] | undefined, copies: number): number | null => {
    for (const n of nodes ?? []) {
      if (n.id === nodeId) return copies;
      const inside = walk(n.children, copies * instancesOf(n));
      if (inside !== null) return inside;
    }
    return null;
  };
  return walk(tree.components, 1) ?? 1;
}
