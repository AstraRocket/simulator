import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import type { ComponentNode, RocketTree } from '../../../../src/engine/types';
import { buildPieces } from '../../../../src/components/canvas/rocket3d/rocketPieces';

const pins = (extra: object = {}): ComponentNode =>
  ({
    type: 'masscomponent',
    id: 'p',
    name: 'Pins',
    massComponentType: 'shearpin',
    length: 0.01,
    radius: 0.005,
    position: { method: 'top', offset: 0.1 },
    ...extra,
  }) as ComponentNode;

const piecesOf = (child: ComponentNode) =>
  buildPieces({
    name: 'T',
    components: [
      {
        type: 'stage',
        id: 's',
        children: [{ type: 'bodytube', id: 'b', length: 0.4, outerRadius: 0.03, thickness: 0.001, children: [child] }],
      },
    ],
  } as RocketTree).pieces.filter((p) => p.id === 'p');

const ringOf = (p: { position?: [number, number, number] }) => Math.hypot(p.position![1], p.position![2]);
const angleOf = (p: { position?: [number, number, number] }) => Math.atan2(p.position![2], p.position![1]);

describe('a shear pin object in 3D', () => {
  it('is one pin per count, evenly around the airframe at the middle of the object', () => {
    const got = piecesOf(pins({ pinCount: 3 }));
    expect(got).toHaveLength(3);
    for (const p of got) {
      expect(p.position![0]).toBeCloseTo(0.105, 12);
      expect(ringOf(p)).toBeCloseTo(0.03, 12);
    }
    expect(angleOf(got[0]!)).toBeCloseTo(0, 12);
    expect(angleOf(got[1]!)).toBeCloseTo((2 * Math.PI) / 3, 12);
  });

  it('sits on the typed ring, the first pin at the radial direction', () => {
    const got = piecesOf(pins({ pinCount: 2, pinRingDiameter: 0.05, radialDirection: Math.PI / 2 }));
    expect(got.map(ringOf)).toEqual([expect.closeTo(0.025, 12), expect.closeTo(0.025, 12)]);
    expect(angleOf(got[0]!)).toBeCloseTo(Math.PI / 2, 12);
  });

  it('is drawn at the size of its screw, head out and shank in', () => {
    const across = (size: string) => {
      const g = piecesOf(pins({ pinCount: 1, pinSize: size }))[0]!.geometry;
      const box = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
      return { head: box.max.x - box.min.x, out: box.max.y, inward: -box.min.y };
    };
    const small = across('2-56');
    expect(small.head).toBeCloseTo(1.8 * 0.0021844, 9);
    expect(small.out).toBeCloseTo(0.6 * 0.0021844, 9);
    expect(small.inward).toBeCloseTo(3 * 0.0021844, 9);
    expect(across('6-32').head).toBeGreaterThan(small.head);
  });

  it('draws nothing for no pins, and no packed lump in place of the pins', () => {
    expect(piecesOf(pins({ pinCount: 0 }))).toHaveLength(0);
    expect(piecesOf(pins({ pinCount: 4 })).every((p) => p.key.startsWith('pin'))).toBe(true);
    // The same object as a plain mass is the packed cylinder it always was.
    const plain = piecesOf({ ...pins(), massComponentType: 'masscomponent' } as ComponentNode);
    expect(plain.map((p) => p.key.replace(/\d+$/, ''))).toEqual(['packed']);
  });
});
