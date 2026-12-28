import type { ComponentNode, FlightEventType, FlightResult, RocketTree } from '../../engine/types';
import { isRecoveryDevice } from '../../tree/componentKinds';
import { num } from '../../tree/nodeProps';
import { KERNEL_DEFAULTS } from '../../tree/kernelDefaults';
import { kernelComponentName } from '../app/warningText';
import { resolvedMaterial } from '../design/materialSlots';
import { isLeftOut } from '../design/engineTree';
import { eventTime } from './flightEvents';
import { flightBranches } from './flightColumns';
import { effectiveDeployment, type FlightConfig } from './flightConfigs';
import { deviceDescent, sharedDeviceNames, type RecoveryDeviceRef } from './recoveryFlown';
import type { AeroModel } from './aeroModel';
import { spillHoleShare } from './recoverySizing';

const DEPLOYMENT: FlightEventType = 'RECOVERY_DEVICE_DEPLOYMENT';

/** `Streamer.MAX_COMPUTED_CD`. */
const STREAMER_MAX_CD = 0.4;

// As recoveryFlown: apogee deployments are queued 1 ms apart, so near-simultaneous openings count as one.
const TOGETHER_S = 0.2;

/** The canopies open beside the one being sized, and their summed drag area (m²). */
export interface Companions {
  cdA: number;
  names: string[];
}

const NONE: Companions = { cdA: 0, names: [] };

// By id: the node handed in may be a copy of the tree's.
const groupOf = (groups: Map<ComponentNode, string>, node: ComponentNode): string | undefined => {
  for (const [n, g] of groups) if (n.id === node.id) return g;
  return undefined;
};

/** m: the spill hole a parachute flies, 0 for none. Only the MMRocket model flies one; desktop has none. */
export function flownSpillHole(n: ComponentNode, model: AeroModel): number {
  const hole = n['spillHoleDiameter'];
  return model === 'mmrocket' && n.type === 'parachute' && typeof hole === 'number' && Number.isFinite(hole) && hole > 0
    ? hole
    : 0;
}

/**
 * m². `RecoveryDevice.getCD() * getArea()`: a parachute flies its stored Cd, a streamer on Auto its computed one. On
 * the MMRocket model a parachute's Cd is scaled by its spill hole (`spillHoleShare`).
 */
export function canopyCdA(n: ComponentNode, model: AeroModel): number {
  if (n.type === 'parachute') {
    const d = num(n, 'diameter', KERNEL_DEFAULTS.parachute.diameter);
    const share = spillHoleShare(flownSpillHole(n, model), d);
    return num(n, 'cd', KERNEL_DEFAULTS.parachute.cd) * share * Math.PI * (d / 2) ** 2;
  }
  if (n.type === 'streamer') {
    const length = num(n, 'stripLength', KERNEL_DEFAULTS.streamer.stripLength);
    const width = num(n, 'stripWidth', KERNEL_DEFAULTS.streamer.stripWidth);
    const auto = n['cdAuto'] === true || typeof n['cd'] !== 'number';
    // `Streamer.getComponentCD`.
    const density = resolvedMaterial(n, 'surface').density;
    const cd = auto
      ? Math.min((0.034 * ((density + 0.025) / 0.105) * (length + 1)) / length, STREAMER_MAX_CD)
      : num(n, 'cd');
    const cdA = cd * length * width;
    return Number.isFinite(cdA) && cdA > 0 ? cdA : 0;
  }
  return 0;
}

// The stage or booster a device comes down in. Stages joined by a "never" separation are not merged: leaving a
// canopy out only sizes this one larger.
function descentGroups(tree: RocketTree): Map<ComponentNode, string> {
  const out = new Map<ComponentNode, string>();
  const walk = (nodes: readonly ComponentNode[], group: string) => {
    for (const n of nodes) {
      // An ignored part flies in no build, with everything inside it.
      if (isLeftOut(n)) continue;
      const own = (n.type === 'stage' || n.type === 'parallelstage') && typeof n.id === 'string' ? n.id : group;
      if (isRecoveryDevice(n.type)) out.set(n, own);
      walk(n.children ?? [], own);
    }
  };
  walk(tree.components, '');
  return out;
}

const named = (list: readonly ComponentNode[], model: AeroModel): Companions => ({
  cdA: list.reduce((sum, n) => sum + canopyCdA(n, model), 0),
  /** The kernel's names: an unnamed part's is a bundle key, for `componentName`. */
  names: list.map((n) => kernelComponentName(n)),
});

/**
 * From a flight: the other canopies in this device's stage that opened before it or with it, on its branch. Null when
 * the flight does not show this device opening. A canopy the flight names only by a shared name is left out.
 */
export function flownCompanions(
  tree: RocketTree,
  result: FlightResult | null | undefined,
  node: ComponentNode,
  device: RecoveryDeviceRef,
  model: AeroModel,
): Companions | null {
  const opened = deviceDescent(result, device);
  if (!opened || !result) return null;
  const branch = flightBranches(result).find((b) => b.name === opened.branch);
  if (!branch) return null;
  const groups = descentGroups(tree);
  const group = groupOf(groups, node);
  const shared = sharedDeviceNames(tree.components);
  const events = branch.events ?? [];
  const landed = eventTime(events, 'GROUND_HIT') ?? Infinity;
  const found = new Set<ComponentNode>();
  for (const e of events) {
    if (e.type !== DEPLOYMENT || e.time >= landed || e.time > opened.time + TOGETHER_S) continue;
    for (const [n, g] of groups) {
      if (n.id === node.id || g !== group || found.has(n)) continue;
      const byId = e.sourceId != null;
      const name = kernelComponentName(n);
      if (byId ? e.sourceId === n.id : e.source === name && !shared.has(name)) found.add(n);
    }
  }
  return named([...found], model);
}

// The kernel queues a deployment at least 1 ms after its trigger.
const queued = (delay: number) => Math.max(0.001, delay);

/**
 * With no flight: the other canopies in this device's stage set to open with it, or certainly before it (as
 * mmrocket-sim's sizing reads the settings). An altitude canopy set higher is left out, since the rocket may not
 * reach it.
 */
export function plannedCompanions(
  tree: RocketTree,
  config: FlightConfig,
  node: ComponentNode,
  model: AeroModel,
): Companions {
  const groups = descentGroups(tree);
  const group = groupOf(groups, node);
  if (group === undefined) return NONE;
  const own = effectiveDeployment(config, node);
  if (own.deployEvent === 'never') return NONE;
  const ownDelay = queued(own.deployDelay);
  const list: ComponentNode[] = [];
  for (const [n, g] of groups) {
    if (n.id === node.id || g !== group) continue;
    const other = effectiveDeployment(config, n);
    const delay = queued(other.deployDelay);
    const together =
      other.deployEvent === own.deployEvent &&
      delay === ownDelay &&
      (own.deployEvent !== 'altitude' || other.deployAltitude === own.deployAltitude);
    const atLaunch = other.deployEvent === 'launch' && delay === queued(0) && own.deployEvent !== 'launch';
    const before =
      own.deployEvent === 'altitude' &&
      delay <= ownDelay &&
      (other.deployEvent === 'apogee' ||
        (other.deployEvent === 'altitude' && other.deployAltitude === own.deployAltitude));
    if (together || atLaunch || before) list.push(n);
  }
  return named(list, model);
}
