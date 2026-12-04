// astra's flight front end (engine-astra/ts/sim/flight.ts): SimulationOptions read as OpenRocketEngine.buildConditions
// reads the app's JSON, with its defaults, checks and messages; the lookup tables parsed as lookupOf parses them;
// custom expressions read once every other option has been checked; and the kernel's answer shaped as the app's
// FlightResult.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildAstraDesign } from '../../../engine-astra/ts/design';
import { loadKernel, type AstraKernel } from '../../../engine-astra/ts/kernel';
import { failureMessage, flightSetup } from '../../../engine-astra/ts/sim/flight';
import { javaParseDouble } from '../../../engine-astra/ts/sim/lookup';
import {
  ATMOSPHERE_PROFILE,
  ATMOSPHERE_SITE,
  ATMOSPHERE_STANDARD,
  FAIL_BACKWARDS,
  FlightLevel,
  FlightOptions,
  FlightTableRow,
  GEODETIC_FLAT,
  GEODETIC_SPHERICAL,
  GRAVITY_CONSTANT,
  STEPPER_RK6,
} from '../../../engine-astra/ts/layout.generated';
import type { MotorSpec, RocketTree, SimulationOptions } from '../../src/engine/types';

type OptionsField = keyof typeof FlightOptions.fields;

/** The options buffer read back, field by field, and its levels. */
function readBack(o: SimulationOptions) {
  const { options } = flightSetup(o);
  const view = new DataView(options.buffer);
  const field = (name: OptionsField): number => {
    const f = FlightOptions.fields[name];
    return f.type === 'u32' ? view.getUint32(f.offset, true) : view.getFloat64(f.offset, true);
  };
  const levels: number[][] = [];
  for (let at = FlightOptions.size; at < options.byteLength; at += FlightLevel.size) {
    levels.push(
      (['altitude', 'a', 'b', 'c'] as const).map((k) => view.getFloat64(at + FlightLevel.fields[k].offset, true)),
    );
  }
  return { field, levels };
}

describe('astra flight options', () => {
  it('fills in the facade defaults', () => {
    const { field } = readBack({});
    expect(field('rodLength')).toBe(1);
    expect(field('rodDirection')).toBe(Math.PI / 2);
    expect(field('launchLatitude')).toBe(28.61);
    expect(field('launchLongitude')).toBe(-80.6);
    expect(field('geodetic')).toBe(GEODETIC_SPHERICAL);
    expect(field('atmosphere')).toBe(ATMOSPHERE_STANDARD);
    expect(field('timeStep')).toBe(0.05);
    expect(field('maxTime')).toBe(1200);
    expect(field('maxAngleStep')).toBe((3 * Math.PI) / 180);
    expect(field('randomSeed')).toBe(42);
    expect(field('windDirection')).toBe(Math.PI / 2);
    expect(field('constantGravity')).toBe(9.80665);
  });

  it('reads non-finite numbers as absent, casts the seed as Java does and ignores a step that is not positive', () => {
    expect(readBack({ launchRodLength: Number.NaN }).field('rodLength')).toBe(1);
    expect(readBack({ randomSeed: 1e12 }).field('randomSeed')).toBe(2147483647);
    expect(readBack({ randomSeed: -3.7 }).field('randomSeed') | 0).toBe(-3);
    expect(readBack({ timeStep: -1 }).field('timeStep')).toBe(0.05);
    expect(readBack({ maxAngleStep: 0 }).field('maxAngleStep')).toBe((3 * Math.PI) / 180);
    expect(readBack({ geodetic: 'flat', gravityModel: 'constant' }).field('geodetic')).toBe(GEODETIC_FLAT);
    expect(readBack({ gravityModel: 'Constant' as 'constant' }).field('gravityModel')).toBe(GRAVITY_CONSTANT);
  });

  it('bases the standard day at the site when any site condition is given', () => {
    const { field } = readBack({ launchAltitude: 800, pressure: 90000 });
    expect(field('atmosphere')).toBe(ATMOSPHERE_SITE);
    expect(field('temperature')).toBe(288.15);
    expect(field('pressure')).toBe(90000);
    expect(() => flightSetup({ temperature: -5 })).toThrow('Temperature must be positive (Kelvin)');
    expect(() => flightSetup({ relativeHumidity: 2 })).toThrow('Relative humidity must be between 0 and 1');
    expect(() => flightSetup({ launchAltitude: 20000, pressure: 9e4 })).toThrow('Too high first altitude');
  });

  it('anchors a forecast profile at the site, dropping levels below it, and refuses one out of order', () => {
    const { field, levels } = readBack({
      launchAltitude: 100,
      temperature: 290,
      pressure: 100000,
      atmosphereLevels: [
        { altitude: 2000, temperature: 280, pressure: 80000, relativeHumidity: 0.1 },
        { altitude: 50, temperature: 291, pressure: 101000, relativeHumidity: 0.2 },
        { altitude: 1000, temperature: 284, pressure: 90000, relativeHumidity: 0.3 },
      ],
    });
    expect(field('atmosphere')).toBe(ATMOSPHERE_PROFILE);
    expect(levels).toEqual([
      [100, 290, 100000, 0.3],
      [1000, 284, 90000, 0.3],
      [2000, 280, 80000, 0.1],
    ]);
    expect(() =>
      flightSetup({
        atmosphereLevels: [
          { altitude: 0, temperature: 290, pressure: 1e5, relativeHumidity: 0 },
          { altitude: 500, temperature: 285, pressure: 1e5, relativeHumidity: 0 },
        ],
      }),
    ).toThrow('atmosphere level 2 of 2 has a pressure no lower than the level below it');
  });

  it('refuses wind levels as the facade does', () => {
    const level = { speed: 3, direction: 1, stddev: 0 };
    expect(readBack({ windLevels: [{ altitude: 0, ...level }] }).levels).toEqual([[0, 3, 1, 0]]);
    expect(() => flightSetup({ windLevels: [{ altitude: Number.NaN, ...level }] })).toThrow(
      'wind level 1 of 1 has no usable altitude',
    );
    expect(() =>
      flightSetup({
        windLevels: [
          { altitude: 10, ...level },
          { altitude: 10, ...level },
        ],
      }),
    ).toThrow('wind levels repeat the altitude 10.0 m (level 2); each level needs its own altitude');
    // Java's Double.toString past 1e7 (astraFlightMessages.kernel.test.ts holds both to OpenRocket's own text).
    expect(() =>
      flightSetup({
        windLevels: [
          { altitude: 1e7, ...level },
          { altitude: 1e7, ...level },
        ],
      }),
    ).toThrow('wind levels repeat the altitude 1.0E7 m (level 2); each level needs its own altitude');
  });

  it("prints a backwards step as OpenRocket's steppers do", () => {
    expect(failureMessage(FAIL_BACKWARDS, [-1e-4, 0, 0])).toBe('Stepping backwards in time, timestep=-1.0E-4');
    expect(failureMessage(FAIL_BACKWARDS, [-0.05, 0, 0])).toBe('Stepping backwards in time, timestep=-0.05');
    expect(failureMessage(FAIL_BACKWARDS, [-2, 0, 0])).toBe('Stepping backwards in time, timestep=-2.0');
  });

  it('reads custom expressions after every other check, and refuses modes and steppers it does not know', () => {
    const expressions = [{ symbol: 'x', name: 'x', unit: '', expression: 't' }];
    expect(flightSetup({ expressions }).expressions?.list).toEqual(expressions);
    expect(flightSetup({}).expressions).toBeNull();
    expect(() => flightSetup({ expressions, stepper: 'euler' as 'rk4' })).toThrow('Unknown stepper');
    expect(() =>
      flightSetup({ expressions, windLevels: [{ altitude: Number.NaN, speed: 1, direction: 0, stddev: 0 }] }),
    ).toThrow('wind level 1 of 1 has no usable altitude');
    expect(() => flightSetup({ stepper: 'euler' as 'rk4' })).toThrow('Unknown stepper: euler (expected rk4 or rk6)');
    expect(() => flightSetup({ series: 'some' as 'full' })).toThrow('Unknown series mode: some');
    expect(readBack({ stepper: 'RK6' as 'rk6' }).field('stepper')).toBe(STEPPER_RK6);
    expect(readBack({ guideAwareRodClearance: true }).field('guideAware')).toBe(1);
  });

  it('writes the rail exit probe as a second flight on a rod no flight clears, for at most a minute', () => {
    expect(flightSetup({}).probe).toBeNull();
    expect(flightSetup({ railExitMinSpeed: 0 }).probe).toBeNull();
    const { options, probe } = flightSetup({ railExitMinSpeed: 15, maxTime: 30, launchRodLength: 2 });
    const field = (bytes: Uint8Array, name: OptionsField) =>
      new DataView(bytes.buffer).getFloat64(FlightOptions.fields[name].offset, true);
    expect(field(options, 'railProbeSpeed')).toBeNaN();
    expect(field(options, 'rodLength')).toBe(2);
    expect(field(probe!, 'railProbeSpeed')).toBe(15);
    expect(field(probe!, 'rodLength')).toBe(1e6);
    expect(field(probe!, 'maxTime')).toBe(30);
    expect(field(flightSetup({ railExitMinSpeed: 15 }).probe!, 'maxTime')).toBe(60);
  });
});

describe('astra lookup tables', () => {
  const rows = (o: SimulationOptions) => {
    const { options } = flightSetup(o);
    const view = new DataView(options.buffer);
    const u32 = (name: OptionsField) => view.getUint32(FlightOptions.fields[name].offset, true);
    const out: number[][] = [];
    for (let at = FlightOptions.size; at < options.byteLength; at += FlightTableRow.size) {
      out.push(
        (['mach', 'aoa', 'a', 'b', 'c'] as const).map((k) =>
          view.getFloat64(at + FlightTableRow.fields[k].offset, true),
        ),
      );
    }
    return { counts: [u32('dragRowCount'), u32('dragHasAoa'), u32('stabilityRowCount'), u32('stabilityHasAoa')], out };
  };

  it('reads either table in the order given, drag first, the separator from the first row', () => {
    const r = rows({
      dragLookup: ['Mach;CD', '# a comment row', '', '0.5;0.4', '0;0.6'],
      stabilityLookup: ['MACH,Angle Of Attack,Cn,Cm,Cp', '0,0,0,0,0.5', '0,10,1.8,34.6,0.5'],
    });
    expect(r.counts).toEqual([2, 0, 2, 1]);
    expect(r.out).toEqual([
      [0.5, 0, 0.4, 0, 0],
      [0, 0, 0.6, 0, 0],
      [0, 0, 0, 0, 0.5],
      [0, 10, 1.8, 34.6, 0.5],
    ]);
    // The separator comes from the first row given, a comment row or not.
    expect(() => flightSetup({ dragLookup: ['#;;', 'mach,cd', '0,1'] })).toThrow(
      "dragLookup: Lookup table header must contain a 'mach' column.",
    );
  });

  it('reads numbers as Double.parseDouble does', () => {
    expect(javaParseDouble(' 1.5d ')).toBe(1.5);
    expect(javaParseDouble('+.5e1f')).toBe(5);
    expect(javaParseDouble('-Infinity')).toBe(-Infinity);
    expect(javaParseDouble('NaN')).toBeNaN();
    expect(javaParseDouble('0x1.8p1')).toBe(3);
    expect(javaParseDouble('0x1p-1074')).toBe(5e-324);
    expect(javaParseDouble('0x1.fffffffffffff8p1023')).toBe(Infinity);
    expect(javaParseDouble('')).toBeNull();
    expect(javaParseDouble('1,5')).toBeNull();
    expect(javaParseDouble('0x10')).toBeNull();
    expect(javaParseDouble('infinity')).toBeNull();
  });

  it("refuses a table as CsvMachAoALookup does, the option's name first", () => {
    const refusals: [SimulationOptions, string][] = [
      [{ dragLookup: ['mach,cn', '0,0.5'] }, "dragLookup: Lookup table header missing required column 'cd'."],
      [
        { stabilityLookup: ['mach,cn,cm', '0,1,2'] },
        "stabilityLookup: Lookup table header missing required column 'cp'.",
      ],
      [{ dragLookup: ['', '# only a comment'] }, 'dragLookup: Lookup table is missing a header row'],
      [{ dragLookup: ['mach,cd'] }, 'dragLookup: No lookup data added'],
      [{ dragLookup: ['mach,cd', '0.1'] }, "dragLookup: Row missing value for column 'cd'"],
      [{ dragLookup: ['mach,cd', '0.1, abc '] }, "dragLookup: Illegal numeric value 'abc' in column 'cd'"],
      [{ dragLookup: ['mach,aoa,cd', 'x,0,1'] }, "dragLookup: Illegal numeric value 'x' in column 'mach'"],
    ];
    for (const [o, message] of refusals) expect(() => flightSetup(o), JSON.stringify(o)).toThrow(message);
  });
});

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
    kernel = await loadKernel(
      readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url))),
    );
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
