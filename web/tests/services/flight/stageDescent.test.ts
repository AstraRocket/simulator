import { describe, it, expect } from 'vitest';
import type { ComponentNode, MotorSpec, RocketTree } from '../../../src/engine/types';
import { newFlightConfig, type FlightConfig } from '../../../src/services/flight/flightConfigs';
import { deviceStageIndex, stageDescent } from '../../../src/services/flight/stageDescent';

const motor = (loaded: number, burnout: number): MotorSpec => ({
  designation: 'X',
  diameter: 0.029,
  length: 0.1,
  times: [0, 1],
  thrusts: [20, 20],
  masses: [loaded, burnout],
  cgX: 0.05,
  ejectionDelay: 6,
});

const stage = (id: string, extra: Partial<ComponentNode> = {}, children: ComponentNode[] = []): ComponentNode => ({
  type: 'stage',
  id,
  ...extra,
  children: [
    {
      type: 'bodytube',
      id: `${id}-body`,
      children: [{ type: 'innertube', id: `${id}-mmt`, motorMount: true }, ...children],
    },
  ],
});

const chute = (id: string): ComponentNode => ({ type: 'parachute', id });

// Sustainer, booster 1, booster 2; each weighs 1, 2 and 3 kg dry, and booster 2's pod 0.5 kg.
const three = (sep: Partial<Record<string, string>> = {}): RocketTree =>
  ({
    components: [
      stage('s0', {}, [chute('c0')]),
      stage('s1', sep.s1 ? { separationEvent: sep.s1 } : {}, [chute('c1')]),
      stage('s2', sep.s2 ? { separationEvent: sep.s2 } : {}, [
        { type: 'parallelstage', id: 'pod', children: [chute('c-pod')] },
      ]),
    ],
  }) as RocketTree;
const DRY: Record<string, number> = { s0: 1, s1: 2, s2: 3, pod: 0.5 };
/** As `keptDryMass`: the dry structure of what it is handed, nothing else. */
const MASSES = (keep: ReadonlySet<string>) => [...keep].reduce((sum, id) => sum + DRY[id]!, 0);

const loaded = (over: Partial<FlightConfig> = {}): FlightConfig => ({
  ...newFlightConfig({
    's0-mmt': { spec: motor(0.1, 0.04) },
    's1-mmt': { spec: motor(0.2, 0.08) },
    's2-mmt': { spec: motor(0.3, 0.12) },
  }),
  ...over,
});

describe('deviceStageIndex', () => {
  it('finds the stage a device sits in', () => {
    expect(deviceStageIndex(three(), 'c0')).toBe(0);
    expect(deviceStageIndex(three(), 'c1')).toBe(1);
  });

  it('leaves out a device in a booster pod and a stageless tree', () => {
    expect(deviceStageIndex(three(), 'c-pod')).toBeNull();
    expect(
      deviceStageIndex({ components: [{ type: 'bodytube', id: 'b', children: [chute('c')] }] } as RocketTree, 'c'),
    ).toBeNull();
  });
});

describe('stageDescent', () => {
  it('weighs a stage that separates alone, with its own motor burned out', () => {
    expect(stageDescent(three(), loaded(), 0, MASSES)).toEqual({ mass: 1.04, alone: { index: 0, name: '' } });
    expect(stageDescent(three(), loaded(), 1, MASSES)?.mass).toBeCloseTo(2.08);
    expect(stageDescent(three(), loaded(), 2, MASSES)?.mass).toBeCloseTo(3.12);
  });

  it('keeps a stage that never separates with the one above it', () => {
    const d = stageDescent(three({ s2: 'never' }), loaded(), 1, MASSES);
    expect(d?.mass).toBeCloseTo(2.08 + 3.12);
    expect(d?.alone).toBeNull();
  });

  it('leaves the whole rocket to the caller when nothing separates', () => {
    expect(stageDescent(three({ s1: 'never', s2: 'never' }), loaded(), 0, MASSES)).toBeNull();
  });

  it('follows a separation set in the flight configuration over the design', () => {
    const d = stageDescent(three(), loaded({ separations: { s2: { separationEvent: 'never' } } }), 2, MASSES);
    expect(d?.mass).toBeCloseTo(2.08 + 3.12);
  });

  it('leaves out a grounded stage, and is the whole rocket when only one flies', () => {
    expect(stageDescent(three({ s1: 'never' }), loaded({ grounded: ['s2'] }), 0, MASSES)).toBeNull();
    expect(stageDescent(three(), loaded({ grounded: ['s2'] }), 0, MASSES)?.mass).toBeCloseTo(1.04);
    expect(stageDescent(three(), loaded({ grounded: ['s1', 's2'] }), 0, MASSES)).toBeNull();
    expect(stageDescent(three(), loaded({ grounded: ['s1'] }), 1, MASSES)).toBeNull();
  });

  it('weighs a booster pod that never separates with its stage, and leaves out one that does', () => {
    const joined = { separations: { pod: { separationEvent: 'never' } } };
    expect(stageDescent(three(), loaded(), 2, MASSES)?.mass).toBeCloseTo(3.12);
    expect(stageDescent(three(), loaded(joined), 2, MASSES)?.mass).toBeCloseTo(3.62);
    // Booster 2 stays on booster 1, so its pod comes down with booster 1 too.
    expect(stageDescent(three({ s2: 'never' }), loaded(joined), 1, MASSES)?.mass).toBeCloseTo(2.08 + 3.62);
    // Booster 1 drops off without it.
    expect(stageDescent(three(), loaded(joined), 1, MASSES)?.mass).toBeCloseTo(2.08);
    expect(stageDescent(three(), loaded({ ...joined, grounded: ['pod'] }), 2, MASSES)?.mass).toBeCloseTo(3.12);
  });

  it('gives up when the engine cannot weigh the stage', () => {
    expect(stageDescent(three(), loaded(), 2, () => null)).toBeNull();
  });
});
