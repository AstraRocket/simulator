import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../../src/engine/backends/openrocket/openRocketEngine';
import { __setAstraKernelForTests } from '../../../src/engine/backends/astra';
import { engine } from '../../../src/engine/backend';
import { loadKernel } from '../../../src/engine/vendor/astra/kernel';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { buildConfiguredRocket, configDryMass, keptDryMass } from '../../../src/services/design/buildRocket';
import { newFlightConfig, type FlightConfig } from '../../../src/services/flight/flightConfigs';
import { configPowerClass } from '../../../src/services/flight/powerClass';
import { loadEngine } from '../../testing/kernelGeometry';
import { astraKernelBytes } from '../../testing/astraKernel';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

// Each configuration's power class used the dry mass of whichever configuration was built. The live build
// now weighs any configuration's stages, so every one is judged at its own mass.

const tube = (id: string, length: number, radius: number, children: ComponentNode[] = []): ComponentNode =>
  ({ id, type: 'bodytube', length, outerRadius: radius, thickness: 0.001, density: 1200, children }) as ComponentNode;

const stage = (id: string, children: ComponentNode[]): ComponentNode =>
  ({ id, type: 'stage', name: id, children }) as ComponentNode;

const fins = (id: string): ComponentNode =>
  ({
    id,
    type: 'trapezoidfinset',
    finCount: 3,
    rootChord: 0.08,
    tipChord: 0.04,
    sweep: 0.03,
    height: 0.06,
    thickness: 0.003,
    density: 700,
  }) as ComponentNode;

/** A sustainer, a middle stage, and a booster stage carrying a pair of strap-on pods. */
const TREE: RocketTree = {
  name: 'Stack',
  components: [
    stage('sustainer', [
      { id: 'nose', type: 'nosecone', length: 0.15, aftRadius: 0.02, thickness: 0.002, density: 1200 } as ComponentNode,
      tube('sTube', 0.4, 0.02, [fins('sFins')]),
    ]),
    stage('middle', [tube('mTube', 0.3, 0.02, [fins('mFins')])]),
    stage('booster', [
      tube('bTube', 0.35, 0.02, [
        fins('bFins'),
        {
          id: 'pods',
          type: 'parallelstage',
          name: 'pods',
          instanceCount: 2,
          radiusMethod: 'relative',
          radiusOffset: 0.001,
          position: { method: 'top', offset: 0.05 },
          children: [
            { id: 'pNose', type: 'nosecone', length: 0.06, aftRadius: 0.012, thickness: 0.002, density: 1200 },
            tube('pTube', 0.25, 0.012),
          ],
        } as unknown as ComponentNode,
      ]),
    ]),
  ],
} as RocketTree;

const grounding = (...grounded: string[]): FlightConfig => ({ ...newFlightConfig(), grounded });

const CONFIGS: [string, FlightConfig][] = [
  ['every stage', grounding()],
  ['the pods grounded', grounding('pods')],
  ['the booster grounded, its pods with it', grounding('booster')],
  ['the booster and middle grounded', grounding('booster', 'middle')],
];

async function useAstra(): Promise<void> {
  __setAstraKernelForTests(await loadKernel(astraKernelBytes()));
  await engine().load(() => {}, 'astra');
}

async function useOpenRocket(): Promise<void> {
  __setEngineForTests(await loadEngine());
  await engine().load(() => {}, 'or-js');
}

afterAll(async () => {
  await useOpenRocket();
});

describe.each([
  ['OpenRocket', useOpenRocket],
  ['astra', useAstra],
] as const)('a configuration weighed from another configuration’s build, on %s', (_name, use) => {
  // What a build of each configuration reads as its own massEmpty; each build voids the one before.
  const own = new Map<FlightConfig, number>();
  beforeAll(async () => {
    await use();
    for (const [, config] of CONFIGS) own.set(config, buildConfiguredRocket(TREE, config).staticInfo().massEmpty);
  });

  it('tells the configurations apart, so the check below means something', () => {
    expect(new Set([...own.values()].map((m) => m.toFixed(9))).size).toBe(CONFIGS.length);
  });

  it.each(CONFIGS.map(([, built]) => [built.grounded!.join(', ') || 'nothing grounded', built] as const))(
    'from the build with %s, weighs every configuration as its own build does',
    (_built, built) => {
      const rocket = buildConfiguredRocket(TREE, built);
      for (const [name, config] of CONFIGS) {
        expect(configDryMass(rocket, TREE, config), name).toBeCloseTo(own.get(config)!, 12);
      }
    },
  );

  it('weighs the pieces that come down together, pods and all, for recovery sizing', () => {
    const [every, noPods, noBooster, upper] = CONFIGS.map(([, c]) => own.get(c)!);
    const rocket = buildConfiguredRocket(TREE, CONFIGS[2]![1]);
    const kept = (...ids: string[]) => keptDryMass(rocket, TREE, CONFIGS[0]![1], new Set(ids));
    expect(kept('sustainer', 'middle', 'booster', 'pods')).toBeCloseTo(every!, 12);
    expect(kept('sustainer', 'middle', 'booster')).toBeCloseTo(noPods!, 12);
    expect(kept('sustainer')).toBeCloseTo(upper!, 12);
    // The booster that drops with its pods: the whole stack less what stays above it.
    expect(kept('booster', 'pods')).toBeCloseTo(every! - noBooster!, 12);
    expect(kept('booster')).toBeCloseTo(noPods! - noBooster!, 12);
  });

  it('leaves the built configuration as it was', () => {
    const rocket = buildConfiguredRocket(TREE, CONFIGS[0]![1]);
    const before = rocket.staticInfo();
    for (const [, config] of CONFIGS) configDryMass(rocket, TREE, config);
    expect(rocket.staticInfo()).toEqual(before);
  });
});

describe('the power class across configurations', () => {
  beforeAll(useOpenRocket);

  it('judges a configuration that grounds the heavy booster at its own mass, not the built one', () => {
    const full = CONFIGS[0]![1];
    const upper = CONFIGS[3]![1];
    const fullMass = buildConfiguredRocket(TREE, full).staticInfo().massEmpty;
    const upperMass = buildConfiguredRocket(TREE, upper).staticInfo().massEmpty;
    const rocket = buildConfiguredRocket(TREE, full);
    expect(configDryMass(rocket, TREE, upper)).toBeCloseTo(upperMass, 12);
    expect(configDryMass(rocket, TREE, upper)).toBeLessThan(fullMass);
    expect(configPowerClass(TREE, upper, configDryMass(rocket, TREE, upper))).toBe(
      configPowerClass(TREE, upper, upperMass),
    );
  });

  it('answers null, not a stale figure, for a stage the build does not hold', () => {
    const rocket = buildConfiguredRocket(TREE, CONFIGS[0]![1]);
    const grown: RocketTree = { ...TREE, components: [...TREE.components, stage('extra', [tube('xTube', 0.2, 0.02)])] };
    expect(configDryMass(rocket, grown, grounding('extra'))).toBeNull();
  });
});
