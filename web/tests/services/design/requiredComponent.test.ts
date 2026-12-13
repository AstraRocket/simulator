import { describe, it, expect } from 'vitest';
import {
  badDimensions,
  isDimension,
  REQUIRED_COMPONENT_FIELDS,
  hairlineTubeFins,
} from '../../../src/services/design/requiredComponent';
import { designBlocker, designBlockerText } from '../../../src/services/flight/runnability';
import type { RocketTree } from '../../../src/engine/types';

const tree = (over: Record<string, unknown> = {}): RocketTree =>
  ({
    components: [
      {
        id: 'stage1',
        type: 'stage',
        children: [
          { id: 'nose', type: 'nosecone', name: 'Nose cone', length: 0.1, aftRadius: 0.013, thickness: 0.001 },
          {
            id: 'tube',
            type: 'bodytube',
            name: 'Body tube',
            length: 0.2,
            outerRadius: 0.013,
            thickness: 0.0005,
            motorMount: true,
            children: [
              {
                id: 'fins',
                type: 'trapezoidfinset',
                name: 'Fins',
                finCount: 3,
                rootChord: 0.06,
                tipChord: 0,
                sweep: 0,
                height: 0.05,
                thickness: 0.003,
                ...(over.fins ?? {}),
              },
              {
                id: 'button',
                type: 'railbutton',
                name: 'Button',
                outerDiameter: 0.009,
                height: 0.008,
                ...(over.button ?? {}),
              },
            ],
            ...(over.tube ?? {}),
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const t = (key: string, vars?: Record<string, unknown>) =>
  `${key}${
    vars
      ? `(${Object.entries(vars)
          .map(([k, v]) => `${k}=${String(v)}`)
          .join(',')})`
      : ''
  }`;

describe('isDimension', () => {
  it('accepts only a real positive number', () => {
    expect(isDimension(0.05)).toBe(true);
    expect(isDimension(0)).toBe(false);
    expect(isDimension(-1)).toBe(false);
    expect(isDimension(null)).toBe(false);
    expect(isDimension(undefined)).toBe(false);
    expect(isDimension(NaN)).toBe(false);
    expect(isDimension('0.05')).toBe(false);
  });
});

describe('badDimensions', () => {
  it('needs no wall on a filled part, which the kernel builds solid', () => {
    expect(badDimensions(tree({ tube: { filled: true, thickness: undefined } }))).toEqual([]);
    const nose = { id: 'n', type: 'nosecone', length: 0.1, aftRadius: 0.013, filled: true };
    const tail = { id: 't', type: 'transition', length: 0.05, foreRadius: 0.013, aftRadius: 0.01, filled: true };
    expect(badDimensions({ components: [nose, tail] } as unknown as RocketTree)).toEqual([]);
  });

  it('finds nothing in a healthy design', () => {
    expect(badDimensions(tree())).toEqual([]);
  });

  it('does NOT flag the legitimately-zero fin dimensions', () => {
    // tipChord 0 is a delta fin and sweep 0 an unswept one: both legitimate.
    expect(badDimensions(tree()).map((d) => d.field)).not.toContain('tipChord');
    expect(badDimensions(tree()).map((d) => d.field)).not.toContain('sweep');
  });

  it('catches a zeroed value and names the part', () => {
    const bad = badDimensions(tree({ fins: { finCount: 0 } }));
    expect(bad).toHaveLength(1);
    expect(bad[0]).toMatchObject({ id: 'fins', type: 'trapezoidfinset', name: 'Fins', field: 'finCount' });
  });

  it('takes a value the part does not carry as the kernel default, which flies', () => {
    expect(badDimensions(tree({ fins: { finCount: undefined }, button: { outerDiameter: undefined } }))).toEqual([]);
  });

  it('reports every bad value, nested parts included', () => {
    const bad = badDimensions(tree({ fins: { finCount: 0 }, button: { outerDiameter: 0 } }));
    expect(bad.map((d) => `${d.name}.${d.field}`)).toEqual(['Fins.finCount', 'Button.outerDiameter']);
  });

  it('carries no name for a part that has none, leaving the label to the reader', () => {
    const bad = badDimensions(tree({ fins: { name: undefined, finCount: 0 } }));
    expect(bad[0]!.name).toBe('');
    expect(bad[0]!.type).toBe('trapezoidfinset');
  });

  it('knows nothing about types it has no rules for', () => {
    expect(REQUIRED_COMPONENT_FIELDS['stage']).toBeUndefined();
  });
});

describe('designBlocker', () => {
  it('passes a healthy design', () => {
    expect(designBlocker(tree())).toBeNull();
  });

  it('blocks a design with a zeroed dimension', () => {
    const b = designBlocker(tree({ fins: { finCount: 0 } }));
    expect(b?.kind).toBe('badGeometry');
  });

  it('reports the missing MOUNT first, since without one there is no flight', () => {
    const b = designBlocker(tree({ tube: { motorMount: false }, fins: { finCount: 0 } }));
    expect(b?.kind).toBe('noMount');
  });

  it('translates the part TYPE when the part has no name of its own', () => {
    const b = designBlocker(tree({ fins: { name: undefined, finCount: 0 } }))!;
    expect(designBlockerText(b, t)).toContain('part.trapezoidfinset');
  });

  it("keeps a part's own name even when it reads like a type", () => {
    const b = designBlocker(tree({ fins: { name: 'bodytube', finCount: 0 } }))!;
    expect(designBlockerText(b, t)).toContain('name=bodytube,');
  });

  it('names each part once, listing all of its bad dimensions together', () => {
    const b = designBlocker(tree({ button: { outerDiameter: 0, height: 0 } }))!;
    const msg = designBlockerText(b, t);
    expect(msg).toContain('sim.badGeometry');
    expect(msg).toContain('sim.badGeometryPart(name=Button,');
    expect(msg).toContain('part.field.outerDiameter');
    expect(msg).toContain('part.field.height');
    expect(msg.match(/Button/g)).toHaveLength(1);
  });
});

describe('hairlineTubeFins', () => {
  const fins = (outerRadius: number) =>
    tree({
      tube: { children: [{ id: 'f', name: 'Fins', type: 'tubefinset', finCount: 6, length: 0.1, outerRadius }] },
    });

  it('flags tube fins 0.1 mm or less in radius, too thin to be hollow', () => {
    expect(hairlineTubeFins(fins(0.0001))).toEqual([{ id: 'f', type: 'tubefinset', name: 'Fins' }]);
    expect(hairlineTubeFins(fins(0.00005))).toHaveLength(1);
  });

  it('leaves tube fins that can hold a bore alone', () => {
    expect(hairlineTubeFins(fins(0.0002))).toEqual([]);
    expect(hairlineTubeFins(fins(0.005))).toEqual([]);
  });

  it('is a warning, not a blocker', () => {
    expect(designBlocker(fins(0.0001))).toBeNull();
  });
});
