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

// In the kernel's order, ignored stages left out.
const builtStages = (tree: RocketTree): ComponentNode[] =>
  tree.components.every((c) => c.type === 'stage') ? withoutIgnored(tree.components) : [];

/**
 * Adds to `out` every booster under `n` that comes down with it: one that flies and never separates, and the boosters
 * that come down with that one. `n` is from the configured tree, so a configuration's separation is already on it.
 */
function addJoinedPods(n: ComponentNode, config: FlightConfig, out: Set<string>): void {
  for (const c of n.children ?? []) {
    if (c.type !== 'parallelstage') addJoinedPods(c, config, out);
    else if (typeof c.id === 'string' && stageFlies(config, c.id) && designSeparation(c).separationEvent === 'never') {
      out.add(c.id);
      addJoinedPods(c, config, out);
    }
  }
}

export interface StageDescent {
  /** kg: the stages and boosters that come down together, dry, with their own motors burned out. */
  mass: number;
  /** The one stage that comes down alone, or null when it stays joined to another. */
  alone: { index: number; name: string } | null;
}

/**
 * With no flight to read: what comes down with the stage at `index`. A stage joins the one above it when it never
 * separates, and a booster that never separates comes down with its stage. Null when that is the whole rocket, or when
 * `weigh` cannot answer. `weigh` gives the dry structure of the stages and boosters it is handed, and nothing else
 * (`keptDryMass` on the live build).
 */
export function stageDescent(
  tree: RocketTree,
  config: FlightConfig,
  index: number,
  weigh: (keep: ReadonlySet<string>) => number | null,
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
  const ids = new Set(body.map(({ s }) => s.id as string));
  for (const { s } of body) addJoinedPods(s, config, ids);
  const dry = weigh(ids);
  if (dry == null || !(dry > 0)) return null;
  let mass = dry;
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
