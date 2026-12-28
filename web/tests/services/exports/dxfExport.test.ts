import { afterEach, describe, it, expect } from 'vitest';
import i18n from '../../../src/i18n';
import de from '../../../src/i18n/locales/de.json';
import type { RocketTree } from '../../../src/engine/types';
import { componentToDxf } from '../../../src/services/exports/dxfExport';
import { resolveDisc } from '../../../src/tree/discGeometry';
import { COMPONENT_DEFAULTS } from '../../../src/tree/componentDefaults';

const tree = {
  name: 'Cutter',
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
            {
              type: 'trapezoidfinset',
              id: 'fins',
              finCount: 4,
              rootChord: 0.06,
              tipChord: 0.03,
              sweep: 0.02,
              height: 0.04,
              thickness: 0.003,
              tabLength: 0.03,
              tabHeight: 0.005,
              tabOffsetMethod: 'middle',
            },
            { type: 'centeringring', id: 'cr', length: 0.003 },
            { type: 'bulkhead', id: 'bh', length: 0.003 },
            { type: 'tubecoupler', id: 'coupler', length: 0.05, thickness: 0.0005 },
            { type: 'engineblock', id: 'eb', length: 0.005, thickness: 0.00095 },
            { type: 'innertube', id: 'mount', outerRadius: 0.0095, thickness: 0.0005, length: 0.07 },
          ],
        },
      ],
    },
  ],
} as unknown as RocketTree;

function pairs(dxf: string): Array<[string, string]> {
  const lines = dxf.split('\n');
  const out: Array<[string, string]> = [];
  for (let i = 0; i + 1 < lines.length; i += 2) out.push([lines[i]!, lines[i + 1]!]);
  return out;
}

describe('per-component DXF export', () => {
  it('a fin is a well-formed R12 doc with a closed tab polyline', () => {
    const dxf = componentToDxf(tree, 'fins')!;
    expect(dxf).not.toBeNull();
    expect(dxf).toContain('AC1009');
    expect(dxf.trimEnd().endsWith('EOF')).toBe(true);
    expect(dxf).toContain('\nPOLYLINE\n');
    const ys: number[] = [];
    const ps = pairs(dxf);
    for (let i = 0; i < ps.length; i++) {
      if (ps[i]![0] === '0' && ps[i]![1] === 'VERTEX') {
        const y = ps.slice(i, i + 6).find(([c]) => c === '20');
        if (y) ys.push(Number(y[1]));
      }
    }
    expect(ys.length).toBeGreaterThanOrEqual(6);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(45, 0); // 40 mm span + 5 mm tab
  });

  it('a centering ring emits the body-bore outer circle and the mount bore', () => {
    const dxf = componentToDxf(tree, 'cr')!;
    const radii = pairs(dxf)
      .map(([c, v], i, a) => (c === '0' && v === 'CIRCLE' ? a.slice(i, i + 5).find(([cc]) => cc === '40')?.[1] : null))
      .filter(Boolean)
      .map(Number);
    expect(radii).toContain(12); // body inner radius 13 - 1 mm
    expect(radii).toContain(9.5); // mount inner-tube outer radius
  });

  it('a bulkhead emits a single outer disc circle', () => {
    const dxf = componentToDxf(tree, 'bh')!;
    expect(dxf).toContain('\nCIRCLE\n');
  });

  it('exports a freeform fin with more points than a spread could carry', () => {
    // `Math.max(...spread)` throws past the engine's argument limit; the zig-zag keeps `dedupe` from collapsing it.
    const n = 200_000;
    const points = Array.from({ length: n }, (_, i) => {
      const f = i / (n - 1);
      return [f * 0.06, Math.sin(f * Math.PI) * 0.04 + (i % 2) * 2e-5];
    });
    const big = {
      ...tree,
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
              children: [{ type: 'freeformfinset', id: 'huge', finCount: 3, thickness: 0.003, points }],
            },
          ],
        },
      ],
    } as unknown as RocketTree;

    const dxf = componentToDxf(big, 'huge');
    expect(dxf).not.toBeNull();
    expect(dxf!.trimEnd().endsWith('EOF')).toBe(true);
  });

  it('returns null for parts that are not flat plate cuts', () => {
    expect(componentToDxf(tree, 'nose')).toBeNull();
    expect(componentToDxf(tree, 'coupler')).toBeNull();
    expect(componentToDxf(tree, 'eb')).toBeNull();
    expect(componentToDxf(tree, 'missing')).toBeNull();
  });
});

describe('resolveDisc uses the shared component defaults', () => {
  const bare = {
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
            children: [
              { type: 'engineblock', id: 'eb', outerRadius: 0.012 },
              { type: 'bulkhead', id: 'bh', outerRadius: 0.012 },
              { type: 'centeringring', id: 'cr', outerRadius: 0.012, innerRadius: 0.009 },
            ],
          },
        ],
      },
    ],
  } as unknown as RocketTree;

  it('cuts an engine block with no wall at the kernel default', () => {
    const d = resolveDisc(bare, 'eb')!;
    expect(d.outerR - d.innerR).toBeCloseTo(COMPONENT_DEFAULTS.engineblock.thickness, 12);
    expect(d.length).toBe(COMPONENT_DEFAULTS.engineblock.length);
  });

  it('gives a bulkhead and a ring with no length the kernel default, same as the .ork reader', () => {
    expect(resolveDisc(bare, 'bh')!.length).toBe(COMPONENT_DEFAULTS.bulkhead.length);
    expect(resolveDisc(bare, 'cr')!.length).toBe(COMPONENT_DEFAULTS.centeringring.length);
  });
});

describe('the text layer', () => {
  const texts = (dxf: string) =>
    pairs(dxf)
      .map(([c, v], i, a) => (c === '0' && v === 'TEXT' ? a.slice(i, i + 7).find(([cc]) => cc === '1')?.[1] : null))
      .filter((s): s is string => typeof s === 'string');

  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('labels a part in English when the caller passes no translator', () => {
    expect(texts(componentToDxf(tree, 'fins')!)).toEqual([
      'Trapezoidal fin (cut 4)',
      'root 60.0 mm | span 40.0 mm | stock 3.0 mm',
    ]);
  });

  it('says how many to cut of a repeated ring or bulkhead, and nothing for a single one', () => {
    const repeated = JSON.parse(JSON.stringify(tree)) as RocketTree;
    const body = repeated.components[0]!.children![1]!;
    for (const c of body.children!) if (c.type === 'centeringring' || c.type === 'bulkhead') c.instanceCount = 3;
    expect(texts(componentToDxf(repeated, 'cr')!)[0]).toBe('Centering ring (cut 3)');
    expect(texts(componentToDxf(repeated, 'bh')!)[0]).toBe('Bulkhead (cut 3)');
    expect(texts(componentToDxf(tree, 'cr')!)[0]).toBe('Centering ring');
  });

  it('cuts no fin whose outline crosses itself, as the 3D print refuses it', () => {
    const crossed = JSON.parse(JSON.stringify(tree)) as RocketTree;
    const body = crossed.components[0]!.children![1]!;
    body.children!.push({
      type: 'freeformfinset',
      id: 'bowtie',
      finCount: 3,
      thickness: 0.003,
      points: [
        [0, 0],
        [0.06, 0.04],
        [0.02, 0.04],
        [0.06, 0],
      ],
    } as never);
    expect(componentToDxf(crossed, 'bowtie')).toBeNull();
  });

  it('counts every copy of the pod set a part sits in', () => {
    const podded = JSON.parse(JSON.stringify(tree)) as RocketTree;
    const body = podded.components[0]!.children![1]!;
    body.children!.push({
      type: 'podset',
      id: 'pods',
      instanceCount: 3,
      radiusOffset: 0.03,
      children: [
        {
          type: 'bodytube',
          id: 'podTube',
          length: 0.1,
          outerRadius: 0.01,
          thickness: 0.0005,
          children: [
            { type: 'trapezoidfinset', id: 'podFins', finCount: 3, rootChord: 0.03, tipChord: 0.02, height: 0.02 },
            { type: 'bulkhead', id: 'podBh', length: 0.003 },
          ],
        },
      ],
    } as never);
    expect(texts(componentToDxf(podded, 'podFins')!)[0]).toBe('Trapezoidal fin (cut 9)');
    expect(texts(componentToDxf(podded, 'podBh')!)[0]).toBe('Bulkhead (cut 3)');
    expect(texts(componentToDxf(podded, 'fins')!)[0]).toBe('Trapezoidal fin (cut 4)');
  });

  it("writes the caller's language, accents folded to ASCII", async () => {
    await i18n.changeLanguage('fr');
    const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    const [name, dims] = texts(componentToDxf(tree, 'fins', i18n.t)!);
    const finName = i18n.t('export.dxf.cutCount', { name: i18n.t('export.dxf.trapezoidfinset'), qty: 4 });
    const finDims = i18n.t('export.dxf.finDims', { root: '60.0', span: '40.0', stock: '3.0' });
    expect(finName).not.toBe(fold(finName));
    expect(name).toBe(fold(finName));
    expect(dims).toBe(fold(finDims));
    expect(`${name}${dims}`).toMatch(/^[\x20-\x7e]+$/);
    await i18n.changeLanguage('de');
    expect(texts(componentToDxf(tree, 'bh', i18n.t)!)[0]).toBe(de.export.dxf.bulkhead);
  });

  it('falls back to English for a line with no ASCII form, rather than question marks', async () => {
    await i18n.changeLanguage('ru');
    const lines = texts(componentToDxf(tree, 'cr', i18n.t)!);
    expect(lines[0]).toBe('Centering ring');
    expect(lines.join('\n')).not.toContain('?');
  });

  it('flags a stated ring hole too small for the mount through it', () => {
    const tight = {
      name: 'R',
      components: [
        {
          type: 'stage',
          children: [
            {
              type: 'bodytube',
              id: 'body',
              length: 0.3,
              outerRadius: 0.04,
              thickness: 0.001,
              children: [
                { type: 'centeringring', id: 'cr', length: 0.003, innerRadius: 0.0095, innerRadiusAuto: false },
                { type: 'innertube', id: 'mount', outerRadius: 0.01, thickness: 0.0005, length: 0.07 },
              ],
            },
          ],
        },
      ],
    } as unknown as RocketTree;
    expect(texts(componentToDxf(tight, 'cr')!)).toContain('CHECK: hole too small, tube needs dia 20.0 mm');
    expect(texts(componentToDxf(tree, 'cr')!).join('\n')).not.toContain('CHECK');
  });
});

describe('a non-finite dimension', () => {
  it('never writes NaN or Infinity into the file', () => {
    const bad = {
      name: 'R',
      components: [
        {
          type: 'stage',
          id: 's',
          children: [
            {
              type: 'bodytube',
              id: 'tube',
              length: 0.3,
              outerRadius: 0.025,
              thickness: 0.001,
              children: [
                {
                  type: 'trapezoidfinset',
                  id: 'fins',
                  finCount: 3,
                  rootChord: 0.05,
                  tipChord: 0.03,
                  sweep: 0.02,
                  height: 0.03,
                  thickness: Number.NaN,
                },
              ],
            },
          ],
        },
      ],
    } as unknown as RocketTree;
    const dxf = componentToDxf(bad, 'fins');
    expect(dxf).not.toBeNull();
    expect(dxf).not.toMatch(/NaN|Infinity/);
  });
});

describe('centering ring holes for a cluster or offset mount', () => {
  const withMount = (mount: Record<string, unknown>, ring: Record<string, unknown> = {}) =>
    ({
      name: 'Cluster',
      components: [
        {
          type: 'stage',
          children: [
            {
              type: 'bodytube',
              id: 'body',
              length: 0.3,
              outerRadius: 0.04,
              thickness: 0.001,
              children: [
                { type: 'centeringring', id: 'cr', length: 0.003, ...ring },
                { type: 'innertube', id: 'mount', outerRadius: 0.01, thickness: 0.0005, length: 0.07, ...mount },
              ],
            },
          ],
        },
      ],
    }) as unknown as RocketTree;

  // [x, y, r] in mm, relative to the outline's center.
  const circles = (dxf: string): [number, number, number][] => {
    const all = pairs(dxf)
      .map(([c, v], i, a) => {
        if (c !== '0' || v !== 'CIRCLE') return null;
        const at = (code: string) => Number(a.slice(i, i + 8).find(([cc]) => cc === code)?.[1]);
        return [at('10'), at('20'), at('40')] as [number, number, number];
      })
      .filter((x): x is [number, number, number] => x !== null);
    const outer = all.reduce((m, c) => (c[2] > m[2] ? c : m));
    return all.map(([x, y, r]) => [x - outer[0], y - outer[1], r]);
  };

  it('cuts one hole per tube of a 3-ring cluster, each at its tube', () => {
    const tree = withMount({ cluster: '3-ring' });
    const holes = circles(componentToDxf(tree, 'cr')!).filter(([, , r]) => r === 10);
    expect(holes).toHaveLength(3);
    for (const [x, y] of holes) expect(Math.hypot(x, y)).toBeCloseTo(20 / Math.sqrt(3), 2);
    expect(resolveDisc(tree, 'cr')!.holes).toHaveLength(3);
  });

  it('cuts an offset mount hole off center', () => {
    const holes = circles(componentToDxf(withMount({ radialPosition: 0.015 }), 'cr')!).filter(([, , r]) => r === 10);
    expect(holes).toHaveLength(1);
    expect(Math.hypot(holes[0]![0], holes[0]![1])).toBeCloseTo(15, 3);
  });

  it('keeps one centered bore for a single centered mount', () => {
    expect(resolveDisc(withMount({}), 'cr')!.holes).toBeNull();
  });

  it('keeps a stated bore as one centered hole', () => {
    const tree = withMount({ cluster: '3-ring' }, { innerRadius: 0.005, innerRadiusAuto: false });
    expect(resolveDisc(tree, 'cr')!.holes).toBeNull();
    const cs = circles(componentToDxf(tree, 'cr')!);
    expect(cs.filter(([, , r]) => r < 39)).toEqual([[0, 0, 5]]);
  });
});
