import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import type { TFunction } from 'i18next';
import type { ComponentNode, RocketTree } from '../../../../src/engine/types';
import { buildSchematicShapes } from '../../../../src/components/canvas/schematic/schematicShapes';
import { buildPieces } from '../../../../src/components/canvas/rocket3d/rocketPieces';
import { buildAftScene } from '../../../../src/components/canvas/schematic/aftScene';
import { ENGLISH_LABELS } from '../../../testing/schematicLabels';

// The fairing stands on the body along the part's own +y, as a launch lug at angle 0 does (rocketPieces.ts places
// both there before the pod's transform). So each view is checked against a lug at angle 0 reaching as far, and the
// aft view against the 3D transform too.
const HGT = 0.012;
const LEN = 0.04;
const SCALE = 1000;
const CY = 200;

const fairing = { type: 'fairing', id: 'fair', length: LEN, height: HGT, position: { method: 'top', offset: 0.1 } };
const lug = {
  type: 'launchlug',
  id: 'lug',
  length: LEN,
  outerRadius: HGT / 2,
  angleOffset: 0,
  position: { method: 'top', offset: 0.1 },
};

const tube = (id: string, r: number): ComponentNode =>
  ({ type: 'bodytube', id, outerRadius: r, thickness: 0.001, length: 0.3, children: [fairing, lug] }) as ComponentNode;

const POD_ANGLE = 0.3;
const pod = (count: number): ComponentNode =>
  ({
    type: 'podset',
    id: 'pod',
    instanceCount: count,
    angleOffset: POD_ANGLE,
    radiusMethod: 'relative',
    radiusOffset: 0.01,
    position: { method: 'top', offset: 0 },
    children: [tube('pt', 0.012)],
  }) as unknown as ComponentNode;

const main = (children: ComponentNode[]): ComponentNode =>
  ({ type: 'bodytube', id: 'b', outerRadius: 0.02, thickness: 0.001, length: 0.4, children }) as ComponentNode;

const sideBoxes = (chain: ComponentNode[], roll: number) => {
  const { extents } = buildSchematicShapes({
    chain,
    ctx: { scale: SCALE, cy: CY, x0: 0 },
    scale: SCALE,
    w: 800,
    h: 400,
    roll,
    uid: 't',
    setHoverId: () => {},
    ...ENGLISH_LABELS,
  });
  return { fairing: extents.get('fair')!.box, lug: extents.get('lug')!.box };
};

describe('the fairing in the side view', () => {
  for (const roll of [Math.PI / 3, Math.PI / 2, (2 * Math.PI) / 3, Math.PI]) {
    it(`turns with the view roll as a lug does, at ${((roll * 180) / Math.PI).toFixed(0)} degrees`, () => {
      const { fairing: f, lug: l } = sideBoxes([tube('b', 0.02)], roll);
      expect(f.y0).toBeCloseTo(l.y0, 6);
      expect(f.y1).toBeCloseTo(l.y1, 6);
    });
  }

  it('goes edge-on at a 90 degree roll', () => {
    const { fairing: f } = sideBoxes([tube('b', 0.02)], Math.PI / 2);
    expect(f.y1 - f.y0).toBeLessThanOrEqual(1 + 1e-9);
  });

  for (const roll of [0, Math.PI / 4]) {
    it(`turns with its pod as a lug does, at a ${((roll * 180) / Math.PI).toFixed(0)} degree roll`, () => {
      const { fairing: f, lug: l } = sideBoxes([main([pod(1)])], roll);
      expect(f.y0).toBeCloseTo(l.y0, 6);
      expect(f.y1).toBeCloseTo(l.y1, 6);
    });
  }
});

const t = ((k: string) => k) as unknown as TFunction;

describe('the fairing on a pod in the aft view', () => {
  const COUNT = 3;
  const components = [{ type: 'stage', id: 's', children: [main([pod(COUNT)])] }] as ComponentNode[];
  const scene = buildAftScene(components, undefined, t);
  const tree = { name: 'T', components } as RocketTree;
  const pieces = buildPieces(tree).pieces;

  for (let i = 0; i < COUNT; i++) {
    it(`points copy ${i} where its lug and the 3D view put it`, () => {
      const f = scene.outer.find((s) => s.key === `fair:0/pod#${i}`);
      const l = scene.outer.find((s) => s.key === `lug:0/pod#${i}`);
      expect(f?.kind).toBe('fin');
      expect(l?.kind).toBe('circle');
      if (f?.kind !== 'fin' || l?.kind !== 'circle') return;
      const toLug = Math.atan2(l.z - f.z, l.y - f.y);
      expect(Math.cos(f.angle)).toBeCloseTo(Math.cos(toLug), 9);
      expect(Math.sin(f.angle)).toBeCloseTo(Math.sin(toLug), 9);

      // 3D: the fairing's center against the pod copy's axis, through the copy's own transform.
      const piece = pieces.find((p) => p.id === 'fair' && p.copies?.[0]?.index === i)!;
      const axis = new THREE.Vector3().setFromMatrixPosition(piece.copies![0]!.matrix);
      piece.geometry.computeBoundingBox();
      const c = piece.geometry.boundingBox!.getCenter(new THREE.Vector3());
      // The aft view's frame from the 3D one: y is -z, z is y (aftScene.ts toAftFrame).
      const dir = Math.atan2(c.y - axis.y, -(c.z - axis.z));
      // Single precision: three.js keeps vertex positions in a Float32Array.
      expect(Math.cos(f.angle)).toBeCloseTo(Math.cos(dir), 6);
      expect(Math.sin(f.angle)).toBeCloseTo(Math.sin(dir), 6);
    });
  }
});

// The kernel flies a fairing as a one-fin strake turned by its `angleOffset` (engine-astra attachments.rs
// fairing_carrier), so each view clocks it as it clocks a lug at the same angle.
const CLOCK = 1.1;
const clocked = (): ComponentNode =>
  ({
    type: 'bodytube',
    id: 'b',
    outerRadius: 0.02,
    thickness: 0.001,
    length: 0.3,
    children: [
      { ...fairing, angleOffset: CLOCK },
      { ...lug, angleOffset: CLOCK },
    ],
  }) as ComponentNode;

describe('a clocked fairing', () => {
  for (const roll of [0, Math.PI / 4, Math.PI / 2]) {
    it(`turns by its clocking as a lug does in the side view, at a ${((roll * 180) / Math.PI).toFixed(0)} degree roll`, () => {
      const { fairing: f, lug: l } = sideBoxes([clocked()], roll);
      expect(f.y0).toBeCloseTo(l.y0, 6);
      expect(f.y1).toBeCloseTo(l.y1, 6);
    });
  }

  const components = [{ type: 'stage', id: 's', children: [clocked()] }] as ComponentNode[];

  it('points at its lug in the aft view', () => {
    const scene = buildAftScene(components, undefined, t);
    const f = scene.outer.find((s) => s.key.startsWith('fair'));
    const l = scene.outer.find((s) => s.key.startsWith('lug'));
    if (f?.kind !== 'fin' || l?.kind !== 'circle') throw new Error('missing shapes');
    const toLug = Math.atan2(l.z - f.z, l.y - f.y);
    expect(Math.cos(f.angle)).toBeCloseTo(Math.cos(toLug), 9);
    expect(Math.sin(f.angle)).toBeCloseTo(Math.sin(toLug), 9);
  });

  it('stands at its clocking in the 3D view, as the lug beside it', () => {
    const pieces = buildPieces({ name: 'T', components } as RocketTree).pieces;
    const center = (id: string) => {
      const p = pieces.find((q) => q.id === id)!;
      const g = p.geometry.clone();
      if (p.rotation) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...p.rotation)));
      if (p.position) g.translate(...p.position);
      g.computeBoundingBox();
      return g.boundingBox!.getCenter(new THREE.Vector3());
    };
    const f = center('fair');
    const l = center('lug');
    expect(Math.atan2(f.z, f.y)).toBeCloseTo(CLOCK, 5);
    expect(Math.atan2(l.z, l.y)).toBeCloseTo(CLOCK, 5);
  });
});

describe('the fairing in the 3D view', () => {
  const top = (ends: Record<string, string>) => {
    const components = [
      {
        type: 'stage',
        id: 's',
        children: [{ ...main([]), children: [{ ...fairing, width: 0.01, ...ends }] }],
      },
    ] as ComponentNode[];
    const p = buildPieces({ name: 'T', components } as RocketTree).pieces.find((q) => q.id === 'fair')!;
    const pos = p.geometry.getAttribute('position');
    const x0 = p.position?.[0] ?? 0;
    const xs: number[] = [];
    let yMax = -Infinity;
    for (let i = 0; i < pos.count; i++) yMax = Math.max(yMax, pos.getY(i));
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i) - yMax) < 1e-6) xs.push(pos.getX(i) + x0);
    return { from: Math.min(...xs) - 0.1, to: Math.max(...xs) - 0.1, height: yMax - 0.02 };
  };

  it('is a box with square ends', () => {
    const r = top({ fairingForeShape: 'box', fairingAftShape: 'box' });
    expect(r.from).toBeCloseTo(0, 6);
    expect(r.to).toBeCloseTo(LEN, 6);
    expect(r.height).toBeCloseTo(HGT, 6);
  });

  it('ramps its streamlined ends over 0.3 of the length, as the side view and the kernel', () => {
    const r = top({ fairingForeShape: 'streamlined', fairingAftShape: 'streamlined' });
    expect(r.from).toBeCloseTo(0.3 * LEN, 6);
    expect(r.to).toBeCloseTo(0.7 * LEN, 6);
  });

  it('rounds its half-round ends, its top short of both ends', () => {
    const r = top({ fairingForeShape: 'halfround', fairingAftShape: 'halfround' });
    expect(r.from).toBeGreaterThan(1e-4);
    expect(r.to).toBeLessThan(LEN - 1e-4);
    expect(r.height).toBeCloseTo(HGT, 6);
  });

  it('takes each end its own way', () => {
    const r = top({ fairingForeShape: 'streamlined', fairingAftShape: 'box' });
    expect(r.from).toBeCloseTo(0.3 * LEN, 6);
    expect(r.to).toBeCloseTo(LEN, 6);
  });
});
