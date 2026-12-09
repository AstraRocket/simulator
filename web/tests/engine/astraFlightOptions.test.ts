// astra's flight answer through the kernel, shaped as the app's FlightResult. The options and lookup table checks
// are the kernel's (engine-astra/kernel/src/front/sim/setup.rs, and lookup.rs for the number reader).
import { beforeAll, describe, expect, it } from 'vitest';
import { buildAstraDesign } from '../../src/engine/vendor/astra/design';
import { loadKernel, type AstraKernel } from '../../src/engine/vendor/astra/kernel';
import type { MotorSpec, RocketTree } from '../../src/engine/types';
import { astraKernelBytes } from '../testing/astraKernel';

const MOTOR: MotorSpec = {
  designation: 'C6',
  diameter: 0.018,
  length: 0.07,
  times: [0, 0.2, 1.0, 1.8],
  thrusts: [0, 14, 5, 0],
  masses: [0.024, 0.022, 0.015, 0.0125],
  cgX: 0.035,
  ejectionDelay: 3,
};

const ROCKET: RocketTree = {
  name: 'Test',
  components: [
    {
      type: 'stage',
      id: 'stage',
      name: 'Sustainer',
      children: [
        { type: 'nosecone', id: 'nose', length: 0.1, aftRadius: 0.0125, thickness: 0.002 },
        {
          type: 'bodytube',
          id: 'tube',
          name: 'Body',
          length: 0.3,
          outerRadius: 0.0125,
          thickness: 0.001,
          motorMount: true,
          children: [
            { type: 'parachute', id: 'chute', name: 'Chute', diameter: 0.3, deployEvent: 'ejection' },
            {
              type: 'trapezoidfinset',
              id: 'fins',
              finCount: 3,
              rootChord: 0.05,
              tipChord: 0.03,
              height: 0.03,
              thickness: 0.002,
              position: { method: 'bottom', offset: 0 },
            },
          ],
        },
      ],
    },
  ],
};

describe('astra flight results', () => {
  let kernel: AstraKernel;
  beforeAll(async () => {
    kernel = await loadKernel(astraKernelBytes());
  });

  const design = () => {
    const d = buildAstraDesign(ROCKET, { kernel, lengthUnit: () => 'cm' });
    d.setMotorById('tube', MOTOR);
    return d;
  };

  it('flies to the ground under the recovery device, naming every event source as OpenRocket does', () => {
    const f = design().flight();
    expect(f.end.reason).toBe('ground');
    // Apogee comes before or after the charge, as the design flies; every other event in this order.
    expect(f.events.filter((e) => e.type === 'APOGEE').map((e) => e.source)).toEqual(['Test']);
    // A warning's SIM_WARN names no source, and comes where the warning was raised.
    expect(f.events.filter((e) => e.type === 'SIM_WARN')).toHaveLength(f.warnings!.length);
    const named = f.events.filter((e) => e.type !== 'APOGEE' && e.type !== 'SIM_WARN');
    expect(named.map((e) => [e.type, e.source, e.sourceId])).toEqual([
      ['LAUNCH', 'Test', undefined],
      ['IGNITION', 'Body', 'tube'],
      ['LIFTOFF', undefined, undefined],
      ['LAUNCHROD', undefined, undefined],
      ['BURNOUT', 'Body', 'tube'],
      ['EJECTION_CHARGE', 'Sustainer', 'stage'],
      ['RECOVERY_DEVICE_DEPLOYMENT', 'Chute', 'chute'],
      ['GROUND_HIT', undefined, undefined],
      ['SIMULATION_END', undefined, undefined],
    ]);
    expect(f.summary.maxAltitude).toBeGreaterThan(50);
    expect(f.summary.deploymentVelocity).toBeGreaterThan(0);
    expect(f.summary.groundHitVelocity).toBeGreaterThan(0);
    expect(f.end.time).toBe(f.summary.flightTime);
  });

  it('records the named channels and, in full, every symbol', () => {
    const summary = design().flight({ series: 'summary' }).series;
    expect(Object.keys(summary)).toHaveLength(12 + 5);
    expect(summary.Pl).toBeDefined();
    expect(summary.CNα).toBeUndefined();
    const full = design().flight({ series: 'full' }).series;
    expect(Object.keys(full)).toHaveLength(70);
    // Before the guide is cleared no CP is stored: NaN in a named channel, null in a symbol's.
    expect(full.cpLocation[0]).toBeNaN();
    expect(full['CNα']![0]).toBeNull();
  });

  const twoStages = (booster: Record<string, unknown>): RocketTree => ({
    ...ROCKET,
    components: [
      ...ROCKET.components,
      {
        type: 'stage',
        id: 'booster',
        name: 'Booster',
        ...booster,
        children: [{ type: 'bodytube', id: 'lower', length: 0.2, outerRadius: 0.0125, thickness: 0.001 }],
      } as RocketTree['components'][number],
    ],
  });

  it('flies another active stage along, in one branch, while nothing separates it', () => {
    const d = buildAstraDesign(twoStages({}), { kernel, lengthUnit: () => 'cm' });
    d.setMotorById('tube', MOTOR);
    // The booster carries no motor, so the sustainer's lights at launch.
    d.setMotorIgnitionById('tube', 'launch');
    const f = d.flight();
    expect(f.end.reason).toBe('ground');
    expect(f.branches).toBeUndefined();
    expect(f.branchEnds).toHaveLength(1);
  });

  it('flies a separated stage as a branch of its own, named for it', () => {
    const d = buildAstraDesign(twoStages({ separationEvent: 'launch', separationDelay: 0.5 }), {
      kernel,
      lengthUnit: () => 'cm',
    });
    d.setMotorById('tube', MOTOR);
    d.setMotorIgnitionById('tube', 'launch');
    const f = d.flight();
    expect(f.branches?.map((b) => b.name)).toEqual(['Sustainer', 'Booster']);
    expect(f.events.filter((e) => e.type === 'STAGE_SEPARATION').map((e) => [e.source, e.sourceId])).toEqual([
      ['Booster', 'booster'],
    ]);
    // The separated stage's branch starts with the flight's points up to the separation, then flies on its own.
    const booster = f.branches![1]!;
    expect(booster.events[0]!.type).toBe('STAGE_SEPARATION');
    expect(booster.series.time[0]).toBe(f.series.time[0]);
    expect(f.branchEnds.map((e) => e.reason)).toEqual(['ground', 'ground']);
  });
});
