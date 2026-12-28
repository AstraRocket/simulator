import {
  PLUGGED_DELAY,
  type ComponentNode,
  type FlightEvent,
  type FlightResult,
  type RocketTree,
} from '../../engine/types';
import { findSeparators } from '../../tree/findParts';
import { hasUsableCurve } from '../motors/motorCurve';
import { isLeftOut } from '../design/engineTree';
import { effectiveSeparation, flyingNodes, stageFlies, type FlightConfig } from './flightConfigs';
import { flightBranches } from './flightColumns';

// Staging that waits on an event no motor in this configuration can raise, by desktop OpenRocket's own rules:
// `IgnitionEvent` lights a motor on the burnout or ejection charge of a motor whose stage's `getUpperStage()` is the
// motor's own stage, and `SeparationEvent` separates a stage on the ignition, burnout or ejection charge of a motor
// whose stage number is its own (or, for upper ignition, one less). Desktop gives no warning; the flight just runs
// without it. A plugged motor's missing charge is `pluggedCharges`'s, so it is left out of the ignitions here.

const STAGE_TYPES = new Set(['stage', 'parallelstage']);

export type UnlitWait = 'burnout' | 'ejection';
export type SeparationWait = 'ignition' | 'burnout' | 'ejection' | 'ejectionPlugged' | 'upperIgnition';

export type StagingFinding =
  | { kind: 'ignition'; part: ComponentNode; waits: UnlitWait }
  | { kind: 'separation'; part: ComponentNode; waits: SeparationWait };

interface Stages {
  /** The stage or booster each part sits in. */
  stageOf: Map<ComponentNode, ComponentNode>;
  /** `AxialStage.getStageNumber()`: every stage and booster in tree order. */
  number: Map<ComponentNode, number>;
  /** `AxialStage.getUpperStage()`: a core stage's previous sibling, a booster's enclosing stage. */
  upper: Map<ComponentNode, ComponentNode | null>;
}

// Ignored parts are not in the build, so they take no stage number.
function stagesOf(tree: RocketTree): Stages {
  const stageOf = new Map<ComponentNode, ComponentNode>();
  const number = new Map<ComponentNode, number>();
  const upper = new Map<ComponentNode, ComponentNode | null>();
  const walk = (nodes: readonly ComponentNode[], stage: ComponentNode | null) => {
    nodes.forEach((n) => {
      if (isLeftOut(n)) return;
      if (stage) stageOf.set(n, stage);
      const isStage = STAGE_TYPES.has(n.type);
      if (isStage) number.set(n, number.size);
      if (n.children) walk(n.children, isStage ? n : stage);
    });
  };
  walk(tree.components, null);
  const core = tree.components.filter((n) => n.type === 'stage' && !isLeftOut(n));
  for (const s of number.keys()) {
    upper.set(s, s.type === 'stage' ? (core[core.indexOf(s) - 1] ?? null) : (stageOf.get(s) ?? null));
  }
  return { stageOf, number, upper };
}

interface Seated {
  mount: ComponentNode;
  stage: ComponentNode;
  event: string;
  plugged: boolean;
}

/** The mounts that light in this configuration, found from the launch up. */
function litMounts(seated: readonly Seated[], st: Stages, launchStage: ComponentNode | undefined): Set<Seated> {
  const lit = new Set<Seated>();
  const raisedFor = (target: ComponentNode, charge: boolean) =>
    [...lit].some((m) => st.upper.get(m.stage) === target && (!charge || !m.plugged));
  // `ParallelStage.isLaunchStage`: a flying booster lights at launch on Automatic.
  const atLaunch = (m: Seated) => m.stage === launchStage || m.stage.type === 'parallelstage';
  for (let changed = true; changed;) {
    changed = false;
    for (const m of seated) {
      if (lit.has(m)) continue;
      const event = m.event === 'automatic' && !atLaunch(m) ? 'ejectioncharge' : m.event;
      const lights =
        event === 'launch' ||
        (m.event === 'automatic' && atLaunch(m)) ||
        (event === 'ejectioncharge' && raisedFor(m.stage, true)) ||
        (event === 'burnout' && raisedFor(m.stage, false));
      if (lights) {
        lit.add(m);
        changed = true;
      }
    }
  }
  return lit;
}

function separationWait(
  event: string,
  own: readonly Seated[],
  above: readonly Seated[],
  lit: ReadonlySet<Seated>,
): SeparationWait | null {
  const ownLit = own.filter((m) => lit.has(m));
  if (event === 'ignition' || event === 'burnout') return ownLit.length ? null : event;
  if (event === 'ejection') {
    if (ownLit.some((m) => !m.plugged)) return null;
    return ownLit.length ? 'ejectionPlugged' : 'ejection';
  }
  if (event === 'upperignition') return above.some((m) => lit.has(m)) ? null : 'upperIgnition';
  return null;
}

/**
 * Every motor that waits on a stage below that has no motor to light it, and every stage or booster whose separation
 * waits on a motor event that cannot come. Grounded stages and a separation set to Never are left out.
 */
export function stagingFindings(tree: RocketTree, config: FlightConfig): StagingFinding[] {
  const st = stagesOf(tree);
  const seated: Seated[] = flyingNodes(tree.components, config, (n) => n.motorMount === true).flatMap((mount) => {
    const motor = config.motors[mount.id as string];
    const stage = st.stageOf.get(mount);
    if (!motor || !stage || !hasUsableCurve(motor.spec)) return [];
    const event = motor.ignitionEvent ?? 'automatic';
    return [{ mount, stage, event, plugged: motor.spec.ejectionDelay >= PLUGGED_DELAY }];
  });
  const flyingCore = tree.components.filter(
    (n) => n.type === 'stage' && !isLeftOut(n) && typeof n.id === 'string' && stageFlies(config, n.id),
  );
  const lit = litMounts(seated, st, flyingCore[flyingCore.length - 1]);
  const out: StagingFinding[] = [];

  for (const m of seated) {
    if (lit.has(m) || m.event === 'never' || m.event === 'launch') continue;
    const below = seated.filter((s) => st.upper.get(s.stage) === m.stage);
    const waits: UnlitWait = m.event === 'burnout' ? 'burnout' : 'ejection';
    // Lit motors below with only plugged charges: `pluggedCharges` names that one.
    if (waits === 'ejection' && below.some((s) => lit.has(s))) continue;
    out.push({ kind: 'ignition', part: m.mount, waits });
  }

  for (const stage of findSeparators(tree)) {
    const num = st.number.get(stage);
    if (typeof stage.id !== 'string' || num === undefined) continue;
    if (!flyingNodes(tree.components, config, (n) => n === stage).length) continue;
    const own = seated.filter((m) => st.number.get(m.stage) === num);
    const above = seated.filter((m) => st.number.get(m.stage) === num - 1);
    const waits = separationWait(effectiveSeparation(config, stage).separationEvent, own, above, lit);
    if (waits) out.push({ kind: 'separation', part: stage, waits });
  }
  return out;
}

const firedIds = (events: readonly FlightEvent[], type: FlightEvent['type']): Set<string> =>
  new Set(events.flatMap((e) => (e.type === type && e.sourceId != null ? [e.sourceId] : [])));

/**
 * The findings the flight shows did not happen. A result read from a file names its events without ids, so it cannot
 * be matched to parts and gets none.
 */
export function stagingFlightFindings(tree: RocketTree, config: FlightConfig, result: FlightResult): StagingFinding[] {
  const events = flightBranches(result).flatMap((b) => b.events ?? []);
  if (!events.some((e) => e.sourceId != null)) return [];
  const lit = firedIds(events, 'IGNITION');
  const separated = firedIds(events, 'STAGE_SEPARATION');
  return stagingFindings(tree, config).filter((f) =>
    f.kind === 'ignition' ? !lit.has(f.part.id as string) : !separated.has(f.part.id as string),
  );
}
