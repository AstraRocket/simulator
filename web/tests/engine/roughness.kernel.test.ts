// A typed surface roughness is flown by astra alone, on either aerodynamic model. OpenRocket's engine reads the finish
// beside it and nothing else.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../src/engine/astra/kernel';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { __setEngineForTests, OpenRocketDesign } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { EngineDesign } from '../../src/engine/contract';
import type { RocketTree } from '../../src/engine/types';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

beforeAll(async () => {
  __setAstraKernelForTests(await loadKernel(astraKernelBytes()));
  __setEngineForTests(await import('../../src/engine/vendor/openrocket-engine.mjs'));
});

const tree = (surface: Record<string, unknown>): RocketTree => ({
  components: [
    {
      type: 'stage',
      id: 's',
      children: [
        { type: 'nosecone', id: 'n', shape: 'ogive', length: 0.2, aftRadius: 0.03, thickness: 0.002, ...surface },
        { type: 'bodytube', id: 'b', length: 0.8, outerRadius: 0.03, thickness: 0.002, ...surface },
      ],
    },
  ],
});

const drag = (d: EngineDesign) =>
  d.aeroSweep({ machMin: 0.2, machMax: 0.8, machStep: 0.3, aoaDeg: 0, thetaDeg: 0, rollRate: 0 }).powerOff.total;

const SMOOTH = { finish: 'smooth' };
const TYPED = { finish: 'smooth', roughness: 35e-6 };

describe('a typed roughness', () => {
  it.each(['openrocket', 'mmrocket'] as const)('is flown by astra on the %s model', (model) => {
    astraBackend.setAeroModelDefault(model);
    const smooth = drag(astraBackend.build(tree(SMOOTH)));
    const typed = drag(astraBackend.build(tree(TYPED)));
    expect(typed).toHaveLength(smooth.length);
    typed.forEach((cd, i) => expect(cd!).toBeGreaterThan(smooth[i]!));
    astraBackend.setAeroModelDefault('openrocket');
  });

  it("is left alone by OpenRocket's engine, which flies the finish", () => {
    expect(drag(OpenRocketDesign.buildTree(tree(TYPED)))).toEqual(drag(OpenRocketDesign.buildTree(tree(SMOOTH))));
  });
});
