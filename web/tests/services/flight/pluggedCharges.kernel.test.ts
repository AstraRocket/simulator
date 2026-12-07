import { describe, expect, it, vi } from 'vitest';
import { C6 } from '../../../src/engine/api';
import { PLUGGED_DELAY, type FlightResult, type MotorSpec, type RocketTree } from '../../../src/engine/types';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import { pluggedFindings } from '../../../src/services/flight/pluggedCharges';
import { loadEngine } from '../../testing/kernelGeometry';
import { TWO_STAGE } from '../../testing/twoStageFlight';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS });

const tree = TWO_STAGE as unknown as RocketTree;

async function fly(sustainerDelay: number, boosterDelay = 0, sustainerIgnition = 'burnout'): Promise<FlightResult> {
  const engine = await loadEngine();
  engine.reset();
  const h = engine.buildRocket(JSON.stringify(TWO_STAGE));
  const times = [0, 0.1, 0.3, 0.5, 1.0, 1.5, 1.85, 2.0];
  const thrusts = [0, 12.0, 6.0, 5.1, 4.9, 4.8, 4.5, 0];
  const masses = [0.024, 0.0231, 0.0215, 0.0202, 0.0174, 0.0147, 0.0133, 0.0132];
  engine.setMotorById(h, 'sustainer-mount', 'C6', 0.018, 0.07, times, thrusts, masses, 0.035, sustainerDelay);
  engine.setMotorById(h, 'booster-mount', 'C6', 0.018, 0.07, times, thrusts, masses, 0.035, boosterDelay);
  engine.setMotorIgnitionById(h, 'sustainer-mount', sustainerIgnition, sustainerIgnition === 'burnout' ? 1 : 0);
  return JSON.parse(engine.simulateJson(h, JSON.stringify({ launchRodLength: 1, randomSeed: 7 }))) as FlightResult;
}

const configWith = (sustainer: MotorSpec) =>
  newFlightConfig({
    'sustainer-mount': { spec: sustainer, ignitionEvent: 'burnout', ignitionDelay: 1 },
    'booster-mount': { spec: { ...C6, ejectionDelay: 0 } },
  });

describe('a plugged sustainer in a real flight', () => {
  it('names the sustainer chute, which the flight never deployed', async () => {
    const result = await fly(Number.POSITIVE_INFINITY);
    const found = pluggedFindings(tree, configWith({ ...C6, ejectionDelay: PLUGGED_DELAY }), result);
    expect(found.map((f) => `${f.kind}:${f.part.id}`)).toEqual(['device:sustainer-chute']);
  });

  it('names nothing when the sustainer has a delay', async () => {
    const result = await fly(5);
    expect(pluggedFindings(tree, configWith({ ...C6, ejectionDelay: 5 }), result)).toEqual([]);
  });
});

describe('a plugged booster under an Automatic sustainer in a real flight', () => {
  const config = (booster: MotorSpec) =>
    newFlightConfig({
      'sustainer-mount': { spec: { ...C6, ejectionDelay: 5 } },
      'booster-mount': { spec: booster },
    });

  it('names the sustainer motor the flight never lit, and the booster chute', async () => {
    const result = await fly(5, Number.POSITIVE_INFINITY, 'automatic');
    const found = pluggedFindings(tree, config({ ...C6, ejectionDelay: PLUGGED_DELAY }), result);
    expect(found.map((f) => `${f.kind}:${f.part.id}`)).toEqual(['device:booster-chute', 'ignition:sustainer-mount']);
  });

  it('names nothing when the booster charge fires', async () => {
    const result = await fly(5, 0, 'automatic');
    expect(pluggedFindings(tree, config({ ...C6, ejectionDelay: 0 }), result)).toEqual([]);
  });
});

// A charge pressurizes its own assembly only: the core's charge does not open the pod's chute.
const PODS = {
  name: 'Pods',
  components: [
    {
      id: 'stage',
      type: 'stage',
      children: [
        { id: 'nose', type: 'nosecone', length: 0.07, aftRadius: 0.012, thickness: 0.002 },
        {
          id: 'body',
          type: 'bodytube',
          length: 0.3,
          outerRadius: 0.012,
          thickness: 0.0003,
          children: [
            {
              id: 'fins',
              type: 'trapezoidfinset',
              finCount: 3,
              rootChord: 0.05,
              tipChord: 0.03,
              sweep: 0.02,
              height: 0.03,
              thickness: 0.003,
            },
            {
              id: 'core',
              type: 'innertube',
              length: 0.07,
              outerRadius: 0.0095,
              thickness: 0.0005,
              motorMount: true,
              position: { method: 'bottom', offset: 0 },
            },
            { id: 'core-chute', type: 'parachute', diameter: 0.3 },
            {
              id: 'pod',
              type: 'podset',
              instanceCount: 1,
              radiusOffset: 0.03,
              children: [
                {
                  id: 'pod-body',
                  type: 'bodytube',
                  length: 0.15,
                  outerRadius: 0.012,
                  thickness: 0.0003,
                  children: [
                    {
                      id: 'side',
                      type: 'innertube',
                      length: 0.07,
                      outerRadius: 0.0095,
                      thickness: 0.0005,
                      motorMount: true,
                      position: { method: 'bottom', offset: 0 },
                    },
                    { id: 'pod-chute', type: 'parachute', diameter: 0.2 },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

describe('a plugged pod motor beside a delayed core motor in a real flight', () => {
  it('names the pod chute only, which the core charge does not open', async () => {
    const engine = await loadEngine();
    engine.reset();
    const h = engine.buildRocket(JSON.stringify(PODS));
    const times = [0, 0.1, 0.3, 0.5, 1.0, 1.5, 1.85, 2.0];
    const thrusts = [0, 12.0, 6.0, 5.1, 4.9, 4.8, 4.5, 0];
    const masses = [0.024, 0.0231, 0.0215, 0.0202, 0.0174, 0.0147, 0.0133, 0.0132];
    engine.setMotorById(h, 'core', 'C6', 0.018, 0.07, times, thrusts, masses, 0.035, 5);
    engine.setMotorById(h, 'side', 'C6', 0.018, 0.07, times, thrusts, masses, 0.035, Number.POSITIVE_INFINITY);
    const result = JSON.parse(
      engine.simulateJson(h, JSON.stringify({ launchRodLength: 1, randomSeed: 7 })),
    ) as FlightResult;
    const config = newFlightConfig({
      core: { spec: { ...C6, ejectionDelay: 5 } },
      side: { spec: { ...C6, ejectionDelay: PLUGGED_DELAY } },
    });
    const found = pluggedFindings(PODS as unknown as RocketTree, config, result);
    expect(found.map((f) => `${f.kind}:${f.part.id}`)).toEqual(['device:pod-chute']);
  });
});
