import { describe, it, expect } from 'vitest';
import type { ReactElement, ReactNode } from 'react';
import { isValidElement } from 'react';
import type { ComponentNode } from '../../../../src/engine/types';
import { buildSchematicShapes } from '../../../../src/components/canvas/schematic/schematicShapes';
import { KERNEL_DEFAULTS } from '../../../../src/tree/kernelDefaults.js';
import { COMPONENT_DEFAULTS } from '../../../../src/tree/componentDefaults';
import { ENGLISH_LABELS } from '../../../testing/schematicLabels';

const rectsByTitle = (nodes: ReactNode[]): Map<string, ReactElement<Record<string, unknown>>> => {
  const out = new Map<string, ReactElement<Record<string, unknown>>>();
  for (const n of nodes) {
    if (!isValidElement(n) || n.type !== 'rect') continue;
    const el = n as ReactElement<Record<string, unknown>>;
    const title = el.props['children'];
    if (isValidElement(title) && title.type === 'title') {
      const text = (title as ReactElement<{ children?: ReactNode }>).props.children;
      if (typeof text === 'string') out.set(text, el);
    }
  }
  return out;
};

const build = (children: ComponentNode[]) => {
  const chain: ComponentNode[] = [
    { type: 'bodytube', id: 'b', outerRadius: 0.02, length: 0.3, children } as ComponentNode,
  ];
  return buildSchematicShapes({
    chain,
    ctx: { scale: 1000, cy: 200, x0: 0 },
    scale: 1000,
    w: 800,
    h: 400,
    roll: 0,
    uid: 't',
    setHoverId: () => {},
    ...ENGLISH_LABELS,
  });
};

// A part with no radius flies MassObject's, so it is drawn at that size.
describe('buildSchematicShapes internal-component radius fallback', () => {
  it('draws a parachute with no radius at the kernel default', () => {
    const { overlay } = build([{ type: 'parachute', id: 'p', length: 0.05 } as ComponentNode]);
    const rect = rectsByTitle(overlay).get('Parachute');
    expect(rect).toBeDefined();
    expect(rect!.props['height']).toBeCloseTo(2 * KERNEL_DEFAULTS.parachute.radius * 1000, 6);
  });

  it('draws a mass component with no radius at the kernel default', () => {
    const { overlay } = build([{ type: 'masscomponent', id: 'm', length: 0.05 } as ComponentNode]);
    const rect = rectsByTitle(overlay).get('Mass component');
    expect(rect).toBeDefined();
    expect(rect!.props['height']).toBeCloseTo(2 * KERNEL_DEFAULTS.masscomponent.radius * 1000, 6);
  });

  it('an explicit radius wins over either fallback', () => {
    const { overlay } = build([{ type: 'parachute', id: 'p', length: 0.05, radius: 0.01 } as ComponentNode]);
    expect(rectsByTitle(overlay).get('Parachute')!.props['height']).toBeCloseTo(2 * 0.01 * 1000, 6);
  });
});

describe('a nose cone shoulder', () => {
  const withShoulder = (nose: Partial<ComponentNode> = {}) =>
    buildSchematicShapes({
      chain: [
        {
          type: 'nosecone',
          id: 'n',
          aftRadius: 0.02,
          length: 0.1,
          shoulderLength: 0.03,
          shoulderRadius: 0.019,
          ...nose,
        } as ComponentNode,
        { type: 'bodytube', id: 'b', outerRadius: 0.02, length: 0.3 } as ComponentNode,
      ],
      ctx: { scale: 1000, cy: 200, x0: 0 },
      scale: 1000,
      w: 800,
      h: 400,
      roll: 0,
      uid: 't',
      setHoverId: () => {},
      ...ENGLISH_LABELS,
    });

  const shoulder = (nose: Partial<ComponentNode> = {}) => rectsByTitle(withShoulder(nose).overlay).get('Nose cone');

  it('starts where the cone ends, at the shoulder radius', () => {
    const r = shoulder()!;
    expect(r).toBeDefined();
    expect(r.props['x']).toBeCloseTo(100, 6);
    expect(r.props['width']).toBeCloseTo(30, 6);
    expect(r.props['height']).toBeCloseTo(38, 6);
  });

  it('is not the neutral gray it shares the drawing with', () => {
    expect(shoulder()!.props['stroke']).not.toBe('#9a978f');
    expect(shoulder()!.props['stroke']).not.toBe('#7a786f');
  });

  it('takes the color of the part it belongs to', () => {
    expect(shoulder({ color: '#ff0000' })!.props['stroke']).toBe('#ff0000');
  });

  it('is drawn at its stored radius, which the cleanup holds to the cone', () => {
    expect(shoulder({ shoulderRadius: 0.015 })!.props['height']).toBeCloseTo(30, 6);
  });

  it('is not drawn at all when the part has no shoulder', () => {
    expect(shoulder({ shoulderLength: 0 })).toBeUndefined();
    expect(shoulder({ shoulderRadius: 0 })).toBeUndefined();
  });
});

describe('a coupler is sized like the part you would cut', () => {
  const bore = 0.02 - COMPONENT_DEFAULTS.bodytube.thickness;

  it('fills the tube bore rather than stopping at the 85% cap', () => {
    const { overlay } = build([{ type: 'tubecoupler', id: 'c', length: 0.05 } as ComponentNode]);
    const r = rectsByTitle(overlay).get('Tube coupler')!;
    expect(r).toBeDefined();
    expect(r.props['height']).toBeCloseTo(2 * bore * 1000, 6);
    expect(r.props['height']).toBeGreaterThan(2 * 0.02 * 0.85 * 1000);
  });

  it('gives a centering ring the same treatment', () => {
    const { overlay } = build([{ type: 'centeringring', id: 'cr', length: 0.003 } as ComponentNode]);
    expect(rectsByTitle(overlay).get('Centering ring')!.props['height']).toBeCloseTo(2 * bore * 1000, 6);
  });

  it('tells a coupler and an inner tube apart by ink, not only by size', () => {
    const c = rectsByTitle(build([{ type: 'tubecoupler', id: 'c', length: 0.05 } as ComponentNode]).overlay).get(
      'Tube coupler',
    )!;
    const i = rectsByTitle(
      build([{ type: 'innertube', id: 'i', length: 0.07, outerRadius: 0.0095 } as ComponentNode]).overlay,
    ).get('Inner tube')!;
    expect(c.props['stroke']).not.toBe('#9a978f');
    expect(i.props['stroke']).not.toBe('#9a978f');
    expect(c.props['stroke']).not.toBe(i.props['stroke']);
  });
});

describe('a launch lug with no size keys', () => {
  it('is drawn at the kernel default length and radius', () => {
    // The lug's rect carries no <title>; it is the one shorter than the 300 mm tube.
    const { shapes } = build([{ type: 'launchlug', id: 'l', angleOffset: 0 } as ComponentNode]);
    const lug = shapes
      .filter((n): n is ReactElement<Record<string, unknown>> => isValidElement(n) && n.type === 'rect')
      .find((r) => Number(r.props['width']) < 300);
    expect(lug).toBeDefined();
    expect(lug!.props['width']).toBeCloseTo(KERNEL_DEFAULTS.launchlug.length * 1000, 6);
    expect(lug!.props['height']).toBeCloseTo(2 * KERNEL_DEFAULTS.launchlug.outerRadius * 1000, 6);
  });
});

describe('an inner tube', () => {
  const mount = (o: Record<string, unknown> = {}) =>
    rectsByTitle(build([{ type: 'innertube', id: 'm', ...o } as unknown as ComponentNode]).overlay).get('Inner tube');

  it('is drawn at the kernel default size when it states none', () => {
    const r = mount()!;
    expect(r).toBeDefined();
    expect(r.props['width']).toBeCloseTo(KERNEL_DEFAULTS.innertube.length * 1000, 6);
    expect(r.props['height']).toBeCloseTo(2 * KERNEL_DEFAULTS.innertube.outerRadius * 1000, 6);
  });

  it('is not capped below its stated radius', () => {
    expect(mount({ outerRadius: 0.019, length: 0.1 })!.props['height']).toBeCloseTo(38, 6);
  });
});

// A missing length takes the ComponentFactory default; an explicit 0 stays 0.
describe('a chain part with no length key', () => {
  it('pushes the next part back by the kernel length', () => {
    const { shapes } = buildSchematicShapes({
      chain: [
        { type: 'nosecone', id: 'n', aftRadius: 0.02 } as unknown as ComponentNode,
        { type: 'bodytube', id: 'b', outerRadius: 0.02, length: 0.3 } as ComponentNode,
      ],
      ctx: { scale: 1000, cy: 200, x0: 0 },
      scale: 1000,
      w: 800,
      h: 400,
      roll: 0,
      uid: 't',
      setHoverId: () => {},
      ...ENGLISH_LABELS,
    });
    const body = shapes
      .filter((n): n is ReactElement<Record<string, unknown>> => isValidElement(n) && n.type === 'rect')
      .find((r) => Number(r.props['width']) === 300);
    expect(body).toBeDefined();
    expect(body!.props['x']).toBeCloseTo(KERNEL_DEFAULTS.nosecone.length * 1000, 6);
  });
});
