import { describe, expect, it, vi } from 'vitest';
import type { ComponentNode, RocketTree } from '../../src/engine/types';
import { syncDerived } from '../../src/services/design/treeEdit';
import { axialFrames } from '../../src/tree/axialRebase';
import { findNode } from '../../src/tree/findParts';
import { finMountOf, finOutlinePoints, finRootPoints, finTabPoints } from '../../src/tree/finPlanform';
import { parentRadiusOf } from '../testing/parentRadius';
import { stationRadius } from '../../src/tree/shapeProfile';
import { kernelGeometry, loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

// `Transition.getRadius` answers the fore radius before x = 0 and the aft one from x = 0 on (`x >= length`), so a fin
// set on a zero-length transition stands on the aft radius along its whole root, and the kernel says so.

type Pt = [number, number];
const TOL = 1e-9;

const FINS: ComponentNode = {
  type: 'freeformfinset',
  id: 'fins',
  finCount: 3,
  thickness: 0.003,
  points: [
    [0, 0],
    [0.02, 0.03],
    [0.04, 0],
  ],
  tabHeight: 0.004,
  tabLength: 0.02,
  tabOffsetMethod: 'middle',
  tabOffset: 0,
  position: { method: 'top', offset: 0 },
} as unknown as ComponentNode;

const design = (fore: number, aft: number, position: Record<string, unknown>): RocketTree =>
  syncDerived({
    components: [
      {
        type: 'stage',
        id: 'stage',
        children: [
          { type: 'nosecone', id: 'nose', shape: 'ogive', length: 0.12, aftRadius: fore, thickness: 0.002 },
          { type: 'bodytube', id: 'fore-tube', length: 0.2, outerRadius: fore, thickness: 0.001 },
          {
            type: 'transition',
            id: 'step',
            shape: 'conical',
            length: 0,
            foreRadius: fore,
            aftRadius: aft,
            thickness: 0.002,
            children: [{ ...FINS, position }],
          },
          { type: 'bodytube', id: 'aft-tube', length: 0.3, outerRadius: aft, thickness: 0.001 },
        ],
      },
    ],
  } as unknown as RocketTree);

const CASES: [string, number, number, Record<string, unknown>][] = [
  ['widening, fins at its front', 0.02, 0.03, { method: 'top', offset: 0 }],
  ['narrowing, fins at its front', 0.03, 0.02, { method: 'top', offset: 0 }],
  ['widening, fins ahead of it', 0.02, 0.03, { method: 'top', offset: -0.01 }],
  ['narrowing, fins behind it', 0.03, 0.02, { method: 'bottom', offset: 0.015 }],
];

function samePoints(app: Pt[] | null, kernel: [number | null, number | null][] | undefined, what: string) {
  expect(app, what).not.toBeNull();
  expect(kernel, what).toBeDefined();
  expect(app!.length, what).toBe(kernel!.length);
  app!.forEach(([x, y], i) => {
    expect(Math.abs(x - kernel![i]![0]!), `${what} x[${i}]`).toBeLessThanOrEqual(TOL);
    expect(Math.abs(y - kernel![i]![1]!), `${what} y[${i}]`).toBeLessThanOrEqual(TOL);
  });
}

describe('a zero-length transition', () => {
  it.each(CASES)('%s: its profile and the fins on it match the kernel', async (_name, fore, aft, position) => {
    const engine = await loadEngine();
    const tree = design(fore, aft, position);
    const kernel = kernelGeometry(engine, tree);
    const step = findNode(tree, 'step')!;
    const k = kernel.get('step')!;
    expect(k.length).toBe(0);
    for (const r of k.profile ?? []) expect(stationRadius(step, 0)).toBeCloseTo(r!, 12);
    expect(stationRadius(step, -1e-6)).toBeCloseTo(k.foreRadius!, 12);

    const fins = findNode(tree, 'fins')!;
    const kf = kernel.get('fins')!;
    const mount = finMountOf(tree, 'fins');
    samePoints(finRootPoints(fins, mount), kf.rootPoints, 'root points');
    samePoints(finOutlinePoints(fins, mount), kf.finPoints, 'outline points');
    samePoints(finTabPoints(fins, mount), kf.tabPoints, 'tab points');
    expect(parentRadiusOf(tree, 'fins')).toBeCloseTo(kf.maxTabHeight!, 12);
    expect(axialFrames(tree).get('fins')!.start).toBeCloseTo(kf.positionX!, 12);
  });
});
