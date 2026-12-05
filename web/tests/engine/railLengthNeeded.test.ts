import { describe, it, expect, beforeAll, vi } from 'vitest';
import { __setEngineForTests, OpenRocketDesign } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { ComponentNode, MotorSpec, RocketTree, SimulationOptions } from '../../src/engine/types';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

type Engine = typeof import('../../src/engine/vendor/openrocket-engine.mjs');
let engine: Engine;

beforeAll(async () => {
  engine = await import('../../src/engine/vendor/openrocket-engine.mjs');
  __setEngineForTests(engine);
});

const design = (guide: ComponentNode | null = null): RocketTree =>
  ({
    components: [
      {
        id: 'stage1',
        type: 'stage',
        children: [
          { id: 'nose', type: 'nosecone', length: 0.1, aftRadius: 0.013, thickness: 0.001, shape: 'ogive' },
          {
            id: 'tube',
            type: 'bodytube',
            length: 0.6,
            outerRadius: 0.013,
            thickness: 0.0005,
            motorMount: true,
            children: [
              {
                id: 'fins',
                type: 'trapezoidfinset',
                finCount: 3,
                rootChord: 0.06,
                tipChord: 0.03,
                sweep: 0.03,
                height: 0.05,
                thickness: 0.003,
              },
              ...(guide ? [guide] : []),
            ],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const LUG = {
  id: 'lug',
  type: 'launchlug',
  length: 0.04,
  outerRadius: 0.005,
  thickness: 0.001,
  position: { method: 'top', offset: 0 },
  overrideMass: 0,
  overrideCD: 0,
} as unknown as ComponentNode;

const C6 = {
  designation: 'C6',
  diameter: 0.018,
  length: 0.07,
  cgX: 0.035,
  ejectionDelay: 5,
  times: [0, 0.5, 1.0, 1.5, 1.86],
  thrusts: [0, 12, 5, 4.5, 0],
  masses: [0.0242, 0.021, 0.017, 0.013, 0.0108],
} as unknown as MotorSpec;

const RUN: SimulationOptions = { launchRodLength: 1, randomSeed: 1, timeStep: 0.001, maxTime: 0.6 };

function fly(tree: RocketTree, opts: Partial<SimulationOptions>) {
  const d = OpenRocketDesign.buildTree(tree);
  d.setMotorById('tube', C6);
  return d.simulate({ ...RUN, ...opts }).summary;
}

describe('rail length needed', () => {
  it('is not reported, and nothing extra flies, unless a minimum speed is asked for', () => {
    expect(fly(design(), {}).railLengthNeeded).toBeUndefined();
  });

  it("leaves the flight's own figures alone", () => {
    const plain = fly(design(), {});
    const asked = fly(design(), { railExitMinSpeed: 10 });
    expect(asked.launchRodVelocity).toBe(plain.launchRodVelocity);
    expect(asked.maxAltitude).toBe(plain.maxAltitude);
  });

  it('is shorter than the rod when the rocket reaches the speed on it', () => {
    const s = fly(design(), { railExitMinSpeed: 5 });
    expect(s.launchRodVelocity).toBeGreaterThan(5);
    expect(s.railLengthNeeded).toBeGreaterThan(0);
    expect(s.railLengthNeeded!).toBeLessThan(1);
  });

  it('is the rod that leaves at the speed, when that is past the real one', () => {
    const plain = fly(design(), {});
    const min = plain.launchRodVelocity + 3;
    const needed = fly(design(), { railExitMinSpeed: min }).railLengthNeeded!;
    expect(needed).toBeGreaterThan(1);
    expect(fly(design(), { launchRodLength: needed }).launchRodVelocity).toBeCloseTo(min, 1);
  });

  it('is null when no rod is long enough', () => {
    expect(fly(design(), { railExitMinSpeed: 500 }).railLengthNeeded).toBeNull();
  });

  it('is a rod length under guide-aware clearance too', () => {
    const opts = { guideAwareRodClearance: true };
    const plain = fly(design(LUG), opts);
    const min = plain.launchRodVelocity + 3;
    const needed = fly(design(LUG), { ...opts, railExitMinSpeed: min }).railLengthNeeded!;
    expect(fly(design(LUG), { ...opts, launchRodLength: needed }).launchRodVelocity).toBeCloseTo(min, 1);
  });

  it('does not depend on the rod set, even one shorter than the rocket past its lug', () => {
    // The lug's aft end is 0.14 m from the tip and the tail 0.7 m, so a 0.3 m rod guides nothing.
    const opts = { guideAwareRodClearance: true, railExitMinSpeed: 5 };
    const short = fly(design(LUG), { ...opts, launchRodLength: 0.3 }).railLengthNeeded!;
    const long = fly(design(LUG), { ...opts, launchRodLength: 1 }).railLengthNeeded!;
    expect(short).toBeCloseTo(long, 6);
    expect(fly(design(LUG), { guideAwareRodClearance: true, launchRodLength: long }).launchRodVelocity).toBeCloseTo(
      5,
      1,
    );
  });
});
