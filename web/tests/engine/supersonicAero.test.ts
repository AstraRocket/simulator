import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import {
  __setEngineForTests,
  OpenRocketDesign,
  setKernelSupersonicAero,
} from '../../src/engine/backends/openrocket/openRocketEngine';
import type { ComponentNode, MotorSpec, RocketTree } from '../../src/engine/types';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

// Off, every number is upstream's. On, the RASAero patches (RASAeroStabilityCalculator, RASAeroDragCalculator and
// FinSetCalc) move the CP and CNa past Mach 1 and change drag at every speed; a fin set's RASAero section is read
// only then. The app's OpenRocket wrapper sets it per design, from the kernel default or a flight's own option.
vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

beforeAll(async () => {
  __setEngineForTests(await import('../../src/engine/vendor/openrocket-engine.mjs'));
});

afterEach(() => setKernelSupersonicAero(false));

const fins = (extra: object = {}) => ({
  id: 'fins',
  type: 'trapezoidfinset',
  finCount: 3,
  rootChord: 0.06,
  tipChord: 0.03,
  sweep: 0.03,
  height: 0.05,
  thickness: 0.003,
  ...extra,
});

const tree = (f: object) =>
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
            length: 0.4,
            outerRadius: 0.013,
            thickness: 0.0005,
            motorMount: true,
            children: [f as ComponentNode],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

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

const built = (f: object = fins()) => {
  const d = OpenRocketDesign.buildTree(tree(f));
  d.setMotorById('tube', C6);
  return d;
};

/** CP and total drag at Mach 2 from the sweep. */
const atMach2 = (f?: object) => {
  const s = built(f).aeroSweep({ machMin: 2, machMax: 2, machStep: 0.1 });
  return { cp: s.cp[0]!, cd: s.powerOff.total[0]! };
};

/** A flight's apogee, the design's own switch set first when given. */
const apogee = (supersonicAero?: boolean) => {
  const d = built();
  if (supersonicAero !== undefined) d.setSupersonicAero(supersonicAero);
  return d.simulate({ launchRodLength: 1, randomSeed: 1, maxTime: 20 }).summary.maxAltitude;
};

describe('the supersonic aero setting', () => {
  it('moves the CP and the drag at Mach 2 once the kernel default is on', () => {
    const off = atMach2();
    setKernelSupersonicAero(true);
    const on = atMach2();
    expect(on.cp).not.toBe(off.cp);
    expect(on.cd).not.toBe(off.cd);
  });

  it('reads a fin set’s RASAero section only when on', () => {
    const plain = fins();
    const wedge = fins({ airfoilSection: 'doublewedge' });
    expect(atMach2(wedge).cd).toBe(atMach2(plain).cd);
    setKernelSupersonicAero(true);
    expect(atMach2(wedge).cd).not.toBe(atMach2(plain).cd);
  });

  it('a design given the switch flies it, whatever the kernel default', () => {
    const off = apogee(false);
    expect(apogee()).toBe(off);
    const on = apogee(true);
    expect(on).not.toBe(off);
    setKernelSupersonicAero(true);
    expect(apogee()).toBe(on);
    expect(apogee(false)).toBe(off);
  });
});
