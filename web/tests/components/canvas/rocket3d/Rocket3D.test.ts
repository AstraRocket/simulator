import * as THREE from 'three';
import { describe, it, expect } from 'vitest';
import { buildPieces, piecesBounds, type Piece } from '../../../../src/components/canvas/rocket3d/rocketPieces';
import {
  exportCamera,
  fitCameraToBox,
  isFittableBox,
} from '../../../../src/components/canvas/rocket3d/rocketExportCamera';
import { internalExtent } from '../../../../src/tree/partExtent';
import { resolveDisc } from '../../../../src/tree/discGeometry';
import { settleSizes } from '../../../../src/services/design/sizeRules';
import { KERNEL_DEFAULTS } from '../../../../src/tree/kernelDefaults';
import type { ComponentNode, RocketTree } from '../../../../src/engine/types';

const boxOf = (min: [number, number, number], max: [number, number, number]) =>
  new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));

const piece = (min: [number, number, number], max: [number, number, number]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([min[0], min[1], min[2], max[0], max[1], max[2]], 3));
  return { geometry: g } as unknown as Parameters<typeof piecesBounds>[0][number];
};

describe('isFittableBox', () => {
  it('accepts a real box', () => {
    expect(isFittableBox(boxOf([-1, -1, -1], [1, 1, 1]))).toBe(true);
  });

  it('rejects an empty box', () => {
    expect(isFittableBox(new THREE.Box3())).toBe(false);
  });

  it('rejects a box poisoned with NaN', () => {
    const b = boxOf([0, 0, 0], [1, 1, 1]);
    b.max.y = NaN;
    expect(isFittableBox(b)).toBe(false);
  });

  it('rejects a box poisoned with Infinity', () => {
    const b = boxOf([0, 0, 0], [1, 1, 1]);
    b.min.x = -Infinity;
    expect(isFittableBox(b)).toBe(false);
  });
});

describe('piecesBounds', () => {
  it('unions every piece', () => {
    const box = piecesBounds([piece([0, 0, 0], [1, 1, 1]), piece([-2, 0, 0], [0, 3, 0])]);
    expect(box.min.x).toBeCloseTo(-2, 6);
    expect(box.max.y).toBeCloseTo(3, 6);
  });

  it('is empty for no pieces, which isFittableBox then rejects', () => {
    const box = piecesBounds([]);
    expect(isFittableBox(box)).toBe(false);
  });
});

describe('fitCameraToBox', () => {
  const dir = new THREE.Vector3(0, 0, -1);
  it('keeps the subject centered and the view direction exact', () => {
    const box = boxOf([-1, -1, -1], [1, 1, 1]);
    const { position, target } = fitCameraToBox(box, dir, 50, 16 / 9);
    expect(target.toArray()).toEqual([0, 0, 0]);
    // `back` runs subject -> camera, so the camera sits on +Z looking back.
    expect(position.x).toBeCloseTo(0, 9);
    expect(position.y).toBeCloseTo(0, 9);
    expect(position.z).toBeGreaterThan(0);
  });

  it('actually fits: every corner lands inside the frustum', () => {
    const box = boxOf([-0.02, -0.02, -0.5], [0.02, 0.02, 0.5]);
    const fov = 50;
    const aspect = 16 / 9;
    const { position, target } = fitCameraToBox(box, new THREE.Vector3(0, 0, -1), fov, aspect);

    const cam = new THREE.PerspectiveCamera(fov, aspect, 0.001, 1000);
    cam.position.copy(position);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const ndc = new THREE.Vector3(x, y, z).applyMatrix4(vp);
          expect(Math.abs(ndc.x)).toBeLessThanOrEqual(1);
          expect(Math.abs(ndc.y)).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('pulls back further for a narrower frame', () => {
    const box = boxOf([-1, -1, -1], [1, 1, 1]);
    const wide = fitCameraToBox(box, dir, 50, 21 / 9).position.z;
    const narrow = fitCameraToBox(box, dir, 50, 1 / 2).position.z;
    expect(narrow).toBeGreaterThan(wide);
  });

  it('survives a view straight down the up axis', () => {
    // Dead overhead degenerates the cross product; the nudge matches three's own lookAt.
    const box = boxOf([-1, -1, -1], [1, 1, 1]);
    const { position } = fitCameraToBox(box, new THREE.Vector3(0, -1, 0), 50, 16 / 9);
    expect(position.toArray().every(Number.isFinite)).toBe(true);
    expect(position.length()).toBeGreaterThan(0);
  });

  it('survives a zero-length direction', () => {
    const box = boxOf([-1, -1, -1], [1, 1, 1]);
    const { position } = fitCameraToBox(box, new THREE.Vector3(0, 0, 0), 50, 16 / 9);
    expect(position.toArray().every(Number.isFinite)).toBe(true);
  });

  it('gives a degenerate (zero-size) box a usable distance', () => {
    const { position } = fitCameraToBox(boxOf([0, 0, 0], [0, 0, 0]), dir, 50, 16 / 9);
    expect(position.toArray().every(Number.isFinite)).toBe(true);
    expect(position.length()).toBeGreaterThan(0);
  });
});

describe('exportCamera', () => {
  it('brackets the subject with its near and far planes', () => {
    const box = boxOf([-0.02, -0.02, -0.05], [0.02, 0.02, 0.05]);
    const src = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
    src.position.set(0, 0, 1);
    src.lookAt(0, 0, 0);
    src.updateMatrixWorld();

    const cam = exportCamera(box, src, 16 / 9);
    cam.updateProjectionMatrix();

    const view = box.clone().applyMatrix4(cam.matrixWorldInverse);
    // Camera space looks down -Z: the nearest corner is at -view.max.z.
    expect(cam.near).toBeGreaterThan(0);
    expect(cam.near).toBeLessThanOrEqual(-view.max.z + 1e-9);
    expect(cam.far).toBeGreaterThanOrEqual(-view.min.z - 1e-9);
  });

  it('keeps the source camera untouched', () => {
    const src = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
    src.position.set(0, 0, 1);
    src.updateMatrixWorld();
    const before = src.position.clone();
    exportCamera(boxOf([-1, -1, -1], [1, 1, 1]), src, 2);
    expect(src.position.equals(before)).toBe(true);
  });
});

const tree = {
  name: 'Section',
  components: [
    {
      type: 'stage',
      name: 'S',
      children: [
        { type: 'nosecone', id: 'nose', shape: 'ogive', length: 0.1, aftRadius: 0.013, thickness: 0.002 },
        {
          type: 'bodytube',
          id: 'body',
          length: 0.3,
          outerRadius: 0.013,
          thickness: 0.001,
          children: [
            { type: 'centeringring', id: 'cr', length: 0.003 },
            { type: 'bulkhead', id: 'bh', length: 0.003 },
            { type: 'tubecoupler', id: 'coupler', length: 0.05, thickness: 0.0005 },
            { type: 'engineblock', id: 'eb', length: 0.005, thickness: 0.00095 },
            { type: 'parachute', id: 'chute', length: 0.04, radius: 0.008 },
            { type: 'innertube', id: 'mount', outerRadius: 0.0095, thickness: 0.0005, length: 0.07 },
          ],
        },
      ],
    },
  ],
} as unknown as RocketTree;

function extent(p: Piece): { x0: number; x1: number; r0: number; r1: number } {
  const r = p.rotation ?? [0, 0, 0];
  const t = p.position ?? [0, 0, 0];
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2])).setPosition(t[0], t[1], t[2]);
  const attr = p.geometry.getAttribute('position');
  const v = new THREE.Vector3();
  let x0 = Infinity,
    x1 = -Infinity,
    r0 = Infinity,
    r1 = -Infinity;
  for (let i = 0; i < attr.count; i++) {
    v.fromBufferAttribute(attr, i).applyMatrix4(m);
    x0 = Math.min(x0, v.x);
    x1 = Math.max(x1, v.x);
    const rad = Math.hypot(v.y, v.z);
    r0 = Math.min(r0, rad);
    r1 = Math.max(r1, rad);
  }
  return { x0, x1, r0, r1 };
}

const byId = (pieces: Piece[], id: string) => pieces.filter((p) => p.id === id);
/** One part's pieces together: a shoulder and its cap are pieces of their own. */
const partExtent = (pieces: Piece[], id: string) =>
  byId(pieces, id)
    .map(extent)
    .reduce((a, e) => ({
      x0: Math.min(a.x0, e.x0),
      x1: Math.max(a.x1, e.x1),
      r0: Math.min(a.r0, e.r0),
      r1: Math.max(a.r1, e.r1),
    }));

describe('buildPieces internals', () => {
  it('builds a body tube as a tube, with its own wall', () => {
    const { pieces } = buildPieces(tree);
    const [body] = byId(pieces, 'body');
    const e = extent(body!);
    expect(e.r1).toBeCloseTo(0.013, 6);
    expect(e.r0).toBeCloseTo(0.012, 6);
    expect(e.x0).toBeCloseTo(0.1, 6);
    expect(e.x1).toBeCloseTo(0.4, 6);
  });

  it('keeps the tube when the wall is thicker than the radius, losing only the bore', () => {
    // The print export returns null here on purpose; the view must not drop the tube.
    const bad = JSON.parse(JSON.stringify(tree));
    bad.components[0].children[1].thickness = 0.02;
    const [body] = byId(buildPieces(bad as RocketTree).pieces, 'body');
    expect(body).toBeDefined();
    expect(extent(body!).r0).toBeCloseTo(0, 6);
  });

  it('renders every internal the 2D schematic draws', () => {
    const { pieces } = buildPieces(tree);
    for (const id of ['cr', 'bh', 'coupler', 'eb', 'chute', 'mount']) {
      expect(byId(pieces, id).length, `no 3D piece for ${id}`).toBeGreaterThan(0);
    }
  });

  it('sizes a centering ring by the shared resolution, not its own', () => {
    const { pieces } = buildPieces(tree);
    const [ring] = byId(pieces, 'cr');
    const d = resolveDisc(tree, 'cr')!;
    const e = extent(ring!);
    expect(e.r1).toBeCloseTo(d.outerR, 6);
    expect(e.r0).toBeCloseTo(d.innerR, 6);
    expect(e.r1).toBeCloseTo(0.012, 6);
    expect(e.r0).toBeCloseTo(0.0095, 6);
    expect(e.x1 - e.x0).toBeCloseTo(d.length, 6);
  });

  it('gives a packed chute the extent the 2D view dashes in', () => {
    const { pieces } = buildPieces(tree);
    const [chute] = byId(pieces, 'chute');
    const node = { type: 'parachute', length: 0.04, radius: 0.008 } as unknown as ComponentNode;
    const want = internalExtent(node, 0.013);
    const e = extent(chute!);
    expect(e.r1).toBeCloseTo(want.radius, 6);
    expect(e.x1 - e.x0).toBeCloseTo(want.length, 6);
  });

  it('gives a keyless inner tube the kernel length and radius', () => {
    // ComponentFactory, case "innertube": 70 mm long, 9.5 mm outer radius.
    const keyless = {
      name: 'Mount',
      components: [
        {
          type: 'stage',
          name: 'S',
          children: [
            {
              type: 'bodytube',
              id: 'body',
              length: 0.3,
              outerRadius: 0.013,
              thickness: 0.001,
              children: [{ type: 'innertube', id: 'mount' }],
            },
          ],
        },
      ],
    } as unknown as RocketTree;
    const e = extent(byId(buildPieces(keyless).pieces, 'mount')[0]!);
    expect(e.x1 - e.x0).toBeCloseTo(KERNEL_DEFAULTS.innertube.length, 6);
    expect(e.r1).toBeCloseTo(KERNEL_DEFAULTS.innertube.outerRadius, 6);
  });

  it('places every internal inside the tube that holds it', () => {
    const { pieces } = buildPieces(tree);
    for (const id of ['cr', 'bh', 'coupler', 'eb', 'chute', 'mount']) {
      const e = extent(byId(pieces, id)[0]!);
      expect(e.x0, id).toBeGreaterThanOrEqual(0.1 - 1e-9);
      expect(e.r1, id).toBeLessThanOrEqual(0.013 + 1e-9);
    }
  });
});

describe('buildPieces shoulders', () => {
  const noseTree = (shoulder: Record<string, number | boolean>) =>
    ({
      name: 'Shouldered',
      components: [
        {
          type: 'stage',
          name: 'S',
          children: [
            { type: 'nosecone', id: 'nose', shape: 'ogive', length: 0.1, aftRadius: 0.013, ...shoulder },
            { type: 'bodytube', id: 'body', length: 0.3, outerRadius: 0.013, thickness: 0.001 },
          ],
        },
      ],
    }) as unknown as RocketTree;

  it('carries a nose cone shoulder aft, at the shoulder radius', () => {
    const { pieces } = buildPieces(noseTree({ shoulderLength: 0.03, shoulderRadius: 0.011 }));
    const e = partExtent(pieces, 'nose');
    expect(e.x1).toBeCloseTo(0.13, 6);
    expect(e.r1).toBeCloseTo(0.013, 6);
  });

  it('gives a shoulder its own wall, and closes its free end only when capped', () => {
    const shoulder = { shoulderLength: 0.03, shoulderRadius: 0.011, shoulderThickness: 0.002 };
    const open = byId(buildPieces(noseTree(shoulder)).pieces, 'nose')
      .slice(1)
      .map(extent);
    expect(open).toHaveLength(1);
    expect(open[0]!.r1).toBeCloseTo(0.011, 6);
    expect(open[0]!.r0).toBeCloseTo(0.009, 6);
    const capped = byId(buildPieces(noseTree({ ...shoulder, shoulderCapped: true })).pieces, 'nose')
      .slice(1)
      .map(extent);
    expect(capped).toHaveLength(2);
    // The cap is a disc of the shoulder's wall at the shoulder's aft end.
    expect(capped[1]!.r0).toBeCloseTo(0, 6);
    expect(capped[1]!.x0).toBeCloseTo(0.128, 6);
    expect(capped[1]!.x1).toBeCloseTo(0.13, 6);
  });

  it('draws no stub when the nose cone has no shoulder', () => {
    const { pieces } = buildPieces(noseTree({}));
    expect(extent(byId(pieces, 'nose')[0]!).x1).toBeCloseTo(0.1, 6);
  });

  it('draws a shoulder wider than the part it steps down from at that part once the cleanup narrows it', () => {
    const { pieces } = buildPieces(settleSizes(noseTree({ shoulderLength: 0.03, shoulderRadius: 0.05 })).tree);
    expect(partExtent(pieces, 'nose').r1).toBeCloseTo(0.013, 6);
  });

  it('carries both of a transition shoulders, fore one reaching forward', () => {
    const tree = {
      name: 'Boat tail',
      components: [
        {
          type: 'stage',
          name: 'S',
          children: [
            { type: 'bodytube', id: 'body', length: 0.2, outerRadius: 0.013, thickness: 0.001 },
            {
              type: 'transition',
              id: 'trans',
              shape: 'conical',
              length: 0.05,
              foreRadius: 0.013,
              aftRadius: 0.009,
              foreShoulderLength: 0.02,
              foreShoulderRadius: 0.012,
              aftShoulderLength: 0.015,
              aftShoulderRadius: 0.008,
            },
          ],
        },
      ],
    } as unknown as RocketTree;
    const e = partExtent(buildPieces(tree).pieces, 'trans');
    expect(e.x0).toBeCloseTo(0.18, 6);
    expect(e.x1).toBeCloseTo(0.265, 6);
  });
});

// A missing length takes the ComponentFactory default; an explicit 0 stays 0.
describe('a chain part with no length key', () => {
  it('is laid out at the kernel length for its type', () => {
    const keyless = {
      name: 'K',
      components: [
        {
          type: 'stage',
          name: 'S',
          children: [
            { type: 'nosecone', id: 'nose', shape: 'ogive', aftRadius: 0.013 },
            { type: 'bodytube', id: 'body', length: 0.2, outerRadius: 0.013, thickness: 0.001 },
          ],
        },
      ],
    } as unknown as RocketTree;
    const { pieces } = buildPieces(keyless);
    const nose = extent(byId(pieces, 'nose')[0]!);
    const body = extent(byId(pieces, 'body')[0]!);
    expect(nose.x1 - nose.x0).toBeCloseTo(KERNEL_DEFAULTS.nosecone.length, 6);
    expect(body.x0).toBeCloseTo(KERNEL_DEFAULTS.nosecone.length, 6);
  });
});

describe('buildPieces rail buttons', () => {
  const withButton = (angleOffset: number) =>
    ({
      name: 'Button',
      components: [
        {
          type: 'stage',
          name: 'S',
          children: [
            {
              type: 'bodytube',
              id: 'body',
              length: 0.3,
              outerRadius: 0.013,
              children: [
                {
                  type: 'railbutton',
                  id: 'rb',
                  outerDiameter: 0.01,
                  angleOffset,
                  position: { method: 'top', offset: 0.1 },
                },
              ],
            },
          ],
        },
      ],
    }) as unknown as RocketTree;

  it('draws one, so selecting it highlights something', () => {
    const [button] = byId(buildPieces(withButton(Math.PI)).pieces, 'rb');
    expect(button).toBeDefined();
    const e = extent(button!);
    // Centered on its station as a 0-long part, 9.7 mm tall by default (RailButton.java:62).
    expect(e.x0).toBeCloseTo(0.095, 6);
    expect(e.x1).toBeCloseTo(0.105, 6);
    expect(e.r1).toBeGreaterThan(0.013 + 0.0097 - 1e-6);
  });

  it('stands at its radial mount angle', () => {
    const center = (ang: number) => {
      const [button] = byId(buildPieces(withButton(ang)).pieces, 'rb');
      return button!.position!;
    };
    // y = R cos(angle), z = R sin(angle), R = surface plus half the button height.
    expect(center(Math.PI)[1]).toBeCloseTo(-(0.013 + 0.0097 / 2), 6);
    expect(center(Math.PI / 2)[2]).toBeCloseTo(0.013 + 0.0097 / 2, 6);
  });
});

// An `absolute` part is measured from the nose tip even inside a pod's frame.
describe('buildPieces absolute placement', () => {
  const podded = {
    name: 'Pod',
    components: [
      {
        type: 'stage',
        name: 'S',
        children: [
          { type: 'nosecone', id: 'nose', length: 0.1, aftRadius: 0.013 },
          {
            type: 'bodytube',
            id: 'body',
            length: 0.5,
            outerRadius: 0.013,
            thickness: 0.001,
            children: [
              {
                type: 'bulkhead',
                id: 'bh',
                length: 0.004,
                outerRadius: 0.012,
                position: { method: 'absolute', offset: 0.45 },
              },
              {
                type: 'podset',
                id: 'pod',
                instanceCount: 2,
                radiusOffset: 0.01,
                position: { method: 'top', offset: 0.1 },
                children: [
                  { type: 'nosecone', id: 'podNose', length: 0.05, aftRadius: 0.008 },
                  {
                    type: 'bodytube',
                    id: 'podTube',
                    length: 0.2,
                    outerRadius: 0.008,
                    thickness: 0.001,
                    children: [
                      {
                        type: 'bulkhead',
                        id: 'podBh',
                        length: 0.004,
                        outerRadius: 0.007,
                        position: { method: 'absolute', offset: 0.32 },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  } as unknown as RocketTree;

  it('puts an absolute part at its station from the nose tip', () => {
    const { pieces } = buildPieces(podded);
    expect(extent(byId(pieces, 'bh')[0]!).x0).toBeCloseTo(0.45, 6);
  });

  it('does so inside a pod as well, every copy', () => {
    const copies = byId(buildPieces(podded).pieces, 'podBh');
    expect(copies).toHaveLength(2);
    for (const c of copies) expect(extent(c).x0).toBeCloseTo(0.32, 6);
    for (const c of byId(buildPieces(podded).pieces, 'podTube')) expect(extent(c).x0).toBeCloseTo(0.25, 6);
  });
});
