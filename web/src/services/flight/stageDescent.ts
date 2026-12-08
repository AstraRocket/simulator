import type { ComponentNode, RocketTree } from '../../engine/types';
import { withoutIgnored } from '../design/engineTree';
import { configuredTree, designSeparation, stageFlies, type FlightConfig } from './flightConfigs';
import { seatedMotors } from './powerClass';

/** The stage that holds `id` among the stages the kernel builds; null outside a stage or inside a booster pod. */
export function deviceStageIndex(tree: RocketTree, id: string): number | null {
  const stages = builtStages(tree);
  const holds = (n: ComponentNode): boolean =>
    n.id === id || (n.type !== 'parallelstage' && (n.children ?? []).some(holds));
  const i = stages.findIndex((s) => (s.children ?? []).some(holds));
  return i < 0 ? null : i;
}

// In the kernel's order, ignored stages left out: `stageFigures` weighs these.
const builtStages = (tree: RocketTree): ComponentNode[] =>
  tree.components.every((c) => c.type === 'stage') ? withoutIgnored(tree.components) : [];

// `n` is from the configured tree, so a configuration's separation is already on it.
const holdsJoinedPod = (n: ComponentNode, config: FlightConfig): boolean =>
  n.type === 'parallelstage'
    ? typeof n.id === 'string' && stageFlies(config, n.id) && designSeparation(n).separationEvent === 'never'
    : (n.children ?? []).some((c) => holdsJoinedPod(c, config));

export interface StageDescent {
  /** kg: the stages that come down together, dry, with their own motors burned out. */
  mass: number;
  /** The one stage that comes down alone, or null when it stays joined to another. */
  alone: { index: number; name: string } | null;
}

/**
 * With no flight to read: what comes down with the stage at `index`. A stage joins the one above it when it never
 * separates. Null when that is the whole rocket, the engine weighs too few stages, or a booster pod that never
 * separates comes down with it. A pod that separates is not counted.
 */
export function stageDescent(
  tree: RocketTree,
  config: FlightConfig,
  index: number,
  stageMasses: readonly number[],
): StageDescent | null {
  const flown = configuredTree(tree, config);
  const all = builtStages(flown);
  const stage = all[index];
  if (!stage || typeof stage.id !== 'string' || !stageFlies(config, stage.id)) return null;
  const flying = all.map((s, i) => ({ s, i })).filter(({ s }) => typeof s.id === 'string' && stageFlies(config, s.id));
  if (flying.length < 2) return null;
  const at = flying.findIndex((f) => f.i === index);
  const joined = (k: number) => designSeparation(flying[k]!.s).separationEvent === 'never';
  let top = at;
  while (top > 0 && joined(top)) top--;
  let bottom = at;
  while (bottom < flying.length - 1 && joined(bottom + 1)) bottom++;
  if (top === 0 && bottom === flying.length - 1) return null;

  const body = flying.slice(top, bottom + 1);
  // The engine weighs no booster pod, so one that rides down with the body leaves the whole rocket as the estimate.
  if (body.some(({ s }) => (s.children ?? []).some((n) => holdsJoinedPod(n, config)))) return null;
  let mass = 0;
  for (const { i } of body) {
    const m = stageMasses[i];
    if (m == null || !(m > 0)) return null;
    mass += m;
  }
  const ids = new Set(body.map(({ s }) => s.id as string));
  for (const m of seatedMotors(tree, config)) {
    if (m.stageId == null || !ids.has(m.stageId)) continue;
    const masses = m.spec.masses;
    mass += (masses?.length ? masses[masses.length - 1]! : 0) * m.count;
  }
  return {
    mass,
    alone: body.length === 1 ? { index, name: typeof stage.name === 'string' ? stage.name : '' } : null,
  };
}
