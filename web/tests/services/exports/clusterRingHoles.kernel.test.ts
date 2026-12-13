import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';
import * as THREE from 'three';
import { buildAftScene } from '../../../src/components/canvas/schematic/aftScene';
import { buildPieces } from '../../../src/components/canvas/rocket3d/rocketPieces';
import { solidFor } from '../../../src/services/exports/rocketPrintExport';
import { syncDerived } from '../../../src/services/design/treeEdit';
import { findNode } from '../../../src/tree/findParts';
import type { RocketTree } from '../../../src/engine/types';
import { kernelGeometry, loadEngine } from '../../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

// A cluster turned and moved off the axis, so no two holes mirror each other in y or z: a sign slip in either axis
// of the frame mapping (`ringSolid`, `holedRingGeometry`, the aft view) lands a hole where the kernel has none.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped
let engine: any;
beforeAll(async () => {
  engine = await loadEngine();
});

const design = (cluster: string, clusterRotation: number, radialPosition: number): RocketTree =>
  syncDerived({
    name: 'R',
    components: [
      {
        id: 's',
        type: 'stage',
        children: [
          { id: 'n', type: 'nosecone', length: 0.2, aftRadius: 0.04, thickness: 0.002 },
          {
            id: 'b',
            type: 'bodytube',
            length: 0.5,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [
              {
                id: 'mm',
                type: 'innertube',
                length: 0.1,
                outerRadius: 0.009,
                thickness: 0.0005,
                cluster,
                clusterRotation,
                radialPosition,
                radialDirection: 0.7,
                motorMount: true,
                position: { method: 'bottom', offset: 0 },
              },
              {
                id: 'cr',
                type: 'centeringring',
                length: 0.005,
                outerRadiusAuto: true,
                innerRadiusAuto: true,
                position: { method: 'bottom', offset: -0.01 },
              },
            ],
          },
        ],
      },
    ],
  } as unknown as RocketTree);

const CASES: [string, string, number, number][] = [
  ['a 3-ring cluster turned 0.4 rad', '3-ring', 0.4, 0],
  ['a 4-ring cluster turned 0.25 rad and moved 3 mm off the axis', '4-ring', 0.25, 0.003],
  ['a double cluster turned 1 rad', 'double', 1, 0],
];

/** Whether the mesh has a hole of radius `r` around (y, z): a rim of vertices on it and none inside. */
function holeAt(geo: THREE.BufferGeometry, y: number, z: number, r: number): { rim: number; inside: number } {
  const pos = geo.getAttribute('position');
  let rim = 0;
  let inside = 0;
  for (let i = 0; i < pos.count; i++) {
    const gap = Math.hypot(pos.getY(i) - y, pos.getZ(i) - z);
    if (Math.abs(gap - r) < 1e-6) rim++;
    else if (gap < r - 1e-6) inside++;
  }
  return { rim, inside };
}

describe('cluster holes in a centering ring sit where the kernel puts the tubes', () => {
  it.each(CASES)('%s', (_name, cluster, rotation, radial) => {
    const tree = design(cluster, rotation, radial);
    const tube = kernelGeometry(engine, tree).get('mm')!;
    const places = tube.clusterPoints!;
    expect(places.length).toBeGreaterThan(1);
    // Asymmetric in both axes, or the check below could not tell a sign slip.
    for (const [y, z] of places) {
      expect(places.some(([y2, z2]) => Math.abs(y2 + y) < 1e-9 && Math.abs(z2 - z) < 1e-9)).toBe(false);
      expect(places.some(([y2, z2]) => Math.abs(y2 - y) < 1e-9 && Math.abs(z2 + z) < 1e-9)).toBe(false);
    }
    const r = tube.outerRadius!;
    const ring = findNode(tree, 'cr')!;
    const printed = solidFor(tree, ring)!;
    const viewed = buildPieces(tree).pieces.find((p) => p.id === 'cr')!.geometry;
    const aft = buildAftScene(tree.components, undefined, ((k: string) => k) as unknown as TFunction).inner.filter(
      (s) => s.kind === 'circle' && s.key.startsWith('cr:'),
    ) as { y: number; z: number; r: number }[];
    expect(aft).toHaveLength(1 + places.length);
    for (const [y, z] of places) {
      const at = `kernel (${y}, ${z})`;
      for (const [what, geo] of [
        ['print export', printed],
        ['3D view', viewed],
      ] as const) {
        const hole = holeAt(geo, y, z, r);
        expect(hole.rim, `${what} rim at ${at}`).toBeGreaterThan(10);
        expect(hole.inside, `${what} inside ${at}`).toBe(0);
      }
      // The aft view's frame is the kernel's turned +π/2: (y, z) is drawn at (-z, y).
      const hit = aft.slice(1).find((h) => Math.abs(h.y + z) < 1e-9 && Math.abs(h.z - y) < 1e-9);
      expect(hit, `aft view hole at ${at}`).toBeDefined();
      expect(hit!.r).toBeCloseTo(r, 9);
    }
  });
});
