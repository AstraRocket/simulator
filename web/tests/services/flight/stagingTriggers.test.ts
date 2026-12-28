import { describe, expect, it } from 'vitest';
import { C6 } from '../../../src/engine/api';
import { PLUGGED_DELAY, type RocketTree } from '../../../src/engine/types';
import { newFlightConfig, type MountMotor } from '../../../src/services/flight/flightConfigs';
import { stagingFindings, stagingFlightFindings } from '../../../src/services/flight/stagingTriggers';
import { TWO_STAGE } from '../../testing/twoStageFlight';

const tree = (separationEvent = 'burnout'): RocketTree => {
  const t = JSON.parse(JSON.stringify(TWO_STAGE)) as RocketTree;
  t.components[1]!['separationEvent'] = separationEvent;
  return t;
};

const motors = (sustainer: Partial<MountMotor> | null, booster: Partial<MountMotor> | null) =>
  newFlightConfig({
    ...(sustainer ? { 'sustainer-mount': { spec: { ...C6, ejectionDelay: 5 }, ...sustainer } } : {}),
    ...(booster ? { 'booster-mount': { spec: { ...C6, ejectionDelay: 0 }, ...booster } } : {}),
  });

const named = (found: { kind: string; part: { id?: unknown }; waits: string }[]) =>
  found.map((f) => `${f.kind}:${String(f.part.id)}:${f.waits}`);

describe('stagingFindings', () => {
  it('finds nothing in staging that works', () => {
    expect(stagingFindings(tree(), motors({ ignitionEvent: 'burnout' }, {}))).toEqual([]);
    expect(stagingFindings(tree('ejection'), motors({}, {}))).toEqual([]);
  });

  it('leaves a separation set to Never, and one on launch, apogee or altitude, to the settings', () => {
    for (const event of ['never', 'launch', 'apogee', 'altitudeascending']) {
      expect(stagingFindings(tree(event), motors({}, null)).filter((f) => f.kind === 'separation')).toEqual([]);
    }
  });

  it('leaves a motor set to Never, but names the separation that waits on it', () => {
    const found = stagingFindings(tree('ignition'), motors({ ignitionEvent: 'never' }, { ignitionEvent: 'never' }));
    expect(named(found)).toEqual(['separation:boo:ignition']);
  });

  it('leaves to the plugged-motor warning a sustainer waiting on a plugged charge', () => {
    const plugged = { spec: { ...C6, ejectionDelay: PLUGGED_DELAY } };
    expect(named(stagingFindings(tree(), motors({ ignitionEvent: 'ejectioncharge' }, plugged)))).toEqual([]);
  });

  it('names nothing in a grounded booster stage, whose sustainer then lights at launch', () => {
    const config = { ...motors({}, null), grounded: ['boo'] };
    expect(stagingFindings(tree(), config)).toEqual([]);
  });

  it('flies no motor in an ignored mount, so what waits on it is named', () => {
    const t = tree();
    const mount = t.components[1]!.children![0]!.children!.find((n) => n.id === 'booster-mount')!;
    mount['ignored'] = true;
    expect(named(stagingFindings(t, motors({}, {})))).toEqual([
      'ignition:sustainer-mount:ejection',
      'separation:boo:burnout',
    ]);
  });

  it("follows the configuration's own separation event", () => {
    const config = {
      ...motors({ ignitionEvent: 'launch' }, null),
      separations: { boo: { separationEvent: 'burnout' } },
    };
    expect(named(stagingFindings(tree('launch'), config))).toEqual(['separation:boo:burnout']);
  });
});

describe('stagingFlightFindings', () => {
  const config = motors({ ignitionEvent: 'launch' }, null);
  const flight = (events: object[]) => ({ summary: {}, events, series: { time: [0] } }) as never;

  it('names what the flight shows did not happen', () => {
    const result = flight([{ type: 'IGNITION', time: 0, sourceId: 'sustainer-mount' }]);
    expect(named(stagingFlightFindings(tree(), config, result))).toEqual(['separation:boo:burnout']);
  });

  it('drops what the flight shows did happen', () => {
    const result = flight([
      { type: 'IGNITION', time: 0, sourceId: 'sustainer-mount' },
      { type: 'STAGE_SEPARATION', time: 2, sourceId: 'boo' },
    ]);
    expect(stagingFlightFindings(tree(), config, result)).toEqual([]);
  });

  it('says nothing for a result read from a file, whose events name no parts by id', () => {
    const result = flight([{ type: 'IGNITION', time: 0, source: 'Sustainer' }]);
    expect(stagingFlightFindings(tree(), config, result)).toEqual([]);
  });
});
