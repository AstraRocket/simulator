import type { ComponentNode, RocketTree } from '../engine/openRocketEngine';
import { collectNodes, findNode as findNodeIn, findSiblings, findWithParent, stageNodes } from './treeWalk';
import { isRecoveryDevice } from './componentKinds';

/** Finders over a whole design; `treeWalk` holds the same walks over a list of nodes. */
export function findNode(tree: RocketTree, id: string): ComponentNode | null {
  return findNodeIn(tree.components, id);
}

export function findMounts(tree: RocketTree): ComponentNode[] {
  return collectNodes(tree.components, (n) => n.motorMount === true);
}

export function findRecoveryDevices(tree: RocketTree): ComponentNode[] {
  return collectNodes(tree.components, (n) => isRecoveryDevice(n.type));
}

/** Pre-order matches the kernel's stage numbering and the `.ork`'s `<stage number="n">`. */
export function findStages(tree: RocketTree): ComponentNode[] {
  return collectNodes(tree.components, (n) => n.type === 'stage' || n.type === 'parallelstage');
}

export function findSeparators(tree: RocketTree): ComponentNode[] {
  return [
    ...stageNodes(tree)
      .filter((n) => typeof n.id === 'string')
      .slice(1),
    ...collectNodes(tree.components, (n) => n.type === 'parallelstage'),
  ];
}

export function siblingIndex(tree: RocketTree, id: string): { index: number; count: number } | null {
  const hit = findSiblings(tree.components, id);
  return hit ? { index: hit.index, count: hit.siblings.length } : null;
}

export function findParent(tree: RocketTree, id: string): ComponentNode | null {
  return findWithParent(tree.components, id)?.parent ?? null;
}

export function recoveryDevices(tree: RocketTree, stageId: string): ComponentNode[] {
  const stage = findNode(tree, stageId);
  if (!stage?.children) return [];
  return collectNodes(stage.children, (n) => isRecoveryDevice(n.type));
}

/** App-only (OpenRocket has only the drogue flag); it flies nothing. */
export const MAIN_DEVICE_KEY = 'mainDevice';

export function stageMain(devices: readonly ComponentNode[]): ComponentNode | undefined {
  if (!devices.some((d) => d['drogue'] === true)) return undefined;
  const others = devices.filter((d) => d['drogue'] !== true);
  return others.find((d) => d[MAIN_DEVICE_KEY] === true) ?? others[0];
}

export function isFirstStage(tree: RocketTree, id: string): boolean {
  const stages = stageNodes(tree);
  return stages.length > 0 && stages[0]!.id === id;
}
