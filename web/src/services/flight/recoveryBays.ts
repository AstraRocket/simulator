import type { ComponentNode, RocketTree } from '../../engine/types';
import { stageNodes, walkNodes } from '../../tree/treeWalk';
import { findNode, findRecoveryDevices, recoveryDevices } from '../../tree/findParts';
import { updateNode } from '../design/treeEdit';
import { DEFAULT_BAY_PRESSURE_PA } from './ejectionCharge';
import { ejectionBay, isPinSize, type EjectionBay, type PinSize, type ShearPins } from './ejectionBay';
import {
  deviceRoles,
  recoveryCharges,
  stageNamesById,
  bayDevice,
  deviceWiring,
  MOTOR_CHOICE,
  withChargeLink,
  withCharges,
  withDeviceCharge,
  withMotorEjection,
  type ChargeRole,
} from './recoveryCharges';
import { isFiniteNumber, isRecord } from '../app/numbers';
import { str } from '../../tree/nodeProps';
import { BAYS_KEY } from './bayKey';

// The `.ork` stores BAYS_KEY inside the tube's element (`orkBays`) because part ids are minted fresh on every load.

export { BAYS_KEY };

export const TEST_RESULTS = ['clean', 'violent', 'partial', 'none', 'pinsHeld'] as const;
export type TestResult = (typeof TEST_RESULTS)[number];

export interface BayPins {
  count: number;
  size: PinSize | null;
  /** One pin's strength, N. */
  forceN: number;
}

export interface GroundTest {
  id: string;
  /** `YYYY-MM-DD`. */
  date: string;
  /** Powder, kg. */
  chargeKg: number;
  pins: BayPins | null;
  result: TestResult;
  notes: string;
}

export interface BayRecord {
  pins?: BayPins;
  pressurePa?: number;
  boreM?: number;
  lengthM?: number;
  /** Flight charges, kg. */
  primaryKg?: number;
  backupKg?: number;
  flownTestId?: string;
  tests: GroundTest[];
}

export type TubeBays = Partial<Record<ChargeRole, BayRecord>>;

export function baysOf(tube: ComponentNode | null | undefined): TubeBays {
  const v = tube?.[BAYS_KEY];
  return isTubeBays(v) ? v : {};
}

export function bayRecord(tree: RocketTree, tubeId: string, role: ChargeRole): BayRecord {
  return baysOf(findNode(tree, tubeId))[role] ?? { tests: [] };
}

// Flight charges are also written to the bay's mass objects so the two never disagree.
export function updateBay(tree: RocketTree, tubeId: string, role: ChargeRole, patch: Partial<BayRecord>): RocketTree {
  const tube = findNode(tree, tubeId);
  if (!tube) return tree;
  const bays = baysOf(tube);
  const merged: BayRecord = { ...(bays[role] ?? { tests: [] }), ...patch };
  for (const k of Object.keys(merged) as (keyof BayRecord)[]) if (merged[k] === undefined) delete merged[k];
  let next = updateNode(tree, tubeId, { [BAYS_KEY]: { ...bays, [role]: merged } });
  // Only the charge whose figure this edit names: the other one is not touched, and none is ever deleted from here.
  if ('primaryKg' in patch || 'backupKg' in patch) {
    next = withCharges(
      next,
      tubeId,
      role,
      'primaryKg' in patch ? patch.primaryKg : undefined,
      'backupKg' in patch ? patch.backupKg : undefined,
    );
  }
  return next;
}

/** Sets or clears one powder figure of a bay's record alone, with no change to any charge. */
function withRecordKg(tree: RocketTree, tubeId: string, role: ChargeRole, backup: boolean, kg: number | undefined) {
  const tube = findNode(tree, tubeId);
  if (!tube) return tree;
  const bays = baysOf(tube);
  const record: BayRecord = { ...(bays[role] ?? { tests: [] }) };
  const key = backup ? 'backupKg' : 'primaryKg';
  if (record[key] === kg) return tree;
  if (kg === undefined) delete record[key];
  else record[key] = kg;
  if (!backup) delete record.flownTestId;
  return updateNode(tree, tubeId, { [BAYS_KEY]: { ...bays, [role]: record } });
}

/**
 * Makes a charge mass object a bay's primary or backup, `MOTOR_CHOICE` the motor's ejection charge, or with null
 * takes the bay's off. The bay's powder figure follows the charge, and the bay the charge came from loses its figure
 * with it. The motor's charge and a charge part never hold the same place.
 */
export function pickBayCharge(
  tree: RocketTree,
  tubeId: string,
  role: ChargeRole,
  backup: boolean,
  choice: string | null,
): RocketTree {
  const deviceId = bayDevice(tree, tubeId, role);
  const motor = choice === MOTOR_CHOICE;
  const chargeId = motor ? null : choice;
  const linked = relinked(tree, withChargeLink(tree, tubeId, role, backup, chargeId), chargeId, {
    tubeId,
    role,
    backup,
  });
  return deviceId ? withMotorEjection(linked, deviceId, backup, motor) : linked;
}

/** `pickBayCharge` from a device's side: the stage's and the parachute's own properties name the device, not the bay. */
export function pickDeviceCharge(
  tree: RocketTree,
  deviceId: string,
  backup: boolean,
  choice: string | null,
): RocketTree {
  const role = deviceRoles(tree).get(deviceId);
  const tubeId = ejectionBay(tree, deviceId)?.tubeId;
  if (!role || !tubeId) return tree;
  const motor = choice === MOTOR_CHOICE;
  const chargeId = motor ? null : choice;
  const to = { tubeId, role, backup };
  const linked = relinked(tree, withDeviceCharge(tree, deviceId, backup, chargeId), chargeId, to);
  return withMotorEjection(linked, deviceId, backup, motor);
}

/** The bay figures after a link moved: the bay the charge left loses its figure, the bay it joined takes the charge's. */
function relinked(
  before: RocketTree,
  after: RocketTree,
  chargeId: string | null,
  to: { tubeId: string; role: ChargeRole; backup: boolean },
): RocketTree {
  if (after === before) return before;
  const from = chargeId ? recoveryCharges(before).find((c) => c.nodeId === chargeId) : undefined;
  let next = after;
  if (from) next = withRecordKg(next, from.tubeId, from.role, from.backup, undefined);
  const now = recoveryCharges(next).find((c) => c.tubeId === to.tubeId && c.role === to.role && c.backup === to.backup);
  return withRecordKg(next, to.tubeId, to.role, to.backup, now?.massKg);
}

export interface DesignBay {
  stageId: string;
  stageName?: string;
  tubeId: string;
  tubeName: string;
  role: ChargeRole;
  devices: string[];
  drawn: EjectionBay;
  record: BayRecord;
}

export function designBays(tree: RocketTree): DesignBay[] {
  const out: DesignBay[] = [];
  const roles = deviceRoles(tree);
  const stageNames = stageNamesById(tree);
  const stageOf = new Map<string, string>();
  for (const stage of stageNodes(tree)) {
    for (const d of recoveryDevices(tree, stage.id as string)) stageOf.set(d.id as string, stage.id as string);
  }
  for (const device of findRecoveryDevices(tree)) {
    const id = device.id;
    const role = id ? roles.get(id) : undefined;
    if (!id || !role) continue;
    const drawn = ejectionBay(tree, id);
    if (!drawn) continue;
    const name = str(device, 'name');
    const held = out.find((b) => b.tubeId === drawn.tubeId && b.role === role);
    if (held) {
      if (name) held.devices.push(name);
      continue;
    }
    out.push({
      stageId: stageOf.get(id) ?? '',
      ...(stageNames.has(drawn.tubeId) ? { stageName: stageNames.get(drawn.tubeId) } : {}),
      tubeId: drawn.tubeId,
      tubeName: drawn.tubeName,
      role,
      devices: name ? [name] : [],
      drawn,
      record: bayRecord(tree, drawn.tubeId, role),
    });
  }
  return out;
}

/** What a stage's recovery plan leaves without a bay, for the Bays view to say what to set. */
export interface StagePlanGaps {
  /** No parachute or streamer in the stage. */
  noDevices: boolean;
  /** Single deployment with more than one device: every one is a main. */
  singleWithSeveral: boolean;
  /** Dual deployment whose only device is the drogue. */
  noMain: boolean;
  /** Devices that are neither the stage's drogue nor its main, by name. */
  unassigned: string[];
}

export function stagePlanGaps(tree: RocketTree, stageId: string): StagePlanGaps {
  const devices = recoveryDevices(tree, stageId);
  const roles = deviceRoles(tree);
  const dual = devices.some((d) => d['drogue'] === true);
  return {
    noDevices: devices.length === 0,
    singleWithSeveral: !dual && devices.length > 1,
    noMain: dual && !devices.some((d) => d.id && roles.get(d.id) === 'main'),
    unassigned: devices.filter((d) => !d.id || !roles.has(d.id)).map((d) => str(d, 'name')),
  };
}

export type PinSource = 'bay' | 'mass' | 'default';

export interface EffectiveBay {
  boreM: number;
  lengthM: number;
  pressurePa: number;
  pins: ShearPins;
  pinSource: PinSource;
}

export function effectiveBay(bay: Pick<DesignBay, 'drawn' | 'record'>): EffectiveBay {
  const { drawn, record } = bay;
  return {
    boreM: record.boreM ?? drawn.boreM,
    lengthM: record.lengthM ?? drawn.lengthM,
    pressurePa: record.pressurePa ?? DEFAULT_BAY_PRESSURE_PA,
    pins: record.pins ? { ...record.pins, from: null } : drawn.pins,
    pinSource: record.pins ? 'bay' : drawn.pins.from ? 'mass' : 'default',
  };
}

export function bayCharges(
  tree: RocketTree,
  bay: Pick<DesignBay, 'tubeId' | 'role' | 'record'>,
): {
  primaryKg: number | null;
  backupKg: number | null;
  /** The altimeter each charge is wired to; null for none, or for a charge the design does not carry. */
  /** The mass object that is each charge, `MOTOR_CHOICE` for the motor's ejection charge; null when the bay has none. */
  primaryId: string | null;
  backupId: string | null;
  primaryAltimeterId: string | null;
  backupAltimeterId: string | null;
  /** Whether each place holds a charge part, which is what can be wired to a unit. */
  primaryCharge: boolean;
  backupCharge: boolean;
} {
  const held = recoveryCharges(tree).filter((c) => c.tubeId === bay.tubeId && c.role === bay.role);
  const primary = held.find((c) => !c.backup);
  const backup = held.find((c) => c.backup);
  const deviceId = bayDevice(tree, bay.tubeId, bay.role);
  const motor = deviceId ? deviceWiring(tree).find((w) => w.deviceId === deviceId) : undefined;
  // The charge in the design is the figure; the record's stands only where the design carries no such charge.
  return {
    primaryKg: primary?.massKg ?? bay.record.primaryKg ?? null,
    backupKg: backup?.massKg ?? bay.record.backupKg ?? null,
    primaryAltimeterId: primary?.altimeterId ?? null,
    backupAltimeterId: backup?.altimeterId ?? null,
    primaryId: primary?.nodeId ?? (motor?.primaryMotor ? MOTOR_CHOICE : null),
    backupId: backup?.nodeId ?? (motor?.backupMotor ? MOTOR_CHOICE : null),
    primaryCharge: !!primary,
    backupCharge: !!backup,
  };
}

export function hasBayRecords(tree: RocketTree): boolean {
  for (const n of walkNodes(tree.components)) if (Object.keys(baysOf(n)).length) return true;
  return false;
}

const optNum = (v: unknown) => v === undefined || (isFiniteNumber(v) && v > 0);

function isPins(v: unknown): v is BayPins {
  return (
    isRecord(v) &&
    isFiniteNumber(v['count']) &&
    v['count'] >= 0 &&
    isFiniteNumber(v['forceN']) &&
    (v['size'] === null || isPinSize(v['size']))
  );
}

function isTest(v: unknown): v is GroundTest {
  return (
    isRecord(v) &&
    typeof v['id'] === 'string' &&
    typeof v['date'] === 'string' &&
    isFiniteNumber(v['chargeKg']) &&
    (v['pins'] === null || isPins(v['pins'])) &&
    (TEST_RESULTS as readonly unknown[]).includes(v['result']) &&
    typeof v['notes'] === 'string'
  );
}

function isBayRecord(v: unknown): v is BayRecord {
  return (
    isRecord(v) &&
    (v['pins'] === undefined || isPins(v['pins'])) &&
    ['pressurePa', 'boreM', 'lengthM', 'primaryKg', 'backupKg'].every((k) => optNum(v[k])) &&
    (v['flownTestId'] === undefined || typeof v['flownTestId'] === 'string') &&
    Array.isArray(v['tests']) &&
    v['tests'].every(isTest)
  );
}

export function isTubeBays(v: unknown): v is TubeBays {
  return isRecord(v) && Object.entries(v).every(([k, r]) => (k === 'drogue' || k === 'main') && isBayRecord(r));
}
