import { describe, expect, it, vi } from 'vitest';
import { C6 } from '../../../src/engine/api';
import { PLUGGED_DELAY, type FlightResult, type RocketTree } from '../../../src/engine/types';
import { newFlightConfig, type FlightConfig } from '../../../src/services/flight/flightConfigs';
import { stagingFindings, stagingFlightFindings } from '../../../src/services/flight/stagingTriggers';
import { loadEngine } from '../../testing/kernelGeometry';
import { TWO_STAGE } from '../../testing/twoStageFlight';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS });

// The desktop engine is the reference: each prediction must be what the flight then shows.

interface Setup {
  separationEvent: string;
  /** Null: no motor in the booster. */
  boosterDelay: number | null;
  sustainerIgnition: string;
}

const treeFor = (s: Setup): RocketTree => {
  const tree = JSON.parse(JSON.stringify(TWO_STAGE)) as RocketTree;
  tree.components[1]!['separationEvent'] = s.separationEvent;
  return tree;
};

const configFor = (s: Setup): FlightConfig =>
  newFlightConfig({
    'sustainer-mount': { spec: { ...C6, ejectionDelay: 5 }, ignitionEvent: s.sustainerIgnition as never },
    ...(s.boosterDelay === null ? {} : { 'booster-mount': { spec: { ...C6, ejectionDelay: s.boosterDelay } } }),
  });

async function fly(s: Setup): Promise<FlightResult> {
  const engine = await loadEngine();
  engine.reset();
  const h = engine.buildRocket(JSON.stringify(treeFor(s)));
  const times = [0, 0.1, 0.3, 0.5, 1.0, 1.5, 1.85, 2.0];
  const thrusts = [0, 12.0, 6.0, 5.1, 4.9, 4.8, 4.5, 0];
  const masses = [0.024, 0.0231, 0.0215, 0.0202, 0.0174, 0.0147, 0.0133, 0.0132];
  engine.setMotorById(h, 'sustainer-mount', 'C6', 0.018, 0.07, times, thrusts, masses, 0.035, 5);
  if (s.boosterDelay !== null) {
    const delay = s.boosterDelay >= PLUGGED_DELAY ? Number.POSITIVE_INFINITY : s.boosterDelay;
    engine.setMotorById(h, 'booster-mount', 'C6', 0.018, 0.07, times, thrusts, masses, 0.035, delay);
  }
  engine.setMotorIgnitionById(h, 'sustainer-mount', s.sustainerIgnition, 0);
  return JSON.parse(engine.simulateJson(h, JSON.stringify({ launchRodLength: 1, randomSeed: 7 }))) as FlightResult;
}

const named = (found: { kind: string; part: { id?: unknown }; waits: string }[]) =>
  found.map((f) => `${f.kind}:${String(f.part.id)}:${f.waits}`);

/** The findings before flying, and those the flight then confirms: each rule holds when the two agree. */
async function both(s: Setup): Promise<{ predicted: string[]; flown: string[] }> {
  const predicted = named(stagingFindings(treeFor(s), configFor(s)));
  const flown = named(stagingFlightFindings(treeFor(s), configFor(s), await fly(s)));
  return { predicted, flown };
}

const agree = (expected: string[]) => ({ predicted: expected, flown: expected });

describe('staging that cannot happen, against a real flight', () => {
  it('a booster set to separate on its ejection charge, with a plugged motor', async () => {
    expect(
      await both({ separationEvent: 'ejection', boosterDelay: PLUGGED_DELAY, sustainerIgnition: 'burnout' }),
    ).toEqual(agree(['separation:boo:ejectionPlugged']));
  });

  it('a booster set to separate when the stage above lights, which is set never to light', async () => {
    expect(await both({ separationEvent: 'upperignition', boosterDelay: 0, sustainerIgnition: 'never' })).toEqual(
      agree(['separation:boo:upperIgnition']),
    );
  });

  it('a booster with no motor, set to separate at its own burnout', async () => {
    expect(await both({ separationEvent: 'burnout', boosterDelay: null, sustainerIgnition: 'launch' })).toEqual(
      agree(['separation:boo:burnout']),
    );
  });

  it('a booster with no motor under a sustainer that waits on it, which never leaves the pad', async () => {
    for (const sustainerIgnition of ['burnout', 'automatic']) {
      const s = { separationEvent: 'burnout', boosterDelay: null, sustainerIgnition };
      const waits = sustainerIgnition === 'burnout' ? 'burnout' : 'ejection';
      expect(named(stagingFindings(treeFor(s), configFor(s)))).toEqual([
        `ignition:sustainer-mount:${waits}`,
        'separation:boo:burnout',
      ]);
      // Nothing lights, so no event names a part and the flight can confirm nothing: the note before flying stands.
      expect(stagingFlightFindings(treeFor(s), configFor(s), await fly(s))).toEqual([]);
    }
  });

  it('nothing for staging that works', async () => {
    expect(await both({ separationEvent: 'burnout', boosterDelay: 0, sustainerIgnition: 'burnout' })).toEqual(
      agree([]),
    );
    expect(await both({ separationEvent: 'ejection', boosterDelay: 0, sustainerIgnition: 'automatic' })).toEqual(
      agree([]),
    );
    expect(await both({ separationEvent: 'upperignition', boosterDelay: 0, sustainerIgnition: 'automatic' })).toEqual(
      agree([]),
    );
  });

  it("a booster pod's burnout does not light the stage above the core stage it rides on, as desktop", async () => {
    const tree = JSON.parse(JSON.stringify(TWO_STAGE)) as RocketTree;
    const core = tree.components[1]!;
    core['separationEvent'] = 'burnout';
    core.children![0]!.children!.push({
      type: 'parallelstage',
      id: 'pods',
      instanceCount: 2,
      radiusOffset: 0.004,
      separationEvent: 'burnout',
      position: { method: 'bottom', offset: 0 },
      children: [
        { type: 'nosecone', id: 'pn', length: 0.04, aftRadius: 0.01, thickness: 0.002 },
        {
          type: 'bodytube',
          id: 'pb',
          length: 0.1,
          outerRadius: 0.01,
          thickness: 0.0003,
          children: [
            {
              type: 'innertube',
              id: 'pod-mount',
              length: 0.07,
              outerRadius: 0.0095,
              thickness: 0.0005,
              motorMount: true,
              position: { method: 'bottom', offset: 0 },
            },
          ],
        },
      ],
    } as never);
    const config = newFlightConfig({
      'sustainer-mount': { spec: { ...C6, ejectionDelay: 5 }, ignitionEvent: 'burnout' },
      'pod-mount': { spec: { ...C6, ejectionDelay: 0 } },
    });
    const expected = ['ignition:sustainer-mount:burnout', 'separation:boo:burnout'];
    expect(named(stagingFindings(tree, config))).toEqual(expected);

    const engine = await loadEngine();
    engine.reset();
    const h = engine.buildRocket(JSON.stringify(tree));
    const times = [0, 0.1, 0.3, 0.5, 1.0, 1.5, 1.85, 2.0];
    const thrusts = [0, 12.0, 6.0, 5.1, 4.9, 4.8, 4.5, 0];
    const masses = [0.024, 0.0231, 0.0215, 0.0202, 0.0174, 0.0147, 0.0133, 0.0132];
    engine.setMotorById(h, 'sustainer-mount', 'C6', 0.018, 0.07, times, thrusts, masses, 0.035, 5);
    engine.setMotorById(h, 'pod-mount', 'C6', 0.018, 0.07, times, thrusts, masses, 0.035, 0);
    engine.setMotorIgnitionById(h, 'sustainer-mount', 'burnout', 0);
    const result = JSON.parse(
      engine.simulateJson(h, JSON.stringify({ launchRodLength: 1, randomSeed: 7 })),
    ) as FlightResult;
    const all = (result.branches ?? [result]).flatMap((b) => b.events ?? []);
    // The pods did light and burn out, so the flight shows the rule, not a rocket that never left the pad.
    expect(all.some((e) => e.type === 'BURNOUT' && e.sourceId === 'pod-mount')).toBe(true);
    expect(named(stagingFlightFindings(tree, config, result))).toEqual(expected);
  });
});
