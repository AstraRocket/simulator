import { beforeAll, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../../src/engine/backends/openrocket/openRocketEngine';
import { engine } from '../../../src/engine/backend';
import type { ComponentNode, MotorSpec, RocketTree } from '../../../src/engine/types';
import { buildConfiguredRocket } from '../../../src/services/design/buildRocket';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import { seatedMotors } from '../../../src/services/flight/powerClass';
import { loadEngine } from '../../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

// The kernel counts a mount's motors as `MotorClusterState` does, one per `getMount().getComponentLocations()`: its
// mass analysis lists each motor once, with the mass of one copy and of all of them.

const MOTOR: MotorSpec = {
  designation: 'X',
  diameter: 0.018,
  length: 0.07,
  times: [0, 0.5, 1],
  thrusts: [10, 10, 0],
  masses: [0.03, 0.025, 0.02],
  cgX: 0.035,
  ejectionDelay: 6,
};

const mount = (id: string, cluster: string, children: ComponentNode[] = []): ComponentNode =>
  ({
    type: 'innertube',
    id,
    motorMount: true,
    cluster,
    clusterScale: 1,
    length: 0.08,
    outerRadius: 0.0095,
    thickness: 0.0005,
    position: { method: 'bottom', offset: 0 },
    children,
  }) as unknown as ComponentNode;

const holder = (id: string, cluster: string, children: ComponentNode[]): ComponentNode =>
  ({
    type: 'innertube',
    id,
    cluster,
    clusterScale: 1,
    length: 0.1,
    outerRadius: 0.02,
    thickness: 0.0005,
    position: { method: 'bottom', offset: 0 },
    children,
  }) as unknown as ComponentNode;

const pods = (type: 'podset' | 'parallelstage', id: string, count: number, children: ComponentNode[]): ComponentNode =>
  ({
    type,
    id,
    instanceCount: count,
    radiusMethod: 'relative',
    radiusOffset: 0.03,
    position: { method: 'bottom', offset: 0 },
    children: [
      { type: 'nosecone', id: `${id}-nose`, length: 0.05, aftRadius: 0.025, thickness: 0.002 },
      { type: 'bodytube', id: `${id}-tube`, length: 0.2, outerRadius: 0.025, thickness: 0.001, children },
    ],
  }) as unknown as ComponentNode;

const design = (...children: ComponentNode[]): RocketTree =>
  ({
    components: [
      {
        type: 'stage',
        id: 'sustainer',
        children: [
          { type: 'nosecone', id: 'nose', length: 0.15, aftRadius: 0.05, thickness: 0.002 },
          { type: 'bodytube', id: 'body', length: 0.5, outerRadius: 0.05, thickness: 0.001, children },
        ],
      },
    ],
  }) as unknown as RocketTree;

const CASES: [string, RocketTree, string][] = [
  ['a 3-ring cluster', design(mount('m', '3-ring')), 'm'],
  ['a double cluster in a 3-ring clustered tube', design(holder('h', '3-ring', [mount('m', 'double')])), 'm'],
  ['a 4-ring cluster in a pod set of three', design(pods('podset', 'p', 3, [mount('m', '4-ring')])), 'm'],
  [
    'a double cluster in a 3-ring tube in a side booster pair',
    design(pods('parallelstage', 'b', 2, [holder('h', '3-ring', [mount('m', 'double')])])),
    'm',
  ],
  [
    'a pod set of two inside a pod set of three',
    design(pods('podset', 'outer', 3, [pods('podset', 'inner', 2, [mount('m', 'single')])])),
    'm',
  ],
];

describe('a mount is counted once per place the kernel puts it', () => {
  beforeAll(async () => {
    __setEngineForTests(await loadEngine());
    await engine().load(() => {}, 'or-js');
  });

  it.each(CASES)('%s', (_name, tree, mountId) => {
    const config = newFlightConfig({ [mountId]: { spec: MOTOR } });
    const app = seatedMotors(tree, config);
    expect(app).toHaveLength(1);
    const motors = buildConfiguredRocket(tree, config, 'flight')
      .componentMasses()
      .filter((row) => row.key === '');
    expect(motors).toHaveLength(1);
    const kernel = motors[0]!.mass / motors[0]!.eachMass;
    expect(kernel).toBeGreaterThan(1);
    expect(app[0]!.count).toBeCloseTo(kernel, 9);
  });
});
