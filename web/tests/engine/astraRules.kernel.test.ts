// astra's own flight rules (engine-astra/kernel/src/sim/flight/rules.rs), flown through the contract on the contract
// scenarios: desktop's AirStart and StopSimulation extensions, and the event rules (stop at an event, light a stage or
// deploy a device once a condition holds after the launch guide). No other engine flies them, so each is held to what
// it promises in the flight it changes; the OpenRocket backends refuse them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../../engine-astra/ts/kernel';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { AstraOnlyOptionError, refuseAstraOnlyOptions } from '../../src/engine/astraOnly';
import type { EngineDesign } from '../../src/engine/contract';
import type { FlightResult, SimulationOptions } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenario = (id: string): Scenario =>
  JSON.parse(readFileSync(join(scenarioDir, `${id}.json`), 'utf8')) as Scenario;
const kernelBytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));

beforeAll(async () => {
  __setAstraKernelForTests(await loadKernel(kernelBytes));
});

function fresh(s: Scenario): EngineDesign {
  const design = astraBackend.build(s.tree);
  for (const { mountId, motor, ignition } of s.setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of s.setup.groundedStages) design.setStageActiveById(id, false);
  return design;
}

const fly = (s: Scenario, extra: SimulationOptions = {}): FlightResult =>
  fresh(s).simulate({ ...s.flight, series: 'full', ...extra });

/** A series' value at time `t`, between the points around it. */
function at(f: FlightResult, series: 'altitude' | 'velocity', t: number): number {
  const time = f.series.time;
  const values = f.series[series];
  const right = time.findIndex((x) => x >= t);
  if (right <= 0) return values[Math.max(right, 0)]!;
  const left = right - 1;
  return values[left]! + ((t - time[left]!) * (values[right]! - values[left]!)) / (time[right]! - time[left]!);
}

const SIMPLE = scenario('dual-parachute-deployment');
const STAGED = scenario('two-stage-high-power-rocket');
const SUSTAINER = '54696a89-0956-4ac7-af2d-12f6057b2e76';
const SUSTAINER_MOUNT = '2ab99172-8eb5-4315-b6ea-1dffe4605b03';
const MAIN = '1453d8bd-c114-4f31-9109-9b9e7e21fad8';

describe("desktop's extensions on astra", () => {
  it('AirStart starts the flight above the site, moving along the rocket', () => {
    const plain = fly(SIMPLE);
    const air = fly(SIMPLE, { airStart: { altitude: 300, velocity: 80 } });
    expect(air.series.altitude[0]).toBe(300);
    expect(air.series.velocity[0]).toBeCloseTo(80, 9);
    expect(air.summary.maxAltitude!).toBeGreaterThan(plain.summary.maxAltitude! + 300);
  });

  it('StopSimulation ends the flight at its whole-second time', () => {
    const f = fly(SIMPLE, { stopSimulation: { time: 3.7, step: 1_000_000 } });
    const end = f.events.at(-1)!;
    expect(end.type).toBe('SIMULATION_END');
    expect(end.time).toBeGreaterThanOrEqual(3);
    expect(end.time).toBeLessThan(3.2);
  });

  it('StopSimulation ends the flight at its step count', () => {
    const f = fly(SIMPLE, { stopSimulation: { time: 1000, step: 40 } });
    expect(f.series.time.length).toBeLessThanOrEqual(42);
    expect(f.events.at(-1)?.type).toBe('SIMULATION_END');
  });
});

describe("desktop's RollControl on astra", () => {
  const roll = {
    controlFinName: 'Trapezoidal fin set',
    startTime: 0.5,
    setPoint: 2 * Math.PI,
    finRate: (10 * Math.PI) / 180,
    maxFinAngle: (15 * Math.PI) / 180,
    kp: 0.007,
    ki: 0.2,
  };
  const series = (f: FlightResult, key: string) =>
    (f.series as unknown as Record<string, (number | null)[]>)[key] ?? [];
  const peak = (values: (number | null)[]) => Math.max(...values.map((v) => Math.abs(v ?? 0)));

  it('turns the named fin set to spin the rocket toward its target roll rate', () => {
    const plain = fly(SIMPLE);
    const controlled = fly(SIMPLE, { rollControl: roll });
    // The fins fly uncanted, so the plain flight barely rolls; the controller cants them after its start time.
    const plainRoll = series(plain, 'dΦ');
    const roll1 = series(controlled, 'dΦ');
    expect(roll1.length).toBeGreaterThan(0);
    expect(peak(roll1)).toBeGreaterThan(peak(plainRoll) + 1);
    // Before the start time the fins fly as designed: the same flight to the bit.
    const early = series(controlled, 'time').findIndex((t) => (t ?? 0) > 0.5);
    expect(roll1.slice(0, early)).toEqual(plainRoll.slice(0, early));
  });

  it('fails the flight, as desktop does, when no fin set has the name', () => {
    expect(() => fly(SIMPLE, { rollControl: { ...roll, controlFinName: 'CONTROL' } })).toThrow(
      "A fin set with name 'CONTROL' was not found",
    );
  });
});

describe('event rules on astra', () => {
  it('a stop rule ends the flight at its event', () => {
    const f = fly(SIMPLE, { rules: [{ action: 'stop', event: 'APOGEE' }] });
    const apogee = f.events.find((e) => e.type === 'APOGEE')!;
    expect(f.series.time.at(-1)! - apogee.time).toBeLessThan(0.2);
    expect(f.events.some((e) => e.type === 'GROUND_HIT')).toBe(false);
  });

  it('an ignition rule lights its stage once the speed drops back below its value, in place of its own ignition', () => {
    const plain = fly(STAGED);
    const lit = (f: FlightResult) => f.events.find((e) => e.type === 'IGNITION' && e.sourceId === SUSTAINER_MOUNT)!;
    const f = fly(STAGED, {
      rules: [
        { action: 'ignite', stageId: SUSTAINER, when: { quantity: 'speed', comparison: 'below', value: 60 }, delay: 0 },
      ],
    });
    const ignition = lit(f);
    // Its own ignition is at the booster's burnout; the rule waits for the coast to slow it.
    expect(ignition.time).toBeGreaterThan(lit(plain).time + 0.1);
    expect(at(f, 'velocity', ignition.time)).toBeLessThan(60.5);
    expect(at(f, 'velocity', ignition.time - 0.1)).toBeGreaterThan(59);
  });

  it('a deployment rule deploys its device once the altitude comes back down through its value, in place of its own event', () => {
    const f = fly(SIMPLE, {
      rules: [
        { action: 'deploy', deviceId: MAIN, when: { quantity: 'altitude', comparison: 'below', value: 300 }, delay: 0 },
      ],
    });
    const deploy = f.events.find((e) => e.type === 'RECOVERY_DEVICE_DEPLOYMENT' && e.sourceId === MAIN)!;
    expect(deploy).toBeDefined();
    expect(at(f, 'altitude', deploy.time)).toBeGreaterThan(285);
    expect(at(f, 'altitude', deploy.time)).toBeLessThan(301);
    expect(f.events.filter((e) => e.type === 'RECOVERY_DEVICE_DEPLOYMENT' && e.sourceId === MAIN)).toHaveLength(1);
  });

  it('refuses a rule lighting the stage the rocket lifts off on, which no rule could ever reach', () => {
    expect(() =>
      fly(SIMPLE, {
        rules: [
          {
            action: 'ignite',
            stageId: '45c0c4af-f20e-4cb9-bd63-d3d6aef0e728',
            when: { quantity: 'speed', comparison: 'below', value: 50 },
          },
        ],
      }),
    ).toThrow(/lights the stage the rocket lifts off on/);
  });

  it('refuses a rule naming a stage the flight does not have', () => {
    expect(() =>
      fly(SIMPLE, {
        rules: [{ action: 'ignite', stageId: 'nope', when: { quantity: 'speed', comparison: 'below', value: 1 } }],
      }),
    ).toThrow(/lights a stage this flight does not have/);
  });
});

describe('the OpenRocket backends', () => {
  it('refuse every option only astra flies', () => {
    const options: SimulationOptions[] = [
      { airStart: { altitude: 1, velocity: 1 } },
      { stopSimulation: { time: 1, step: 1 } },
      { rules: [{ action: 'stop', event: 'APOGEE' }] },
      { rollControl: { controlFinName: 'x', startTime: 0, setPoint: 0, finRate: 0, maxFinAngle: 0, kp: 0, ki: 0 } },
    ];
    for (const o of options) expect(() => refuseAstraOnlyOptions(o)).toThrow(AstraOnlyOptionError);
    expect(() => refuseAstraOnlyOptions({ windAverage: 2 })).not.toThrow();
  });
});
