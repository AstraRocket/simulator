import type { ComponentNode, RocketTree } from '../../engine/types';
import { num, str } from '../../tree/nodeProps';
import { stageNodes, walkNodes } from '../../tree/treeWalk';
import { addChild, defaultNode, setStageDrogue, setStageMain, updateNode } from '../design/treeEdit';
import { findNode, findRecoveryDevices, recoveryDevices, stageMain } from '../../tree/findParts';
import { blackPowderMass, pinShearPressure } from './ejectionCharge';
import { ejectionBay } from './ejectionBay';
import { KERNEL_DEPLOYMENT } from '../../tree/kernelDefaults';

/** The bay a charge opens: the drogue's or the main's. It comes from the device the charge is linked to. */
export type ChargeRole = 'drogue' | 'main';
type ChargeOrder = 'primary' | 'backup';

export const CHARGE_TYPE = 'deploymentcharge';
/** Mass component types that can fire a charge. */
const ALTIMETER_TYPES: readonly string[] = ['altimeter', 'flightcomputer'];

// A charge is a mass component of CHARGE_TYPE that says what it is by these three, never by its name.
/** `primary` or `backup`. */
export const CHARGE_ORDER_KEY = 'chargeOrder';
/** The id of the recovery device the charge deploys. */
export const CHARGE_DEVICE_KEY = 'chargeDevice';
/** The id of the altimeter or flight computer wired to the charge; optional. */
export const CHARGE_ALTIMETER_KEY = 'chargeAltimeter';

/** On an altimeter or flight computer: `true` for the backup unit, the one that fires the backup charges. */
export const ALTIMETER_BACKUP_KEY = 'backupUnit';

/** On an altimeter or flight computer: `drogue` or `main` when it fires only that deployment; absent for both. */
export const UNIT_ROLE_KEY = 'unitRole';
/** On a charge: the deployment it is for, drogue or main. Follows its device's role while it is linked to one. */
export const CHARGE_ROLE_KEY = 'chargeRole';

export const isChargeRole = (v: unknown): v is ChargeRole => v === 'drogue' || v === 'main';

/**
 * On a recovery device: `true` when the motor's ejection charge is its backup. A record only: a flight has one
 * deployment event. The motor's charge as the primary is not a mark, it is the device's `deployEvent: 'ejection'`.
 */
export const MOTOR_BACKUP_KEY = 'motorBackup';
/** The pickers' value for the motor's ejection charge, beside the charge parts' ids. */
export const MOTOR_CHOICE = 'motor-ejection';
const MOTOR_EVENT = 'ejection';

const deploysByMotor = (device: ComponentNode | null | undefined): boolean =>
  !!device && (str(device, 'deployEvent') || KERNEL_DEPLOYMENT.deployEvent) === MOTOR_EVENT;

/**
 * Sets or clears the motor's ejection charge as a device's primary or backup. As the primary it is the device's
 * deployment event, so the flight changes: taking it off sets the event a device of that role is added with, the
 * main of a dual deployment at its altitude and any other at apogee. The same tree when nothing changes.
 */
export function withMotorEjection(tree: RocketTree, deviceId: string, backup: boolean, on: boolean): RocketTree {
  const device = findNode(tree, deviceId);
  if (!device) return tree;
  if (backup) {
    const marked = device[MOTOR_BACKUP_KEY] === true;
    return marked === on ? tree : updateNode(tree, deviceId, { [MOTOR_BACKUP_KEY]: on ? true : undefined });
  }
  if (deploysByMotor(device) === on) return tree;
  if (on) return updateNode(tree, deviceId, { deployEvent: MOTOR_EVENT, [MOTOR_BACKUP_KEY]: undefined });
  const dualMain = deviceRoles(tree).get(deviceId) === 'main' && device['drogue'] !== true && hasDrogue(tree, deviceId);
  return updateNode(tree, deviceId, { deployEvent: dualMain ? 'altitude' : 'apogee' });
}

function hasDrogue(tree: RocketTree, deviceId: string): boolean {
  return stageNodes(tree).some((s) => {
    const devices = recoveryDevices(tree, s.id as string);
    return devices.some((d) => d.id === deviceId) && devices.some((d) => d['drogue'] === true);
  });
}

export const BACKUP_FACTOR = 1.5;

export const isChargeOrder = (v: unknown): v is ChargeOrder => v === 'primary' || v === 'backup';

export interface RecoveryCharge {
  nodeId: string;
  role: ChargeRole;
  backup: boolean;
  /** Powder, kg. */
  massKg: number;
  tubeId: string;
  tubeName: string;
  deviceId: string;
  /** The altimeter wired to it, when the link names one the design still has. */
  altimeterId: string | null;
  altimeterName: string | null;
  /** Whether that altimeter is marked as the backup unit. */
  altimeterBackup: boolean;
}

/** The name a new charge gets. A label only: nothing reads a charge's name back. File data in English, not UI text. */
export function chargeName(role: ChargeRole, backup: boolean): string {
  return `${role === 'main' ? 'Main' : 'Drogue'} ${backup ? 'backup charge' : 'charge'}`;
}

interface Altimeter {
  id: string;
  name: string;
  /** Marked as the backup unit. */
  backup: boolean;
  /** The one deployment it fires, null when it fires both. */
  role: ChargeRole | null;
}

export const isAltimeter = (n: ComponentNode): boolean =>
  n.type === 'masscomponent' && ALTIMETER_TYPES.includes(str(n, 'massComponentType'));

export const isCharge = (n: ComponentNode): boolean =>
  n.type === 'masscomponent' && n['massComponentType'] === CHARGE_TYPE;

/** The design's altimeters and flight computers, by name. */
export function altimeters(tree: RocketTree): Altimeter[] {
  const out: Altimeter[] = [];
  for (const n of walkNodes(tree.components)) {
    if (typeof n.id === 'string' && isAltimeter(n)) {
      const role = n[UNIT_ROLE_KEY];
      out.push({
        id: n.id,
        name: str(n, 'name'),
        backup: n[ALTIMETER_BACKUP_KEY] === true,
        role: isChargeRole(role) ? role : null,
      });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** A charge mass object the design carries, linked or not. */
interface ChargePart {
  id: string;
  name: string;
  /** The deployment it is tagged for, null when untagged. */
  role: ChargeRole | null;
  /** Marked as a backup charge. */
  backup: boolean;
  /** Powder, kg. */
  massKg: number;
}

/** Every deployment charge mass object in the design, by name: the ones a bay can pick from. */
export function chargeParts(tree: RocketTree): ChargePart[] {
  const out: ChargePart[] = [];
  for (const n of walkNodes(tree.components)) {
    if (typeof n.id === 'string' && isCharge(n)) {
      const role = n[CHARGE_ROLE_KEY];
      out.push({
        id: n.id,
        name: str(n, 'name'),
        role: isChargeRole(role) ? role : null,
        backup: n[CHARGE_ORDER_KEY] === 'backup',
        massKg: num(n, 'mass', 0),
      });
    }
  }
  return out.sort((x, y) => x.name.localeCompare(y.name));
}

// The bay is the linked device's, wherever the charge itself sits: a charge is often mounted on the altimeter bay.
export function recoveryCharges(tree: RocketTree): RecoveryCharge[] {
  const out: RecoveryCharge[] = [];
  const roles = deviceRoles(tree);
  const wired = new Map(altimeters(tree).map((a) => [a.id, a]));
  for (const c of walkNodes(tree.components)) {
    const order = c[CHARGE_ORDER_KEY];
    const deviceId = c[CHARGE_DEVICE_KEY];
    if (
      !c.id ||
      c.type !== 'masscomponent' ||
      c['massComponentType'] !== CHARGE_TYPE ||
      !isChargeOrder(order) ||
      typeof deviceId !== 'string'
    ) {
      continue;
    }
    const role = roles.get(deviceId);
    const bay = role ? ejectionBay(tree, deviceId) : null;
    if (!role || !bay) continue;
    const altimeterId = c[CHARGE_ALTIMETER_KEY];
    const known = typeof altimeterId === 'string' && wired.has(altimeterId);
    out.push({
      nodeId: c.id,
      role,
      backup: order === 'backup',
      massKg: num(c, 'mass', 0),
      tubeId: bay.tubeId,
      tubeName: bay.tubeName,
      deviceId,
      altimeterId: known ? altimeterId : null,
      altimeterName: known ? (wired.get(altimeterId)?.name ?? null) : null,
      altimeterBackup: known && wired.get(altimeterId)?.backup === true,
    });
  }
  return out;
}

export function stageNamesById(tree: RocketTree): Map<string, string> {
  const names = new Map<string, string>();
  for (const stage of stageNodes(tree)) {
    const name = str(stage, 'name');
    for (const n of walkNodes(stage.children ?? [])) if (typeof n.id === 'string') names.set(n.id, name);
  }
  return names;
}

export interface ChargeRow {
  role: ChargeRole;
  tubeId: string;
  tubeName: string;
  stageName?: string;
  primaryKg: number | null;
  backupKg: number | null;
  /** The name of the altimeter wired to each charge, null when none is. */
  primaryAltimeter: string | null;
  backupAltimeter: string | null;
  /** Whether each of those altimeters is marked as the backup unit. */
  primaryAltimeterBackup?: boolean;
  backupAltimeterBackup?: boolean;
  /** The motor's ejection charge is the bay's primary or backup, where no charge part is. */
  primaryMotor?: boolean;
  backupMotor?: boolean;
}

// A design can fly two main bays, so a role alone does not name one.
export function chargeRows(tree: RocketTree): ChargeRow[] {
  const charges = recoveryCharges(tree);
  const stages = stageNamesById(tree);
  const rows: ChargeRow[] = [];
  for (const role of ['drogue', 'main'] as const) {
    for (const c of charges) {
      if (c.role !== role || rows.some((r) => r.role === role && r.tubeId === c.tubeId)) continue;
      const inBay = charges.filter((x) => x.role === role && x.tubeId === c.tubeId);
      const primary = inBay.find((x) => !x.backup);
      const backup = inBay.find((x) => x.backup);
      rows.push({
        role,
        tubeId: c.tubeId,
        tubeName: c.tubeName,
        ...(stages.has(c.tubeId) ? { stageName: stages.get(c.tubeId) } : {}),
        primaryKg: primary?.massKg ?? null,
        backupKg: backup?.massKg ?? null,
        primaryAltimeter: primary?.altimeterName ?? null,
        backupAltimeter: backup?.altimeterName ?? null,
        ...(primary?.altimeterBackup ? { primaryAltimeterBackup: true } : {}),
        ...(backup?.altimeterBackup ? { backupAltimeterBackup: true } : {}),
      });
    }
  }
  // The motor's charge beside the parts: on a bay already listed, and a bay it backs up is listed for that alone.
  for (const w of deviceWiring(tree, undefined, charges)) {
    if (!w.primaryMotor && !w.backupMotor) continue;
    const bay = ejectionBay(tree, w.deviceId);
    if (!bay) continue;
    let row = rows.find((r) => r.role === w.role && r.tubeId === bay.tubeId);
    if (!row && w.backupMotor) {
      row = {
        role: w.role,
        tubeId: bay.tubeId,
        tubeName: bay.tubeName,
        ...(stages.has(bay.tubeId) ? { stageName: stages.get(bay.tubeId) } : {}),
        primaryKg: null,
        backupKg: null,
        primaryAltimeter: null,
        backupAltimeter: null,
      };
      rows.push(row);
    }
    if (!row) continue;
    if (w.primaryMotor && row.primaryKg == null) row.primaryMotor = true;
    if (w.backupMotor && row.backupKg == null) row.backupMotor = true;
  }
  return rows.sort((a, b) => Number(a.role === 'main') - Number(b.role === 'main'));
}

export function deviceRoles(tree: RocketTree): Map<string, ChargeRole> {
  const roles = new Map<string, ChargeRole>();
  for (const stage of stageNodes(tree)) {
    const devices = recoveryDevices(tree, stage.id as string).filter((d) => typeof d.id === 'string');
    const main = stageMain(devices);
    for (const d of devices) {
      if (d['drogue'] === true) roles.set(d.id as string, 'drogue');
      else if (!main || d === main) roles.set(d.id as string, 'main');
    }
  }
  return roles;
}

/** The first device of that role whose deployment pressurizes that tube: the one a new charge there is linked to. */
export function bayDevice(tree: RocketTree, tubeId: string, role: ChargeRole): string | null {
  const roles = deviceRoles(tree);
  for (const d of findRecoveryDevices(tree)) {
    if (typeof d.id === 'string' && roles.get(d.id) === role && ejectionBay(tree, d.id)?.tubeId === tubeId) return d.id;
  }
  return null;
}

// Kg; null or undefined leaves that charge as it is: a charge is a part of the design, taken off a bay with
// `withChargeLink` and deleted only on the Design tab. Returns the same tree when nothing changes, so no empty undo
// step is recorded.
export function withCharges(
  tree: RocketTree,
  tubeId: string,
  role: ChargeRole,
  primaryKg: number | null | undefined,
  backupKg: number | null | undefined,
): RocketTree {
  const existing = recoveryCharges(tree);
  let next = tree;
  for (const [backup, massKg] of [
    [false, primaryKg],
    [true, backupKg],
  ] as const) {
    const held = existing.find((c) => c.tubeId === tubeId && c.role === role && c.backup === backup);
    if (massKg == null) continue;
    if (held) {
      if (held.massKg !== massKg) next = updateNode(next, held.nodeId, { mass: massKg });
    } else {
      const deviceId = bayDevice(next, tubeId, role);
      if (deviceId == null) continue;
      next = addChild(next, tubeId, {
        ...defaultNode('masscomponent'),
        name: chargeName(role, backup),
        mass: massKg,
        massComponentType: CHARGE_TYPE,
        [CHARGE_ORDER_KEY]: backup ? 'backup' : 'primary',
        [CHARGE_DEVICE_KEY]: deviceId,
      });
    }
  }
  return next;
}

/** Wires a bay's charge to an altimeter, or to none. The same tree when the bay has no such charge or nothing changes. */
export function withChargeAltimeter(
  tree: RocketTree,
  tubeId: string,
  role: ChargeRole,
  backup: boolean,
  altimeterId: string | null,
): RocketTree {
  const held = recoveryCharges(tree).find((c) => c.tubeId === tubeId && c.role === role && c.backup === backup);
  if (!held || held.altimeterId === altimeterId) return tree;
  return updateNode(tree, held.nodeId, { [CHARGE_ALTIMETER_KEY]: altimeterId ?? undefined });
}

/** What an unlinked charge's device link reads: set on purpose, so an old-style name does not link it again on load. */
export const CHARGE_UNLINKED = '';

/** Takes `heldId` off its device and puts `chargeId`, when there is one, on `deviceId` in that order. */
function swapped(
  tree: RocketTree,
  heldId: string | null,
  chargeId: string | null,
  deviceId: string | null,
  backup: boolean,
): RocketTree {
  let next = tree;
  if (heldId) next = updateNode(next, heldId, { [CHARGE_DEVICE_KEY]: CHARGE_UNLINKED });
  if (chargeId != null && deviceId != null) {
    next = updateNode(next, chargeId, {
      [CHARGE_ORDER_KEY]: backup ? 'backup' : 'primary',
      [CHARGE_DEVICE_KEY]: deviceId,
      ...wiringFor(next, chargeId, backup, deviceId),
    });
  }
  return next;
}

/**
 * Makes a charge mass object the bay's primary or backup, or with null leaves the bay without one. The charge that
 * held the place stays in the design, unlinked. The same tree when nothing changes or no device opens the bay.
 */
export function withChargeLink(
  tree: RocketTree,
  tubeId: string,
  role: ChargeRole,
  backup: boolean,
  chargeId: string | null,
): RocketTree {
  const held = recoveryCharges(tree).find((c) => c.tubeId === tubeId && c.role === role && c.backup === backup);
  if ((held?.nodeId ?? null) === chargeId) return tree;
  const deviceId = bayDevice(tree, tubeId, role);
  if (chargeId != null && deviceId == null) return tree;
  return swapped(tree, held?.nodeId ?? null, chargeId, deviceId, backup);
}

/**
 * The wiring a newly linked charge starts with: the design's one unit of its own order, a backup charge to the unit
 * marked backup and a primary to the one that is not. A unit tagged for the device's deployment, drogue or main,
 * comes before the untagged ones, and one tagged for the other deployment is never taken. Nothing when the charge is
 * wired already or the choice is open.
 */
function wiringFor(tree: RocketTree, chargeId: string, backup: boolean, deviceId: string): Partial<ComponentNode> {
  if (typeof findNode(tree, chargeId)?.[CHARGE_ALTIMETER_KEY] === 'string') return {};
  const role = deviceRoles(tree).get(deviceId);
  const units = altimeters(tree).filter((a) => a.backup === backup);
  const tagged = units.filter((a) => a.role !== null && a.role === role);
  const pool = tagged.length ? tagged : units.filter((a) => a.role === null);
  return pool.length === 1 ? { [CHARGE_ALTIMETER_KEY]: pool[0]!.id } : {};
}

/**
 * Tags a parachute or streamer as its stage's drogue or main, from the device's own properties: the stage's Drogue
 * device and Main device, set from the other end. Tagging the stage's drogue as a main leaves the stage with no
 * drogue, which is single deployment. The same tree when nothing changes.
 */
export function withDeviceRole(tree: RocketTree, deviceId: string, role: ChargeRole): RocketTree {
  const stage = stageNodes(tree).find((s) => recoveryDevices(tree, s.id as string).some((d) => d.id === deviceId));
  const stageId = stage?.id;
  if (!stageId) return tree;
  if (role === 'drogue') return setStageDrogue(tree, stageId, deviceId);
  const isDrogue = findNode(tree, deviceId)?.['drogue'] === true;
  return isDrogue ? setStageDrogue(tree, stageId, null) : setStageMain(tree, stageId, deviceId);
}

/** Makes a charge a device's primary or backup, or with null takes the device's off. The same tree when nothing changes. */
export function withDeviceCharge(
  tree: RocketTree,
  deviceId: string,
  backup: boolean,
  chargeId: string | null,
): RocketTree {
  const held = recoveryCharges(tree).find((c) => c.deviceId === deviceId && c.backup === backup);
  if ((held?.nodeId ?? null) === chargeId) return tree;
  return swapped(tree, held?.nodeId ?? null, chargeId, deviceId, backup);
}

/** One device's side of the wiring: its role and the charge in each place. */
export interface DeviceWiring {
  deviceId: string;
  deviceName: string;
  role: ChargeRole;
  primary: RecoveryCharge | null;
  backup: RecoveryCharge | null;
  /** The motor's ejection charge deploys it: its deployment event. */
  primaryMotor: boolean;
  /** The motor's ejection charge is marked as its backup; never with `primaryMotor`. */
  backupMotor: boolean;
}

/** The wiring of every device with a role, in tree order; `stageId` keeps one stage's. */
export function deviceWiring(
  tree: RocketTree,
  stageId?: string,
  charges: readonly RecoveryCharge[] = recoveryCharges(tree),
): DeviceWiring[] {
  const roles = deviceRoles(tree);
  const devices = stageId ? recoveryDevices(tree, stageId) : findRecoveryDevices(tree);
  const out: DeviceWiring[] = [];
  for (const d of devices) {
    const role = typeof d.id === 'string' ? roles.get(d.id) : undefined;
    if (!role || typeof d.id !== 'string') continue;
    const own = charges.filter((c) => c.deviceId === d.id);
    out.push({
      deviceId: d.id,
      deviceName: str(d, 'name'),
      role,
      primary: own.find((c) => !c.backup) ?? null,
      backup: own.find((c) => c.backup) ?? null,
      primaryMotor: deploysByMotor(d),
      backupMotor: !deploysByMotor(d) && d[MOTOR_BACKUP_KEY] === true,
    });
  }
  return out;
}

/** The parachutes and streamers a charge can deploy: those with a role in their stage, by name. */
export function chargeDevices(tree: RocketTree): { id: string; name: string }[] {
  const roles = deviceRoles(tree);
  return findRecoveryDevices(tree)
    .filter((d) => typeof d.id === 'string' && roles.has(d.id))
    .map((d) => ({ id: d.id as string, name: str(d, 'name') }))
    .sort((x, y) => x.name.localeCompare(y.name));
}

/** Sets, from the charge's own properties, the device it deploys; null takes it off. Its order stays, primary if unset. */
export function withChargeDevice(tree: RocketTree, chargeId: string, deviceId: string | null): RocketTree {
  const node = findNode(tree, chargeId);
  if (!node || !isCharge(node)) return tree;
  const backup = node[CHARGE_ORDER_KEY] === 'backup';
  return updateNode(tree, chargeId, {
    [CHARGE_ORDER_KEY]: backup ? 'backup' : 'primary',
    [CHARGE_DEVICE_KEY]: deviceId ?? CHARGE_UNLINKED,
    ...(deviceId ? wiringFor(tree, chargeId, backup, deviceId) : {}),
  });
}

/**
 * Tags a charge as a drogue or a main charge, from the charge's own properties, and links it to the device of that
 * role, one in the charge's own stage first. With no such device the tag stands alone and the charge comes off a
 * device of the other role. Null clears the tag and the link.
 */
export function withChargeRole(tree: RocketTree, chargeId: string, role: ChargeRole | null): RocketTree {
  const node = findNode(tree, chargeId);
  if (!node || !isCharge(node)) return tree;
  if (role == null)
    return updateNode(withChargeDevice(tree, chargeId, null), chargeId, { [CHARGE_ROLE_KEY]: undefined });
  const roles = deviceRoles(tree);
  const linked = node[CHARGE_DEVICE_KEY];
  if (typeof linked === 'string' && roles.get(linked) === role) return withChargeRoles(tree);
  const ofRole = (stageId?: string) => deviceWiring(tree, stageId).find((w) => w.role === role)?.deviceId;
  const own = stageNodes(tree).find((s) => [...walkNodes(s.children ?? [])].some((n) => n.id === chargeId));
  const deviceId = (own ? ofRole(own.id) : undefined) ?? ofRole();
  const next = withChargeDevice(tree, chargeId, deviceId ?? null);
  return updateNode(next, chargeId, { [CHARGE_ROLE_KEY]: role });
}

/**
 * Sets every linked charge's tag to its device's role, so the tag a charge shows and saves is never at odds with what
 * it deploys. An unlinked charge keeps its tag. The same tree when nothing changes.
 */
export function withChargeRoles(tree: RocketTree): RocketTree {
  const roles = deviceRoles(tree);
  // A plain copy of the nodes on the way to a changed charge: a tag is no size, so no size rule is run for it.
  const visit = (nodes: readonly ComponentNode[]): readonly ComponentNode[] => {
    let changed = false;
    const out = nodes.map((n) => {
      const device = n[CHARGE_DEVICE_KEY];
      const role = typeof device === 'string' ? roles.get(device) : undefined;
      const tagged = isCharge(n) && role && n[CHARGE_ROLE_KEY] !== role ? { ...n, [CHARGE_ROLE_KEY]: role } : n;
      const children = tagged.children ? visit(tagged.children) : undefined;
      const next = children && children !== tagged.children ? { ...tagged, children: [...children] } : tagged;
      if (next !== n) changed = true;
      return next;
    });
    return changed ? out : nodes;
  };
  const components = visit(tree.components);
  return components === tree.components ? tree : { ...tree, components: [...components] };
}

const roundUpTenthGram = (kg: number): number => Math.ceil(kg * 1e4 - 1e-9) / 1e4;

export function suggestedCharge(
  boreM: number | null,
  lengthM: number | null,
  pressurePa: number | null,
  pins: { count: number; forceN: number },
): number | null {
  if (boreM == null || lengthM == null || pressurePa == null) return null;
  const pinPa = pins.count > 0 ? pinShearPressure(pins.count, pins.forceN, boreM) : null;
  const kg = blackPowderMass(Math.max(pressurePa, pinPa ?? 0), boreM, lengthM);
  return kg == null ? null : roundUpTenthGram(kg);
}

export const suggestedBackup = (primaryKg: number): number => roundUpTenthGram(primaryKg * BACKUP_FACTOR);
