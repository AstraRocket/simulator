import {
  PLUGGED_DELAY,
  type ComponentNode,
  type FlightEvent,
  type FlightResult,
  type RocketTree,
} from '../../engine/types';
import { isRecoveryDevice } from '../../tree/componentKinds';
import { hasUsableCurve } from '../motors/motorCurve';
import { effectiveDeployment, flyingNodes, type FlightConfig } from './flightConfigs';
import { flightBranches } from './flightColumns';

// What a plugged motor's missing ejection charge leaves unfired, by OpenRocket's own rules:
// `DeployEvent.EJECTION` fires on a charge from a motor in the device's own assembly (stage, booster or pod set),
// and `IgnitionEvent.AUTOMATIC` / `EJECTION_CHARGE` light an upper stage on a charge from the stage below it.

const ASSEMBLY_TYPES = new Set(['stage', 'parallelstage', 'podset']);
const STAGE_TYPES = new Set(['stage', 'parallelstage']);
const CHARGE_IGNITIONS = new Set(['automatic', 'ejectioncharge']);

export interface PluggedDependent {
  kind: 'device' | 'ignition';
  /** The recovery device, or the upper-stage mount. */
  part: ComponentNode;
  /** The plugged mounts whose missing charge it waited on. */
  plugged: ComponentNode[];
}

const isPluggedDelay = (delay: number): boolean => delay >= PLUGGED_DELAY;

interface Placement {
  assembly: ComponentNode | null;
  stage: ComponentNode | null;
}

function placements(tree: RocketTree): Map<ComponentNode, Placement> {
  const out = new Map<ComponentNode, Placement>();
  const walk = (nodes: readonly ComponentNode[], at: Placement) => {
    for (const n of nodes) {
      out.set(n, at);
      const inner = {
        assembly: ASSEMBLY_TYPES.has(n.type) ? n : at.assembly,
        stage: STAGE_TYPES.has(n.type) ? n : at.stage,
      };
      if (n.children) walk(n.children, inner);
    }
  };
  walk(tree.components, { assembly: null, stage: null });
  return out;
}

/**
 * Every part that would wait on an ejection charge no motor can fire: each flying, seated motor it could come from
 * is plugged.
 */
export function pluggedDependents(tree: RocketTree, config: FlightConfig): PluggedDependent[] {
  const at = placements(tree);
  const mounts = flyingNodes(tree.components, config, (n) => n.motorMount === true).filter((m) => {
    const spec = config.motors[m.id as string]?.spec;
    return spec !== undefined && hasUsableCurve(spec);
  });
  const isPlugged = (m: ComponentNode) => isPluggedDelay(config.motors[m.id as string]!.spec.ejectionDelay);
  // Only when every possible source is plugged: one live charge fires the part.
  const allPlugged = (sources: ComponentNode[]) => sources.length > 0 && sources.every(isPlugged);
  const out: PluggedDependent[] = [];

  for (const device of flyingNodes(tree.components, config, (n) => isRecoveryDevice(n.type))) {
    if (effectiveDeployment(config, device).deployEvent !== 'ejection') continue;
    const assembly = at.get(device)?.assembly;
    const sources = mounts.filter((m) => at.get(m)?.assembly === assembly);
    if (allPlugged(sources)) out.push({ kind: 'device', part: device, plugged: sources });
  }

  // Core stages only: a booster's charge and a booster's "stage below" are not settled here, so they are left out.
  const grounded = new Set(config.grounded ?? []);
  const core = tree.components.filter((s) => s.type === 'stage' && !grounded.has(s.id as string));
  core.forEach((stage, i) => {
    const below = core[i + 1];
    if (!below) return; // the launch stage lights at launch
    const belowMounts = mounts.filter((m) => at.get(m)?.stage === below);
    const boostersBelow = mounts.some((m) => {
      const s = at.get(m)?.stage;
      return s !== below && s?.type === 'parallelstage' && at.get(s)?.stage === below;
    });
    if (boostersBelow || !allPlugged(belowMounts)) return;
    for (const m of mounts) {
      if (at.get(m)?.stage !== stage) continue;
      const event = config.motors[m.id as string]!.ignitionEvent ?? 'automatic';
      if (CHARGE_IGNITIONS.has(event)) out.push({ kind: 'ignition', part: m, plugged: belowMounts });
    }
  });
  return out;
}

const firedIds = (events: readonly FlightEvent[], type: FlightEvent['type']): Set<string> =>
  new Set(events.flatMap((e) => (e.type === type && e.sourceId != null ? [e.sourceId] : [])));

/**
 * The dependents that the flight shows did not fire. A result read from a file names its events without ids, so it
 * cannot be matched to parts and gets none.
 */
export function pluggedFindings(tree: RocketTree, config: FlightConfig, result: FlightResult): PluggedDependent[] {
  const events = flightBranches(result).flatMap((b) => b.events ?? []);
  if (!events.some((e) => e.sourceId != null)) return [];
  const deployed = firedIds(events, 'RECOVERY_DEVICE_DEPLOYMENT');
  const lit = firedIds(events, 'IGNITION');
  return pluggedDependents(tree, config).filter((d) =>
    d.kind === 'device' ? !deployed.has(d.part.id as string) : !lit.has(d.part.id as string),
  );
}
