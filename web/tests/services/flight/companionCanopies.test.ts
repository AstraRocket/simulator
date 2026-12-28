import { describe, it, expect } from 'vitest';
import {
  canopyCdA,
  flownCompanions,
  flownSpillHole,
  plannedCompanions,
} from '../../../src/services/flight/companionCanopies';
import {
  canopyDiameter,
  canopyDiameterBeside,
  rateUnderCdA,
  spillHoleShare,
} from '../../../src/services/flight/recoverySizing';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import type { ComponentNode, FlightResult, RocketTree } from '../../../src/engine/types';

const chute = (id: string, extra: Record<string, unknown> = {}): ComponentNode =>
  ({ type: 'parachute', id, name: id, diameter: 0.5, cd: 0.8, ...extra }) as unknown as ComponentNode;

const tree = (sustainer: ComponentNode[], booster: ComponentNode[] = []): RocketTree =>
  ({
    name: 'Two stage',
    components: [
      { type: 'stage', id: 'top', name: 'Sustainer', children: [{ type: 'bodytube', id: 'b1', children: sustainer }] },
      { type: 'stage', id: 'low', name: 'Booster', children: [{ type: 'bodytube', id: 'b2', children: booster }] },
    ],
  }) as unknown as RocketTree;

const area = (d: number) => (Math.PI * d * d) / 4;

describe('canopyCdA', () => {
  it("is a parachute's stored Cd times its canopy area", () => {
    expect(canopyCdA(chute('c'), 'openrocket')).toBeCloseTo(0.8 * area(0.5), 12);
  });

  it("is a streamer's computed Cd on Auto, as Streamer.getComponentCD, times its strip", () => {
    const s = {
      type: 'streamer',
      id: 's',
      stripLength: 0.5,
      stripWidth: 0.05,
      cdAuto: true,
    } as unknown as ComponentNode;
    const cd = Math.min((0.034 * ((0.067 + 0.025) / 0.105) * 1.5) / 0.5, 0.4);
    expect(canopyCdA(s, 'openrocket')).toBeCloseTo(cd * 0.025, 12);
    expect(canopyCdA({ ...s, cdAuto: false, cd: 0.3 } as ComponentNode, 'openrocket')).toBeCloseTo(0.3 * 0.025, 12);
  });
});

describe('plannedCompanions', () => {
  const drogue = chute('drogue', { deployEvent: 'apogee' });
  const main = chute('main', { deployEvent: 'altitude', deployAltitude: 150 });
  const twin = chute('twin', { deployEvent: 'altitude', deployAltitude: 150 });
  const higher = chute('higher', { deployEvent: 'altitude', deployAltitude: 300 });
  const elsewhere = chute('elsewhere', { deployEvent: 'apogee' });
  const t = tree([drogue, main, twin, higher], [elsewhere]);
  const config = newFlightConfig();

  it('counts, for a main, the drogue already open and a twin opening with it', () => {
    const c = plannedCompanions(t, config, main, 'openrocket');
    expect(c.names.sort()).toEqual(['drogue', 'twin']);
    expect(c.cdA).toBeCloseTo(2 * 0.8 * area(0.5), 12);
  });

  it('leaves out a canopy set higher, which the rocket may never reach, and one in another stage', () => {
    expect(plannedCompanions(t, config, main, 'openrocket').names).not.toContain('higher');
    expect(plannedCompanions(t, config, main, 'openrocket').names).not.toContain('elsewhere');
  });

  it('counts nothing that opens later for a drogue', () => {
    expect(plannedCompanions(t, config, drogue, 'openrocket').names).toEqual([]);
  });

  it('leaves out a canopy in an ignored part', () => {
    const ignoredTwin = { ...twin, ignored: true } as ComponentNode;
    const withIgnored = tree([drogue, main, ignoredTwin]);
    expect(plannedCompanions(withIgnored, config, main, 'openrocket').names).toEqual(['drogue']);
  });

  it("follows the configuration's deployment override", () => {
    const moved = { ...config, deployments: { twin: { deployAltitude: 100 } } };
    expect(plannedCompanions(t, moved, main, 'openrocket').names).toEqual(['drogue']);
  });
});

describe('flownCompanions', () => {
  const drogue = chute('drogue');
  const main = chute('main');
  const late = chute('late');
  const t = tree([drogue, main, late]);
  const run = {
    summary: {},
    name: '',
    events: [
      { type: 'APOGEE', time: 5 },
      { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 5, source: 'drogue', sourceId: 'drogue' },
      { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 15, source: 'main', sourceId: 'main' },
      { type: 'RECOVERY_DEVICE_DEPLOYMENT', time: 20, source: 'late', sourceId: 'late' },
      { type: 'GROUND_HIT', time: 25 },
    ],
    series: { time: [0, 5, 15, 20, 25], mass: [1, 1, 1, 1, 1], velocity: [0, -1, -20, -6, -5] },
  } as unknown as FlightResult;
  const ref = (id: string) => ({ id, name: id, nameShared: false });

  it('counts what had opened by the time this canopy opened, not what opened after', () => {
    expect(flownCompanions(t, run, main, ref('main'), 'openrocket')?.names).toEqual(['drogue']);
    expect(flownCompanions(t, run, drogue, ref('drogue'), 'openrocket')?.names).toEqual([]);
  });

  it('has no answer for a canopy the flight never opened', () => {
    expect(flownCompanions(t, run, chute('none'), ref('none'), 'openrocket')).toBeNull();
  });
});

describe('sizing beside other canopies', () => {
  const m = 2;
  const rho = 1.225;

  it('sizes only the drag the others leave missing', () => {
    const other = 0.8 * area(0.5);
    const d = canopyDiameterBeside(m, 5, 0.8, rho, other)!;
    // Together they come down at the target rate.
    expect(rateUnderCdA(m, 0.8 * area(d) + other, rho)).toBeCloseTo(5, 9);
    expect(d).toBeLessThan(canopyDiameter(m, 5, 0.8, rho));
  });

  it('is not needed when the others alone are slow enough', () => {
    expect(canopyDiameterBeside(m, 25, 0.8, rho, 0.8 * area(1))).toBeNull();
  });

  it('is the lone size with nothing beside it', () => {
    expect(canopyDiameterBeside(m, 5, 0.8, rho, 0)).toBe(canopyDiameter(m, 5, 0.8, rho));
  });
});

describe('a spill hole on the MMRocket model', () => {
  const m = 2;
  const rho = 1.225;
  const vented = chute('v', { spillHoleDiameter: 0.1 });

  it('is the canopy area the hole leaves, the hole capped at 0.95 of the canopy', () => {
    expect(spillHoleShare(0.1, 0.5)).toBeCloseTo(0.96, 12);
    expect(spillHoleShare(1, 0.5)).toBeCloseTo(1 - 0.95 ** 2, 12);
    expect(spillHoleShare(0, 0.5)).toBe(1);
    expect(spillHoleShare(Number.POSITIVE_INFINITY, 0.5)).toBe(1);
    expect(spillHoleShare(0.1, 0)).toBe(1);
  });

  it("scales a chute's drag area only on the MMRocket model, as the engines fly it", () => {
    expect(flownSpillHole(vented, 'openrocket')).toBe(0);
    expect(flownSpillHole(vented, 'mmrocket')).toBe(0.1);
    expect(canopyCdA(vented, 'openrocket')).toBe(canopyCdA(chute('c'), 'openrocket'));
    expect(canopyCdA(vented, 'mmrocket')).toBeCloseTo(0.8 * 0.96 * area(0.5), 12);
  });

  it('sizes a canopy that keeps its hole to land at the target rate', () => {
    for (const other of [0, 0.8 * area(0.3)]) {
      const d = canopyDiameterBeside(m, 5, 0.8, rho, other, 0.1)!;
      expect(rateUnderCdA(m, 0.8 * spillHoleShare(0.1, d) * area(d) + other, rho)).toBeCloseTo(5, 9);
      expect(d).toBeGreaterThan(canopyDiameterBeside(m, 5, 0.8, rho, other)!);
    }
  });

  it('sizes past the cap when the hole is wider than 0.95 of the canopy it needs', () => {
    const d = canopyDiameterBeside(m, 5, 0.8, rho, 0, 5)!;
    expect(5).toBeGreaterThan(0.95 * d);
    expect(rateUnderCdA(m, 0.8 * spillHoleShare(5, d) * area(d), rho)).toBeCloseTo(5, 9);
  });
});
