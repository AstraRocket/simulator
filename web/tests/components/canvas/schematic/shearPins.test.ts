import { describe, it, expect } from 'vitest';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import type { ComponentNode } from '../../../../src/engine/types';
import { buildSchematicShapes } from '../../../../src/components/canvas/schematic/schematicShapes';
import type { TFunction } from 'i18next';
import { buildAftScene, type Shape as AftShape } from '../../../../src/components/canvas/schematic/aftScene';
import { ENGLISH_LABELS } from '../../../testing/schematicLabels';

const SCALE = 1000;
const CY = 200;
const D = 0.0021844;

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

const tube = (children: ComponentNode[]): ComponentNode =>
  ({ type: 'bodytube', id: 'b', length: 0.4, outerRadius: 0.03, thickness: 0.001, children }) as ComponentNode;

type Shape = ReactElement<Record<string, unknown>>;
const shapesOf = (nodes: ReactNode[]): Shape[] => nodes.filter((n): n is Shape => isValidElement(n));

const build = (chain: ComponentNode[], roll: number, scale: number) =>
  buildSchematicShapes({
    chain,
    ctx: { scale, cy: CY, x0: 0 },
    scale,
    w: 800,
    h: 400,
    roll,
    uid: 't',
    setHoverId: () => {},
    ...ENGLISH_LABELS,
  });

const draw = (chain: ComponentNode[], roll = 0, scale = SCALE) => {
  const built = build(chain, roll, scale);
  const all = shapesOf(built.overlay);
  const heads = all
    .filter((e) => e.type === 'ellipse')
    .map((e) => ({
      cx: e.props['cx'] as number,
      cy: e.props['cy'] as number,
      rx: e.props['rx'] as number,
      ry: e.props['ry'] as number,
      dashed: !!e.props['strokeDasharray'],
    }));
  return { heads, rects: all.filter((e) => e.type === 'rect').length, box: built.extents.get('p')?.box };
};

describe('a shear pin object in the side view', () => {
  it('is one head per pin at the middle of the object, around the airframe', () => {
    const { heads, rects } = draw([tube([pins({ pinCount: 4 })])]);
    expect(heads).toHaveLength(4);
    expect(rects).toBe(0);
    for (const h of heads) expect(h.cx).toBeCloseTo(105, 9);
    // Pins at 0, 90, 180 and 270 degrees: top edge, facing the viewer, bottom edge, behind the tube.
    const out = (0.03 + 0.3 * D) * SCALE;
    expect(heads.map((h) => h.cy)).toEqual([
      expect.closeTo(CY - out, 9),
      expect.closeTo(CY, 9),
      expect.closeTo(CY + out, 9),
      expect.closeTo(CY, 9),
    ]);
  });

  it('draws a head on the far side dashed', () => {
    const { heads } = draw([tube([pins({ pinCount: 4 })])]);
    expect(heads.map((h) => h.dashed)).toEqual([false, false, false, true]);
  });

  it('is round facing the viewer and a sliver at the edge', () => {
    const { heads } = draw([tube([pins({ pinCount: 4 })])], 0, 10000);
    expect(heads[1]!.ry).toBeCloseTo(heads[1]!.rx, 9);
    expect(heads[0]!.ry).toBeCloseTo(heads[0]!.rx / 3, 9);
  });

  it('sits on the typed ring, the first pin at the radial direction', () => {
    const { heads } = draw([tube([pins({ pinCount: 1, pinRingDiameter: 0.05, radialDirection: Math.PI })])]);
    expect(heads[0]!.cy).toBeCloseTo(CY + (0.025 + 0.3 * D) * SCALE, 9);
  });

  it('turns with the view roll', () => {
    const { heads } = draw([tube([pins({ pinCount: 1 })])], Math.PI / 2);
    expect(heads[0]!.cy).toBeCloseTo(CY, 9);
  });

  it('is drawn at the size of its screw, and never under 3 px across', () => {
    const across = (size: string, scale: number) =>
      2 * draw([tube([pins({ pinCount: 1, pinSize: size })])], 0, scale).heads[0]!.rx;
    expect(across('2-56', 10000)).toBeCloseTo(1.8 * D * 10000, 9);
    expect(across('6-32', 10000)).toBeGreaterThan(across('2-56', 10000));
    expect(across('2-56', 100)).toBe(3);
  });

  it('takes the airframe around an inner tube it sits in, as the 3D view does', () => {
    const inner = {
      type: 'innertube',
      id: 'i',
      length: 0.2,
      outerRadius: 0.01,
      thickness: 0.001,
      position: { method: 'top', offset: 0 },
      children: [pins({ pinCount: 1 })],
    } as unknown as ComponentNode;
    const { heads } = draw([tube([inner])]);
    expect(heads[0]!.cy).toBeCloseTo(CY - (0.03 + 0.3 * D) * SCALE, 9);
  });

  it('draws nothing for no pins, and is found by hover where its pins are', () => {
    expect(draw([tube([pins({ pinCount: 0 })])]).heads).toHaveLength(0);
    const { box } = draw([tube([pins({ pinCount: 2 })])]);
    expect(box!.y0).toBeLessThan(CY - 30);
    expect(box!.y1).toBeGreaterThan(CY + 30);
  });
});

describe('a shear pin object in the back view', () => {
  const t = ((k: string) => k) as unknown as TFunction;
  const scene = (child: ComponentNode) =>
    buildAftScene([{ type: 'stage', id: 's', children: [tube([child])] }] as ComponentNode[], undefined, t);
  const fins = (child: ComponentNode) => scene(child).outer.filter((s) => s.kind === 'fin' && s.key.startsWith('p:'));

  it('is a shank and a head per pin around the airframe, the first straight up', () => {
    const got = fins(pins({ pinCount: 3 }));
    expect(got).toHaveLength(6);
    const [shank, head, , head2] = got as Extract<(typeof got)[number], { kind: 'fin' }>[];
    expect(shank!.to).toBeCloseTo(0.03, 12);
    expect(shank!.from).toBeCloseTo(0.03 - 3 * D, 12);
    expect(shank!.thick).toBeCloseTo(D, 12);
    expect(head!.from).toBeCloseTo(0.03, 12);
    expect(head!.to).toBeCloseTo(0.03 + 0.6 * D, 12);
    expect(head!.thick).toBeCloseTo(1.8 * D, 12);
    expect(head!.angle).toBeCloseTo(Math.PI / 2, 12);
    expect(head2!.angle).toBeCloseTo(Math.PI / 2 + (2 * Math.PI) / 3, 12);
  });

  it('sits on the typed ring at the radial direction, and draws nothing for no pins', () => {
    const [shank] = fins(pins({ pinCount: 1, pinRingDiameter: 0.05, radialDirection: 1 })) as Extract<
      AftShape,
      { kind: 'fin' }
    >[];
    expect(shank!.to).toBeCloseTo(0.025, 12);
    expect(shank!.angle).toBeCloseTo(Math.PI / 2 + 1, 12);
    expect(fins(pins({ pinCount: 0 }))).toHaveLength(0);
  });
});
