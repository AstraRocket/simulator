import type { RocketTree } from '../../src/engine/types';
import { parentStartOf } from '../../src/tree/axialRebase';
import { finTabLimit } from '../../src/tree/finPlanform';
import { bodyTubeRadius } from '../../src/tree/nodeProps';
import { findWithParent } from '../../src/tree/treeWalk';
import { isPlanarFinSet } from '../../src/tree/tubefins';

/** The tab depth limit for a planar fin set, or the body tube radius for other children. */
export function parentRadiusOf(tree: RocketTree, nodeId: string): number | null {
  for (const stage of tree.components) {
    const hit = findWithParent(stage.children ?? [], nodeId, stage);
    if (!hit) continue;
    if (!hit.parent) return null;
    if (isPlanarFinSet(hit.node.type)) return finTabLimit(hit.node, hit.parent, parentStartOf(tree, hit.parent));
    return hit.parent.type === 'bodytube' ? bodyTubeRadius(hit.parent) : null;
  }
  return null;
}
