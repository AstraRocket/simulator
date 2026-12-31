import { describe, expect, it } from 'vitest';
import {
  altimeters,
  bayDevice,
  CHARGE_ALTIMETER_KEY,
  CHARGE_DEVICE_KEY,
  CHARGE_ORDER_KEY,
  CHARGE_TYPE,
  CHARGE_UNLINKED,
  chargeName,
  chargeParts,
  chargeRows,
  deviceRoles,
  recoveryCharges,
  withChargeAltimeter,
  withChargeDevice,
  chargeDevices,
  ALTIMETER_BACKUP_KEY,
  withChargeLink,
  withCharges,
} from '../../../src/services/flight/recoveryCharges';
import { linkNamedCharges, parseChargeName } from '../../../src/services/flight/chargeLegacy';
import { findNode, MAIN_DEVICE_KEY } from '../../../src/tree/findParts';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';

const at = (offset: number) => ({ method: 'top', offset });

const tube = (id: string, name: string, children: ComponentNode[] = []) =>
  ({
    id,
    type: 'bodytube',
    name,
    length: 0.5,
    outerRadius: 0.04,
    thickness: 0.001,
    children,
  }) as unknown as ComponentNode;

const chute = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, type: 'parachute', name: id, length: 0.05, position: at(0.1), ...extra }) as unknown as ComponentNode;

const rocket = (...tubes: ComponentNode[]) =>
  ({ components: [{ id: 'st', type: 'stage', children: tubes }] }) as unknown as RocketTree;

const mass = (id: string, name: string, kg: number, extra: Record<string, unknown> = {}) =>
  ({ id, type: 'masscomponent', name, mass: kg, ...extra }) as unknown as ComponentNode;

/** A charge as the design carries it: typed, and linked to its device. */
const charge = (
  id: string,
  name: string,
  kg: number,
  device: string,
  order: 'primary' | 'backup',
  altimeter?: string,
) =>
  mass(id, name, kg, {
    massComponentType: CHARGE_TYPE,
    [CHARGE_ORDER_KEY]: order,
    [CHARGE_DEVICE_KEY]: device,
    ...(altimeter ? { [CHARGE_ALTIMETER_KEY]: altimeter } : {}),
  });

const dual = (...upper: ComponentNode[]) =>
  rocket(
    tube('upper', 'Upper', [chute('main'), ...upper]),
    tube('lower', 'Lower', [chute('drogue', { drogue: true })]),
  );

describe('the charges a design carries', () => {
  const tree = rocket(
    tube('upper', 'Upper', [
      chute('main'),
      mass('alt', 'Altimeter B', 0.03, { massComponentType: 'altimeter' }),
      mass('fc', 'Altimeter A', 0.05, { massComponentType: 'flightcomputer' }),
      charge('m1', 'anything', 0.0012, 'main', 'primary', 'alt'),
      charge('m2', 'at all', 0.0018, 'main', 'backup', 'gone'),
    ]),
    tube('lower', 'Lower', [
      chute('drogue', { drogue: true }),
      charge('d1', 'Main backup charge', 0.0008, 'drogue', 'primary'),
      mass('x', 'Drogue charge', 0.02),
      mass('y', 'Drogue backup charge', 0.02, { massComponentType: CHARGE_TYPE }),
      charge('z', 'Drogue charge', 0.02, 'nobody', 'primary'),
    ]),
  );

  it('finds each by its type and links, whatever it is named, with its tube and its altimeter', () => {
    expect(
      recoveryCharges(tree).map((c) => [c.nodeId, c.role, c.backup, c.tubeName, c.deviceId, c.altimeterName]),
    ).toEqual([
      ['m1', 'main', false, 'Upper', 'main', 'Altimeter B'],
      ['m2', 'main', true, 'Upper', 'main', null],
      ['d1', 'drogue', false, 'Lower', 'drogue', null],
    ]);
  });

  it('takes nothing from a name: a mass named as a charge, typed or not, is none without its links', () => {
    const ids = recoveryCharges(tree).map((c) => c.nodeId);
    expect(ids).not.toContain('x');
    expect(ids).not.toContain('y');
    // Nor one linked to a device the design does not have.
    expect(ids).not.toContain('z');
  });

  it('lists the altimeters and flight computers by name', () => {
    expect(altimeters(tree)).toEqual([
      { id: 'fc', name: 'Altimeter A', backup: false, role: null },
      { id: 'alt', name: 'Altimeter B', backup: false, role: null },
    ]);
  });

  it('lists them by bay, drogue first, with a missing backup as null', () => {
    expect(chargeRows(tree)).toEqual([
      {
        role: 'drogue',
        tubeId: 'lower',
        tubeName: 'Lower',
        stageName: '',
        primaryKg: 0.0008,
        backupKg: null,
        primaryAltimeter: null,
        backupAltimeter: null,
      },
      {
        role: 'main',
        tubeId: 'upper',
        tubeName: 'Upper',
        stageName: '',
        primaryKg: 0.0012,
        backupKg: 0.0018,
        primaryAltimeter: 'Altimeter B',
        backupAltimeter: null,
      },
    ]);
  });

  it('follows the device: a charge changes bay role when its device does', () => {
    const swapped = rocket(
      tube('t', 'T', [chute('a', { drogue: true }), chute('b'), charge('c', 'c', 0.001, 'a', 'primary')]),
    );
    expect(recoveryCharges(swapped)[0]!.role).toBe('drogue');
    const plain = rocket(tube('t', 'T', [chute('a'), chute('b'), charge('c', 'c', 0.001, 'a', 'primary')]));
    expect(recoveryCharges(plain)[0]!.role).toBe('main');
  });

  it("takes each device's role from its stage's plan", () => {
    const stage = (...devices: ComponentNode[]) => rocket(tube('t', 'T', devices));
    expect([...deviceRoles(stage(chute('a'), chute('b')))]).toEqual([
      ['a', 'main'],
      ['b', 'main'],
    ]);
    // Dual: the drogue, the first other device as the main, and no role for a third.
    expect([...deviceRoles(stage(chute('a'), chute('d', { drogue: true }), chute('c')))]).toEqual([
      ['a', 'main'],
      ['d', 'drogue'],
    ]);
    expect([
      ...deviceRoles(stage(chute('a'), chute('d', { drogue: true }), chute('c', { [MAIN_DEVICE_KEY]: true }))),
    ]).toEqual([
      ['d', 'drogue'],
      ['c', 'main'],
    ]);
  });
});

describe('saving charges to a design', () => {
  it('adds both as deployment-charge mass objects in the bay, linked to its device', () => {
    const next = withCharges(dual(), 'upper', 'main', 0.0012, 0.0018);
    const added = findNode(next, 'upper')!.children!.filter((c) => c.type === 'masscomponent');
    expect(
      added.map((c) => [c.name, c['mass'], c['massComponentType'], c[CHARGE_ORDER_KEY], c[CHARGE_DEVICE_KEY]]),
    ).toEqual([
      [chargeName('main', false), 0.0012, CHARGE_TYPE, 'primary', 'main'],
      [chargeName('main', true), 0.0018, CHARGE_TYPE, 'backup', 'main'],
    ]);
    expect(bayDevice(next, 'lower', 'drogue')).toBe('drogue');
  });

  it('adds none to a tube no device of that role opens', () => {
    const start = dual();
    expect(withCharges(start, 'upper', 'drogue', 0.001, null)).toBe(start);
  });

  it('changes an existing charge where it is', () => {
    const start = rocket(
      tube('upper', 'Upper', [
        chute('main'),
        {
          id: 'holder',
          type: 'innertube',
          children: [charge('m1', 'renamed by its owner', 0.001, 'main', 'primary')],
        } as unknown as ComponentNode,
      ]),
    );
    const next = withCharges(start, 'upper', 'main', 0.0015, null);
    const m1 = findNode(next, 'm1')!;
    expect(m1['mass']).toBe(0.0015);
    expect(m1.name).toBe('renamed by its owner');
    expect(findNode(next, 'upper')!.children!.map((c) => c.id)).toEqual(['main', 'holder']);
  });

  it("leaves another bay's charges alone", () => {
    const start = dual(charge('m1', 'c', 0.001, 'main', 'primary'));
    const next = withCharges(start, 'lower', 'drogue', 0.0015, 0.002);
    expect(findNode(next, 'm1')!['mass']).toBe(0.001);
    expect(chargeRows(next).map((r) => [r.role, r.tubeId, r.primaryKg, r.backupKg])).toEqual([
      ['drogue', 'lower', 0.0015, 0.002],
      ['main', 'upper', 0.001, null],
    ]);
  });

  it('never deletes a charge: one set to nothing stays, and an unchanged design is the same object', () => {
    const start = dual(charge('m1', 'c', 0.001, 'main', 'primary'));
    expect(withCharges(start, 'upper', 'main', 0.001, null)).toBe(start);
    expect(withCharges(start, 'upper', 'main', null, null)).toBe(start);
  });
});

describe("picking a bay's charge from the design's charge mass objects", () => {
  const loose = (id: string, name: string, kg: number) => mass(id, name, kg, { massComponentType: CHARGE_TYPE });
  const start = rocket(
    tube('upper', 'Upper', [chute('main'), loose('c2', 'Zebra', 0.002)]),
    tube('av', 'Altimeter bay', [loose('c1', 'Alpha', 0.001), mass('w', 'Weight', 0.1)]),
  );

  it('lists every deployment charge mass object by name, linked or not, and nothing else', () => {
    expect(chargeParts(start).map((c) => [c.id, c.name, c.massKg])).toEqual([
      ['c1', 'Alpha', 0.001],
      ['c2', 'Zebra', 0.002],
    ]);
  });

  it("links the picked one to the bay's device, wherever the charge itself sits", () => {
    const linked = withChargeLink(start, 'upper', 'main', false, 'c1');
    expect(recoveryCharges(linked).map((c) => [c.nodeId, c.role, c.backup, c.tubeId, c.deviceId])).toEqual([
      ['c1', 'main', false, 'upper', 'main'],
    ]);
    expect(withChargeLink(linked, 'upper', 'main', false, 'c1')).toBe(linked);
  });

  it('swaps one charge for another, and None takes it off: the part stays, unlinked', () => {
    const linked = withChargeLink(start, 'upper', 'main', false, 'c1');
    const swapped = withChargeLink(linked, 'upper', 'main', false, 'c2');
    expect(recoveryCharges(swapped).map((c) => c.nodeId)).toEqual(['c2']);
    expect(findNode(swapped, 'c1')![CHARGE_DEVICE_KEY]).toBe(CHARGE_UNLINKED);
    const none = withChargeLink(swapped, 'upper', 'main', false, null);
    expect(recoveryCharges(none)).toEqual([]);
    expect(chargeParts(none)).toHaveLength(2);
  });

  it('is not linked again by an old-style name once taken off by hand', () => {
    const named = rocket(tube('upper', 'Upper', [chute('main'), loose('c1', 'Main charge', 0.001)]));
    const off = withChargeLink(linkNamedCharges(named), 'upper', 'main', false, null);
    expect(recoveryCharges(linkNamedCharges(off))).toEqual([]);
  });

  it('is the same design when no device of that role opens the tube', () => {
    expect(withChargeLink(start, 'av', 'main', false, 'c1')).toBe(start);
  });
});

describe('marks set on the parts themselves', () => {
  const unit = (id: string, name: string, backup = false) =>
    mass(id, name, 0.03, { massComponentType: 'flightcomputer', ...(backup ? { [ALTIMETER_BACKUP_KEY]: true } : {}) });
  const loose = (id: string, order?: 'primary' | 'backup') =>
    mass(id, id, 0.001, { massComponentType: CHARGE_TYPE, ...(order ? { [CHARGE_ORDER_KEY]: order } : {}) });
  const start = dual(unit('a1', 'Quantum'), unit('a2', 'Second unit', true), loose('p'), loose('b', 'backup'));

  it('lists the devices a charge can deploy, by name, and says which units are backups', () => {
    expect(chargeDevices(start).map((d) => d.id)).toEqual(['drogue', 'main']);
    expect(altimeters(start).map((a) => [a.id, a.backup])).toEqual([
      ['a1', false],
      ['a2', true],
    ]);
  });

  it("gives a charge its device from its own properties, keeping its backup mark, and wires it to its order's unit", () => {
    const linked = withChargeDevice(withChargeDevice(start, 'p', 'drogue'), 'b', 'drogue');
    expect(recoveryCharges(linked).map((c) => [c.nodeId, c.role, c.backup, c.altimeterId])).toEqual([
      ['p', 'drogue', false, 'a1'],
      ['b', 'drogue', true, 'a2'],
    ]);
    expect(recoveryCharges(withChargeDevice(linked, 'p', null)).map((c) => c.nodeId)).toEqual(['b']);
  });

  it('wires nothing by itself when the unit is open to choice, or the charge is wired already', () => {
    const two = dual(unit('a1', 'One'), unit('a3', 'Other'), loose('p'));
    expect(recoveryCharges(withChargeDevice(two, 'p', 'main'))[0]!.altimeterId).toBeNull();
    const wired = withChargeAltimeter(withChargeDevice(start, 'b', 'main'), 'upper', 'main', true, 'a1');
    expect(recoveryCharges(withChargeLink(wired, 'lower', 'drogue', true, 'b'))[0]!.altimeterId).toBe('a1');
  });
});

describe('wiring a charge to an altimeter', () => {
  const start = dual(
    mass('alt', 'RRC3', 0.03, { massComponentType: 'altimeter' }),
    charge('m1', 'c', 0.001, 'main', 'primary'),
  );

  it('links it by id, and unlinks it', () => {
    const wired = withChargeAltimeter(start, 'upper', 'main', false, 'alt');
    expect(findNode(wired, 'm1')![CHARGE_ALTIMETER_KEY]).toBe('alt');
    expect(chargeRows(wired)[0]!.primaryAltimeter).toBe('RRC3');
    const cut = withChargeAltimeter(wired, 'upper', 'main', false, null);
    expect(findNode(cut, 'm1')![CHARGE_ALTIMETER_KEY]).toBeUndefined();
    expect(chargeRows(cut)[0]!.primaryAltimeter).toBeNull();
  });

  it('is the same design for a charge the bay does not carry, or a link already there', () => {
    expect(withChargeAltimeter(start, 'upper', 'main', true, 'alt')).toBe(start);
    const wired = withChargeAltimeter(start, 'upper', 'main', false, 'alt');
    expect(withChargeAltimeter(wired, 'upper', 'main', false, 'alt')).toBe(wired);
  });

  it('keeps the link through a rename of the altimeter', () => {
    const wired = withChargeAltimeter(start, 'upper', 'main', false, 'alt');
    const renamed = {
      ...wired,
      components: JSON.parse(JSON.stringify(wired.components).replace('RRC3', 'Second altimeter')),
    } as RocketTree;
    expect(chargeRows(renamed)[0]!.primaryAltimeter).toBe('Second altimeter');
  });
});

describe('a design saved before charges carried their links', () => {
  it.each([
    ['Main charge', 'main', false],
    ['Drogue backup charge', 'drogue', true],
    ['main BP charge (backup)', 'main', true],
  ])('reads the old name %s', (name, role, backup) => {
    expect(parseChargeName(name)).toEqual({ role, backup });
  });

  it('needs "charge" in the old name unless the mass object is typed as a deployment charge', () => {
    expect(parseChargeName('Main')).toBeNull();
    expect(parseChargeName('Main', true)).toEqual({ role: 'main', backup: false });
    expect(parseChargeName('Ejection charge')).toBeNull();
    expect(parseChargeName('Altimeter', true)).toBeNull();
  });

  it('is linked once on load: each named charge to the device of its role that opens its tube', () => {
    const old = rocket(
      tube('upper', 'Upper', [
        chute('main'),
        mass('m1', 'Main charge', 0.0012),
        mass('m2', 'Main backup', 0.0018, { massComponentType: CHARGE_TYPE }),
        mass('w', 'Nose weight', 0.02),
      ]),
      tube('lower', 'Lower', [chute('drogue', { drogue: true }), mass('d1', 'Drogue charge', 0.0008)]),
    );
    expect(recoveryCharges(old)).toEqual([]);
    const linked = linkNamedCharges(old);
    expect(recoveryCharges(linked).map((c) => [c.nodeId, c.role, c.backup, c.deviceId])).toEqual([
      ['m1', 'main', false, 'main'],
      ['m2', 'main', true, 'main'],
      ['d1', 'drogue', false, 'drogue'],
    ]);
    expect(findNode(linked, 'm1')!['massComponentType']).toBe(CHARGE_TYPE);
    expect(findNode(linked, 'w')).toBe(findNode(old, 'w'));
    // Linked already: nothing to do, and the same object.
    expect(linkNamedCharges(linked)).toBe(linked);
  });

  it("falls back to the stage device of that role when the charge sits in another tube, and is that bay's", () => {
    const old = rocket(tube('upper', 'Upper', [chute('main')]), tube('bay', 'Bay', [mass('m1', 'Main charge', 0.001)]));
    expect(recoveryCharges(linkNamedCharges(old)).map((c) => [c.nodeId, c.deviceId, c.tubeId])).toEqual([
      ['m1', 'main', 'upper'],
    ]);
  });

  it('leaves a named charge alone when the stage has no device of its role, and a linked one as it is', () => {
    const none = rocket(tube('upper', 'Upper', [chute('main'), mass('d', 'Drogue charge', 0.001)]));
    expect(linkNamedCharges(none)).toBe(none);
    const kept = dual(charge('m1', 'Drogue charge', 0.001, 'main', 'primary'));
    // Its link stands, name or not; it only gains its device's role as its tag.
    expect(recoveryCharges(linkNamedCharges(kept)).map((c) => [c.nodeId, c.role])).toEqual([['m1', 'main']]);
  });
});
