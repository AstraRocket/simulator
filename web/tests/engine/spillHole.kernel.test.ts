// mmrocket-sim's spill hole (a parachute's spillHoleDiameter, carried in their .ork files): astra flies it only on the
// MMRocket model, scaling the chute's Cd by 1 - (h/D)^2 with the hole capped at 0.95 D. Desktop has no spill hole, so
// on OpenRocket's model the flight is bit-identical to one without it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../src/engine/astra/kernel';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import type { AeroModelId, ComponentNode, RocketTree } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const DUAL = JSON.parse(readFileSync(join(scenarioDir, 'dual-parachute-deployment.json'), 'utf8')) as Scenario;

beforeAll(async () => {
  __setAstraKernelForTests(await loadKernel(astraKernelBytes()));
});

/** Every parachute with a hole this share of its diameter, or, with `prescaled`, its Cd scaled as mmrocket-sim's app does. */
function vented(nodes: ComponentNode[], share: number, prescaled: boolean): ComponentNode[] {
  return nodes.map((n) => {
    const children = n.children ? vented(n.children, share, prescaled) : undefined;
    const d = n['diameter'];
    const cd = typeof n['cd'] === 'number' ? n['cd'] : 0.8;
    const chute =
      n.type !== 'parachute' || typeof d !== 'number'
        ? {}
        : prescaled
          ? { cd: cd * (1 - share * share) }
          : { spillHoleDiameter: d * share };
    return { ...n, ...chute, ...(children ? { children } : {}) };
  });
}

function landing(model: AeroModelId, share?: number, prescaled = false): number {
  const tree: RocketTree =
    share === undefined ? DUAL.tree : { ...DUAL.tree, components: vented(DUAL.tree.components, share, prescaled) };
  astraBackend.setAeroModelDefault(model);
  const d = astraBackend.build(tree);
  for (const { mountId, motor, ignition } of DUAL.setup.motors) {
    d.setMotorById(mountId, motor);
    if (ignition) d.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  const speed = d.simulate({ ...DUAL.flight, aeroModel: model }).summary.groundHitVelocity;
  expect(speed).toBeGreaterThan(0);
  return speed ?? Number.NaN;
}

describe('a parachute spill hole on astra', () => {
  it("is ignored on OpenRocket's model: the landing is bit-identical", () => {
    expect(landing('openrocket', 0.2)).toBe(landing('openrocket'));
  });

  it("flies on the MMRocket model as the chute with its Cd scaled by the canopy left, as mmrocket-sim's app flies it", () => {
    const holed = landing('mmrocket', 0.2);
    expect(holed).toBeGreaterThan(landing('mmrocket'));
    expect(holed).toBeCloseTo(landing('mmrocket', 0.2, true), 9);
  });

  it('is capped at 0.95 of the canopy', () => {
    expect(landing('mmrocket', 2)).toBe(landing('mmrocket', 0.95));
  });
});
