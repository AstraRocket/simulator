// @vitest-environment jsdom
// A deployment charge's links (the device it deploys, the altimeter that fires it) through a saved `.ork`, where part
// ids are fresh on every save and load; mmrocket-sim's own marks for the same links; and a file from before the links.
import { describe, expect, it } from 'vitest';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { exportOrk } from '../../../src/services/files/orkExport';
import { importOrk } from '../../../src/services/files/orkImport';
import {
  CHARGE_ALTIMETER_KEY,
  CHARGE_DEVICE_KEY,
  CHARGE_ORDER_KEY,
  CHARGE_TYPE,
  recoveryCharges,
} from '../../../src/services/flight/recoveryCharges';
import { walkNodes } from '../../../src/tree/treeWalk';

const at = (offset: number) => ({ method: 'top', offset });

const mass = (id: string, name: string, extra: Record<string, unknown> = {}): ComponentNode =>
  ({
    id,
    type: 'masscomponent',
    name,
    mass: 0.001,
    length: 0.01,
    radius: 0.005,
    position: at(0.02),
    ...extra,
  }) as never;

const charge = (id: string, name: string, device: string, order: string, altimeter?: string) =>
  mass(id, name, {
    massComponentType: CHARGE_TYPE,
    [CHARGE_ORDER_KEY]: order,
    [CHARGE_DEVICE_KEY]: device,
    ...(altimeter ? { [CHARGE_ALTIMETER_KEY]: altimeter } : {}),
  });

const tree = (upper: ComponentNode[], lower: ComponentNode[] = []): RocketTree => ({
  components: [
    {
      type: 'stage',
      id: 's',
      name: 'Sustainer',
      children: [
        {
          type: 'bodytube',
          id: 'upper',
          name: 'Upper',
          length: 0.6,
          outerRadius: 0.04,
          thickness: 0.001,
          children: [
            { id: 'main', type: 'parachute', name: 'Main', length: 0.05, position: at(0.1) } as never,
            ...upper,
          ],
        },
        {
          type: 'bodytube',
          id: 'lower',
          name: 'Lower',
          length: 0.6,
          outerRadius: 0.04,
          thickness: 0.001,
          children: [
            { id: 'drogue', type: 'parachute', name: 'Drogue', drogue: true, length: 0.05, position: at(0.1) } as never,
            ...lower,
          ],
        },
      ],
    },
  ],
});

const save = (t: RocketTree) => exportOrk({ name: 'Trip', tree: t } as never);
const named = (t: RocketTree, name: string) => [...walkNodes(t.components)].find((n) => n.name === name)!;
describe("a charge's links in a saved .ork", () => {
  const wired = tree(
    [
      mass('alt', 'RRC3', { massComponentType: 'altimeter' }),
      charge('c1', 'Charge A', 'main', 'primary', 'alt'),
      charge('c2', 'Charge B', 'main', 'backup'),
    ],
    [charge('c3', 'Charge C', 'drogue', 'primary', 'alt')],
  );

  it('are written by the id each part gets in the file', () => {
    const xml = save(wired);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const part = (name: string) =>
      [...doc.querySelectorAll('masscomponent, parachute')].find(
        (e) => e.querySelector(':scope > name')?.textContent === name,
      )!;
    const idOf = (name: string) => part(name).querySelector(':scope > id')!.textContent;
    const link = part('Charge A').querySelector(':scope > chargelink')!;
    expect(link.querySelector('order')!.textContent).toBe('primary');
    expect(link.querySelector('device')!.textContent).toBe(idOf('Main'));
    expect(link.querySelector('altimeter')!.textContent).toBe(idOf('RRC3'));
    expect(part('Charge B').querySelector(':scope > chargelink > altimeter')).toBeNull();
    expect(part('RRC3').querySelector(':scope > chargelink')).toBeNull();
    // Every part has its own id.
    const ids = [...doc.querySelectorAll('id')].map((e) => e.textContent);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('come back on the parts the file names, whatever ids they get on load', () => {
    const back = importOrk(save(wired)).tree;
    expect(named(back, 'Main').id).not.toBe('main');
    expect(
      recoveryCharges(back).map((c) => [
        named(back, 'Charge A').id === c.nodeId ? 'A' : named(back, 'Charge B').id === c.nodeId ? 'B' : 'C',
        c.role,
        c.backup,
        c.deviceId === named(back, c.role === 'main' ? 'Main' : 'Drogue').id,
        c.altimeterName,
      ]),
    ).toEqual([
      ['A', 'main', false, true, 'RRC3'],
      ['B', 'main', true, true, null],
      ['C', 'drogue', false, true, 'RRC3'],
    ]);
    // And once more, unchanged.
    expect(recoveryCharges(importOrk(save(back)).tree)).toHaveLength(3);
  });

  it('are not copied a second time as unknown XML', () => {
    const twice = save(importOrk(save(wired)).tree);
    expect(twice.match(/<chargelink>/g)).toHaveLength(3);
  });

  it('are dropped for a charge whose device the file does not have', () => {
    const xml = save(wired).replace(/<device>[^<]*<\/device>/, '<device>no-such-part</device>');
    const back = importOrk(xml).tree;
    expect(recoveryCharges(back)).toHaveLength(2);
    expect(named(back, 'Charge A')[CHARGE_DEVICE_KEY]).toBeUndefined();
    expect(named(back, 'Charge A')[CHARGE_ORDER_KEY]).toBeUndefined();
  });
});

describe('a charge taken off its bay by hand', () => {
  it('stays off through a save, even with a name the old files went by', () => {
    const off = tree([charge('c1', 'Main charge', '', 'primary')]);
    const xml = save(off);
    expect(xml).toMatch(/<chargelink>\s*<order>primary<\/order>\s*<device(\/>|><\/device>)\s*<\/chargelink>/);
    const back = importOrk(xml).tree;
    expect(recoveryCharges(back)).toEqual([]);
    expect(named(back, 'Main charge')[CHARGE_DEVICE_KEY]).toBe('');
  });
});

describe('the backup marks', () => {
  it('come back on a flight computer and on a charge with no device yet', () => {
    const marked = tree([
      mass('alt', 'Second unit', { massComponentType: 'flightcomputer', backupUnit: true, unitRole: 'drogue' }),
      mass('c1', 'Spare', { massComponentType: CHARGE_TYPE, [CHARGE_ORDER_KEY]: 'backup' }),
    ]);
    const xml = save(marked);
    expect(xml).toContain('<isbackupunit>true</isbackupunit>');
    const motor = importOrk(save(tree([]))).tree;
    named(motor, 'Main')['motorBackup'] = true;
    const motorXml = save(motor);
    expect(motorXml.match(/<ismotorbackup>true<\/ismotorbackup>/g)).toHaveLength(1);
    expect(named(importOrk(motorXml).tree, 'Main')['motorBackup']).toBe(true);
    const back = importOrk(xml).tree;
    expect(named(back, 'Second unit')['backupUnit']).toBe(true);
    expect(xml).toContain('<unitrole>drogue</unitrole>');
    expect(named(back, 'Second unit')['unitRole']).toBe('drogue');
    expect(named(back, 'Spare')[CHARGE_ORDER_KEY]).toBe('backup');
    expect(save(back).match(/<isbackupunit>/g)).toHaveLength(1);
  });
});

describe("mmrocket-sim's charge marks", () => {
  it('read as the same links: the role and the device, by its id in the file', () => {
    const plain = save(tree([mass('c1', 'Main, backup charge', { massComponentType: CHARGE_TYPE })]));
    const doc = new DOMParser().parseFromString(plain, 'application/xml');
    const chuteId = [...doc.querySelectorAll('parachute')]
      .find((e) => e.querySelector(':scope > name')?.textContent === 'Drogue')!
      .querySelector(':scope > id')!.textContent!;
    const xml = plain.replace(
      '<name>Main, backup charge</name>',
      `<name mmrsim-charge-role="backup" mmrsim-charge-device="${chuteId}" mmrsim-charge-altimeter="RRC3">Main, backup charge</name>`,
    );
    const back = importOrk(xml).tree;
    // The device their mark names, not the one the name suggests.
    expect(recoveryCharges(back).map((c) => [c.role, c.backup, c.deviceId === named(back, 'Drogue').id])).toEqual([
      ['drogue', true, true],
    ]);
  });
});

describe('a file from before charges carried their links', () => {
  it('has each named charge linked on load', () => {
    const old = tree([mass('c1', 'Main charge'), mass('c2', 'Main backup charge')], [mass('c3', 'Drogue charge')]);
    const back = importOrk(save(old)).tree;
    expect(recoveryCharges(back).map((c) => [c.role, c.backup, c.tubeName])).toEqual([
      ['main', false, 'Upper'],
      ['main', true, 'Upper'],
      ['drogue', false, 'Lower'],
    ]);
    expect(save(back).match(/<chargelink>/g)).toHaveLength(3);
  });
});

describe("a charge's drogue or main tag in a saved .ork", () => {
  it("is written as the link's role and read back, and a file without one takes its device's role", () => {
    const tagged = tree(
      [],
      [mass('c', 'Charge C', { ...charge('c', 'Charge C', 'drogue', 'primary'), chargeRole: 'drogue' })],
    );
    const xml = save(tagged);
    expect(xml).toContain('<role>drogue</role>');
    expect(named(importOrk(xml).tree, 'Charge C')['chargeRole']).toBe('drogue');
    const older = importOrk(xml.replace('<role>drogue</role>', '')).tree;
    expect(named(older, 'Charge C')['chargeRole']).toBe('drogue');
  });
});
