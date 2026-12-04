import { beforeAll, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../../src/engine/backends/openrocket/openRocketEngine';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { C6 } from '../../../src/engine/api';
import { removeNode } from '../../../src/services/design/treeEdit';
import { buildConfiguredRocket } from '../../../src/services/design/buildRocket';
import { stageIdsByTopStage } from '../../../src/services/design/stageStack';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import { configMotors } from '../../../src/services/report/reportModel';
import { cumulativeStageLaunch } from '../../../src/services/files/rasaero/stageLaunch';
import { stageStacks } from '../../../src/services/files/rocksim/stageStacks';
import { loadEngine } from '../../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

beforeAll(async () => {
  __setEngineForTests(await loadEngine());
});

// A two-stage design with an ignored strap-on on the booster: the kernel never holds the strap-on, so every
// stage-by-stage weighing must match the same design with the strap-on deleted.

const mount = (id: string): ComponentNode => ({
  type: 'innertube',
  id,
  name: id,
  motorMount: true,
  length: 0.08,
  outerRadius: 0.009,
  outerRadiusAuto: false,
  thickness: 0.0005,
  position: { method: 'bottom', offset: 0 },
});

const tube = (id: string, length: number, outerRadius: number, children: ComponentNode[] = []): ComponentNode => ({
  type: 'bodytube',
  id,
  name: id,
  length,
  outerRadius,
  thickness: 0.001,
  children,
});

const STRAP = 'strap';

const withStrap: RocketTree = {
  name: 'Strapped',
  components: [
    {
      type: 'stage',
      id: 'sustainer',
      name: 'Sustainer',
      children: [
        { type: 'nosecone', id: 'nose', name: 'nose', length: 0.12, aftRadius: 0.02, thickness: 0.002 },
        tube('upper', 0.3, 0.02, [mount('sm')]),
      ],
    },
    {
      type: 'stage',
      id: 'booster',
      name: 'Booster',
      overrideMass: 0.15,
      overrideSubcomponentsMass: true,
      children: [
        tube('lower', 0.25, 0.02, [
          mount('bm'),
          {
            type: 'parallelstage',
            id: STRAP,
            name: 'Strap-on',
            instanceCount: 2,
            ignored: true,
            children: [tube('side', 0.2, 0.012, [mount('pm')])],
          },
        ]),
      ],
    },
  ],
};
const removed = removeNode(withStrap, STRAP);
const config = newFlightConfig({ sm: { spec: C6 }, bm: { spec: C6 }, pm: { spec: C6 } });

describe('a two-stage design with an ignored strap-on', () => {
  it('weighs stage by stage over the stages of the design without it', () => {
    expect(stageIdsByTopStage(withStrap)).toEqual(stageIdsByTopStage(removed));
  });

  it("gives the report's motors the loaded masses of the design without it", () => {
    const ignored = configMotors(withStrap, config, buildConfiguredRocket);
    const gone = configMotors(removed, config, buildConfiguredRocket);
    expect(ignored.map((m) => m.designation)).toEqual(gone.map((m) => m.designation));
    expect(gone.every((m) => Number.isFinite(m.loadedMass))).toBe(true);
    ignored.forEach((m, i) => expect(m.loadedMass).toBeCloseTo(gone[i]!.loadedMass, 9));
  });

  it("gives RASAero's launch cells the figures of the design without it", () => {
    const ignored = cumulativeStageLaunch(withStrap, buildConfiguredRocket(withStrap, config));
    const gone = cumulativeStageLaunch(removed, buildConfiguredRocket(removed, config));
    expect(ignored).toHaveLength(gone.length);
    ignored.forEach((s, i) => {
      expect(s.massKg).toBeCloseTo(gone[i]!.massKg, 9);
      expect(s.cgM).toBeCloseTo(gone[i]!.cgM, 9);
    });
  });

  it("weighs the .rkt's stage overrides as the design without it, grounded or not", () => {
    const gone = stageStacks(buildConfiguredRocket(removed, config), removed, () => false)!;
    expect(gone).toBeDefined();
    const ignored = stageStacks(buildConfiguredRocket(withStrap, config), withStrap, () => false)!;
    expect(ignored).toHaveLength(gone.length);
    ignored.forEach((s, i) => {
      expect(s.mass).toBeCloseTo(gone[i]!.mass, 9);
      expect(s.stackCg).toBeCloseTo(gone[i]!.stackCg, 9);
    });
    const grounded = { ...config, grounded: [STRAP] };
    expect(() =>
      stageStacks(buildConfiguredRocket(withStrap, grounded), withStrap, (id) => id === STRAP),
    ).not.toThrow();
  });
});
