import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { catalogPatch, defaultNode, presetRef, updateNode } from '../../../src/services/design/treeEdit';
import { repairValues } from '../../../src/services/design/repairValues';
import { isComponentRow, type Component, type ParachuteComponent } from '../../../src/services/parts/componentDb';
import { KERNEL_DEFAULTS, KERNEL_MATERIALS } from '../../../src/tree/kernelDefaults';
import type { ComponentNode, ComponentType, RocketTree } from '../../../src/engine/types';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';
import { loadEngine, type KernelGeometry } from '../../testing/kernelGeometry';
import { engineJavaDir } from '../../../scripts/lib/engineCheckouts.mjs';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

// The bridge silently ignores a misspelled node key, so sizes are read back.

const catalog = (
  JSON.parse(readFileSync(join(__dirname, '../../../public/data/components.generated.json'), 'utf8')) as {
    components: unknown[];
  }
).components.filter(isComponentRow) as Component[];
const sample = (type: string): Component[] => {
  const rows = catalog.filter((p) => p.type === type);
  return [0, 0.5, 0.999].map((at) => rows[Math.floor(at * (rows.length - 1))]!);
};

const node = (type: ComponentType, id: string, extra: Partial<ComponentNode> = {}, children: ComponentNode[] = []) =>
  ({ ...defaultNode(type), id, ...extra, children }) as ComponentNode;

function design(probe: ComponentNode): unknown {
  const body = { outerRadius: 0.1, length: 1 } as Partial<ComponentNode>;
  const holders: Record<string, (p: ComponentNode) => ComponentNode[]> = {
    transition: (p) => [node('bodytube', 'tube', body), p],
    nosecone: (p) => [p],
    bodytube: (p) => [p],
    engineblock: (p) => [node('bodytube', 'tube', body, [node('innertube', 'mmt', { outerRadius: 0.05 }, [p])])],
  };
  const chain = (holders[probe.type] ?? ((p) => [node('bodytube', 'tube', body, [p])]))(probe);
  return { components: [node('stage' as ComponentType, 'st', {}, chain)] };
}
function picked(row: Component): RocketTree {
  const probe = node(row.type as ComponentType, 'probe');
  const tree = design(probe) as RocketTree;
  return updateNode(tree, 'probe', { ...catalogPatch(row, probe), ...presetRef(row) });
}

function build(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped
  engine: any,
  row: Component,
): { geo: KernelGeometry & { error?: string }; info: Record<string, number> } {
  engine.reset();
  const handle = engine.buildRocket(JSON.stringify(picked(row)));
  return {
    geo: JSON.parse(engine.getComponentGeometry(handle, 'probe')),
    info: JSON.parse(engine.getComponentInfo(handle, 'probe')),
  };
}

// Desktop `loadFromPreset` sizes as `[what, kernel, expected]`; a transition's aft bore
// `max(r - t, 0)` ignores `filled`.
function expectedSizes(
  row: Component,
  geo: KernelGeometry,
  info: Record<string, number>,
): [string, number | undefined, number][] {
  const out: [string, number | undefined, number][] = [];
  const add = (what: string, got: number | undefined, want: number | null | undefined) => {
    if (want != null) out.push([what, got, want]);
  };
  switch (row.type) {
    case 'bodytube':
    case 'tubecoupler':
    case 'engineblock':
      add('length', geo.length, row.length);
      add('outer radius', geo.outerRadius, row.outerDiameter / 2);
      add('inner radius', geo.innerRadius, row.innerDiameter != null ? row.innerDiameter / 2 : null);
      break;
    case 'launchlug': {
      add('length', geo.length, row.length);
      const bore = (row.innerDiameter ?? 0) / 2;
      if (row.innerDiameter != null && row.material != null)
        add(
          'mass',
          info['mass'],
          row.length * Math.PI * ((row.outerDiameter / 2) ** 2 - bore ** 2) * row.materialDensity,
        );
      break;
    }
    case 'centeringring':
      add('length', geo.length, row.length);
      add('outer radius', geo.outerRadius, row.outerDiameter / 2);
      add('inner radius', geo.innerRadius, row.innerDiameter != null ? row.innerDiameter / 2 : null);
      break;
    case 'bulkhead':
      add('length', geo.length, row.length);
      add('outer radius', geo.outerRadius, row.outerDiameter / 2);
      add('inner radius', geo.innerRadius, 0);
      break;
    case 'nosecone': {
      const r = row.outerDiameter / 2;
      add('length', geo.length, row.length);
      add('aft radius', geo.aftRadius, r);
      if (!row.filled && row.thickness != null)
        add('aft bore', geo.innerProfile?.at(-1) ?? undefined, Math.max(r - row.thickness, 0));
      break;
    }
    case 'transition': {
      add('length', geo.length, row.length);
      add('fore radius', geo.foreRadius, row.foreOuterDiameter / 2);
      add('aft radius', geo.aftRadius, row.aftOuterDiameter / 2);
      if (!row.filled && row.thickness != null)
        add('aft bore', geo.innerProfile?.at(-1) ?? undefined, Math.max(row.aftOuterDiameter / 2 - row.thickness, 0));
      break;
    }
    case 'railbutton':
      add('outer diameter', geo.outerDiameter, row.outerDiameter);
      add('inner diameter', geo.innerDiameter, row.innerDiameter);
      add('height', geo.totalHeight, row.height);
      add('base height', geo.baseHeight, row.baseHeight);
      add('flange height', geo.flangeHeight, row.flangeHeight);
      break;
    case 'streamer':
      if (row.material != null) add('mass', info['mass'], row.stripLength * row.stripWidth * row.materialDensity);
      break;
    case 'parachute':
      break;
  }
  return out;
}
function buildable(p: Component): boolean {
  if ('innerDiameter' in p && 'outerDiameter' in p && p.innerDiameter != null && p.innerDiameter > p.outerDiameter)
    return false;
  if (p.type === 'transition') return Math.max(p.foreOuterDiameter, p.aftOuterDiameter) > 1e-5;
  return true;
}

describe('catalogPatch through the kernel', () => {
  const types = [...new Set(catalog.map((p) => p.type))].sort();

  it('covers every catalog type', () => {
    expect(types).toEqual([
      'bodytube',
      'bulkhead',
      'centeringring',
      'engineblock',
      'launchlug',
      'nosecone',
      'parachute',
      'railbutton',
      'streamer',
      'transition',
      'tubecoupler',
    ]);
  });

  for (const type of types)
    it(`builds every ${type} row at its stated length, radii and wall`, async () => {
      const engine = await loadEngine();
      const rows = catalog.filter((p) => p.type === type && buildable(p));
      const wrong: string[] = [];
      let compared = 0;
      for (const row of rows) {
        const { geo, info } = build(engine, row);
        const id = `${row.mfr} ${row.partNo}`;
        if (geo.error || (info as { error?: string }).error) {
          wrong.push(`${id}: ${geo.error ?? (info as { error?: string }).error}`);
          continue;
        }
        if (!(info['mass']! > 0)) wrong.push(`${id}: weighs ${info['mass']}`);
        for (const [what, got, want] of expectedSizes(row, geo, info)) {
          compared++;
          const scale = Math.max(Math.abs(want), 1e-6);
          if (got == null || !(Math.abs(got - want) <= 1e-9 + 1e-6 * scale))
            wrong.push(`${id} ${what}: stated ${want}, kernel ${got}`);
        }
      }
      expect(wrong).toEqual([]);
      if (type !== 'parachute') expect(compared).toBeGreaterThanOrEqual(rows.length - 2);
    });
  it('weighs every part that states no mass by a material with a density', () => {
    const weightless = catalog
      .filter((p) => 'material' in p && p.material != null && p.materialDensity === 0 && p.mass == null)
      .map((p) => `${p.type} ${p.mfr} ${p.partNo}: ${p.material}`);
    expect(weightless).toEqual([]);
  });
});
describe('a stated catalog mass', () => {
  it('is the mass the part flies at', async () => {
    const engine = await loadEngine();
    const massed = catalog.filter((p) => typeof p.mass === 'number');
    expect(massed.length).toBeGreaterThan(100);
    const wrong: string[] = [];
    for (const row of massed) {
      engine.reset();
      const handle = engine.buildRocket(JSON.stringify(picked(row)));
      const info = JSON.parse(engine.getComponentInfo(handle, 'probe'));
      if (info.error || !(Math.abs(info.mass / row.mass! - 1) < 0.005))
        wrong.push(`${row.type} ${row.mfr} ${row.partNo}: catalog ${row.mass} kg, flies ${info.mass ?? info.error}`);
    }
    expect(wrong).toEqual([]);
  });
  it('is still the mass the part flies at once the design is loaded again', async () => {
    const engine = await loadEngine();
    const wrong: string[] = [];
    for (const row of catalog.filter((p) => typeof p.mass === 'number')) {
      engine.reset();
      const handle = engine.buildRocket(JSON.stringify(repairValues(picked(row)).tree));
      const info = JSON.parse(engine.getComponentInfo(handle, 'probe'));
      if (info.error || !(Math.abs(info.mass / row.mass! - 1) < 0.005))
        wrong.push(`${row.type} ${row.mfr} ${row.partNo}: catalog ${row.mass} kg, flies ${info.mass ?? info.error}`);
    }
    expect(wrong).toEqual([]);
  });

  // No volume: PresetDump on the engine build reports its density as Infinity.
  it('is not carried for a reversed SEMROC cone that no build gives a volume', async () => {
    const engine = await loadEngine();
    const row = catalog.find((p) => p.mfr === 'SEMROC Astronautics' && p.partNo === 'BC-08542 [R]')!;
    expect(row).toBeDefined();
    expect(row.mass).toBeUndefined();
    engine.reset();
    const h = engine.buildRocket(JSON.stringify(picked(row)));
    const fields = JSON.parse(engine.getComponentFields(h, 'probe')) as Record<string, number>;
    expect(fields['foreShoulderRadius']).toBe(0);
  });
});

// Desktop's `Transition.loadFromPreset` sets each shoulder radius through a setter that clamps it to its end radius;
// the bridge does not, so the node must carry it.
describe('a stated shoulder', () => {
  const sides = (p: Component): { key: string; stated: number; end: number }[] =>
    p.type === 'nosecone'
      ? p.shoulderDiameter != null
        ? [{ key: 'shoulderRadius', stated: p.shoulderDiameter / 2, end: p.outerDiameter / 2 }]
        : []
      : p.type === 'transition'
        ? [
            ...(p.foreShoulderDiameter != null
              ? [{ key: 'foreShoulderRadius', stated: p.foreShoulderDiameter / 2, end: p.foreOuterDiameter / 2 }]
              : []),
            ...(p.aftShoulderDiameter != null
              ? [{ key: 'aftShoulderRadius', stated: p.aftShoulderDiameter / 2, end: p.aftOuterDiameter / 2 }]
              : []),
          ]
        : [];

  it('flies at its radius held to the end it plugs, on every row that states one', async () => {
    const engine = await loadEngine();
    const rows = catalog.filter((p) => sides(p).length > 0);
    expect(rows.length).toBeGreaterThan(500);
    expect(rows.some((p) => sides(p).some((sd) => sd.stated > sd.end))).toBe(true);
    const wrong: string[] = [];
    for (const row of rows) {
      engine.reset();
      const tree = picked(row);
      const h = engine.buildRocket(JSON.stringify(tree));
      const fields = JSON.parse(engine.getComponentFields(h, 'probe')) as Record<string, number>;
      for (const { key, stated, end } of sides(row)) {
        const want = Math.min(stated, end);
        if (!(Math.abs(fields[key]! - want) <= 1e-12))
          wrong.push(`${row.type} ${row.mfr} ${row.partNo} ${key}: desktop ${want}, kernel ${fields[key]}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

// `makeRailButton` derives density from `MASS` (button alone); the override adds screw and nut.
describe('a catalog rail button', () => {
  // [maker, part number, MASS in kg], PresetDump on the engine build.
  const PRESET_MASS: [string, string, number][] = [
    ['Binder Design-Rail Button Supply House', 'Std 1010 RB', 4.4500000000000003e-4],
    ['Binder Design-Rail Button Supply House', 'Std 1515 RB', 0.0014650000000000002],
    ['Rail-Buttons.com', '1P1010DLX', 3.2e-4],
    ['Rail-Buttons.com', '1PMB', 8.999999999999999e-5],
    ['Rail-Buttons.com', 'RB-10-D', 3.05e-4],
    ['Rail-Buttons.com', 'RB-Micro', 1.0e-5],
    ['Rail-Buttons.com', 'RB1515S', 0.001355],
    ['Wildman Rocketry', '2052-LG', 0.003215],
  ];

  it('covers every rail button in the catalog', () => {
    const keys = catalog.filter((p) => p.type === 'railbutton').map((p) => `${p.mfr} ${p.partNo}`);
    expect(keys.sort()).toEqual(PRESET_MASS.map(([m, pn]) => `${m} ${pn}`).sort());
  });

  it.each(PRESET_MASS)('%s %s weighs its own stated mass with the override off', async (mfr, partNo, mass) => {
    const row = catalog.find((p) => p.type === 'railbutton' && p.mfr === mfr && p.partNo === partNo)!;
    const tree = picked(row);
    const probe = (tree.components[0]!.children ?? [])
      .flatMap((c) => [c, ...(c.children ?? [])])
      .find((c) => c.id === 'probe')!;
    delete probe['overrideMass'];
    const engine = await loadEngine();
    engine.reset();
    const info = JSON.parse(engine.getComponentInfo(engine.buildRocket(JSON.stringify(tree)), 'probe'));
    expect(info.mass / mass).toBeCloseTo(1, 3);
  });
});
describe('a body tube picked onto a filled tube', () => {
  it('flies hollow at the stated bore, as desktop clears filled on every pick', async () => {
    const engine = await loadEngine();
    for (const row of sample('bodytube').filter((p) => p.type === 'bodytube' && p.innerDiameter != null)) {
      if (row.type !== 'bodytube') throw new Error('sample returned another type');
      const probe = node('bodytube', 'probe', { filled: true });
      const tree = updateNode(design(probe) as RocketTree, 'probe', { ...catalogPatch(row, probe), ...presetRef(row) });
      engine.reset();
      const geo = JSON.parse(engine.getComponentGeometry(engine.buildRocket(JSON.stringify(tree)), 'probe'));
      expect(geo.innerRadius, `${row.mfr} ${row.partNo}`).toBeCloseTo(row.innerDiameter! / 2, 9);
    }
  });
});

describe('a pick onto a capped shoulder', () => {
  const stated = (p: Component, side: '' | 'fore' | 'aft'): boolean => {
    const r = p as unknown as Record<string, number | null | undefined>;
    const k = (n: string) => (side ? `${side}Shoulder${n}` : `shoulder${n}`);
    return (r[k('Diameter')] ?? 0) > 0 && (r[k('Length')] ?? 0) > 0;
  };
  const rows = (): { what: string; row: Component; side: '' | 'fore' | 'aft' }[] => [
    { what: "a nose cone's", row: catalog.find((p) => p.type === 'nosecone' && stated(p, ''))!, side: '' },
    {
      what: "a transition's fore",
      row: catalog.find((p) => p.type === 'transition' && stated(p, 'fore'))!,
      side: 'fore',
    },
    { what: "a transition's aft", row: catalog.find((p) => p.type === 'transition' && stated(p, 'aft'))!, side: 'aft' },
  ];
  it.each(rows())('keeps the cap on $what shoulder', async ({ row, side }) => {
    const key = (k: string) => (side ? `${side}Shoulder${k}` : `shoulder${k}`);
    const length = (row as unknown as Record<string, number>)[key('Length')]!;
    const probe = node(row.type as ComponentType, 'probe', {
      [key('Length')]: 0.02,
      [key('Radius')]: 0.01,
      [key('Thickness')]: 0.001,
      [key('Capped')]: true,
    });
    const tree = design(probe) as RocketTree;

    const engine = await loadEngine();
    engine.reset();
    const h = engine.buildRocket(JSON.stringify(tree));
    const kernel = JSON.parse(engine.setShoulderLength(h, 'probe', side, length)) as Record<string, unknown>;
    expect(kernel['error']).toBeUndefined();
    expect(kernel[key('Capped')]).toBe(true);

    const after = updateNode(tree, 'probe', { ...catalogPatch(row, probe), ...presetRef(row) });
    const got = (after.components[0]!.children ?? [])
      .flatMap((c) => [c, ...(c.children ?? [])])
      .find((c) => c.id === 'probe')!;
    expect(got[key('Length')]).toBe(length);
    expect(got[key('Capped')]).toBe(kernel[key('Capped')]);
  });
});
describe('a catalog parachute', () => {
  it('flies at the mass of its own canopy and lines', async () => {
    const engine = await loadEngine();
    const chutes = catalog.filter((p): p is ParachuteComponent => p.type === 'parachute' && p.mass == null);
    expect(chutes.length).toBeGreaterThan(100);
    expect(chutes.every((p) => p.lineCount != null && p.lineLength != null)).toBe(true);
    const wrong: string[] = [];
    for (const row of chutes) {
      const probe = { ...node('parachute', 'probe'), ...catalogPatch(row) } as ComponentNode;
      engine.reset();
      const handle = engine.buildRocket(JSON.stringify(design(probe)));
      const info = JSON.parse(engine.getComponentInfo(handle, 'probe'));
      const canopy = ((Math.PI * row.diameter ** 2) / 4) * (row.materialDensity ?? KERNEL_MATERIALS.surface.density);
      const lines = row.lineCount! * row.lineLength! * (row.lineMaterialDensity ?? KERNEL_MATERIALS.line.density);
      const expected = canopy + lines;
      if (info.error || !(Math.abs(info.mass / expected - 1) < 0.005))
        wrong.push(`${row.mfr} ${row.partNo}: expected ${expected} kg, flies ${info.mass ?? info.error}`);
    }
    expect(wrong).toEqual([]);
  });
});

const ENGINE_JAVA = engineJavaDir();
const javaSource = (file: string): string =>
  readFileSync(join(ENGINE_JAVA!, 'src/java/info/openrocket/core/rocketcomponent', file), 'utf8').replace(/\s+/g, ' ');

// `Parachute.loadFromPreset` takes Cd, line count and length only when above 0 (Parachute.java:233-282).
describe('a catalog parachute stating a zero', () => {
  it('flies the kernel default for each zero, as desktop loads it', async () => {
    const engine = await loadEngine();
    const fields = (probe: ComponentNode) => {
      engine.reset();
      const handle = engine.buildRocket(JSON.stringify(design(probe)));
      return JSON.parse(engine.getComponentFields(handle, 'probe')) as Record<string, unknown>;
    };
    const defaults = fields(node('parachute', 'probe', { diameter: 0.5 }));
    const row = {
      type: 'parachute',
      mfr: 'Test',
      partNo: 'ZERO',
      desc: '',
      diameter: 0.5,
      cd: 0,
      lineCount: 0,
      lineLength: 0,
    } as unknown as ParachuteComponent;
    const got = fields({ ...node('parachute', 'probe'), ...catalogPatch(row) } as ComponentNode);
    for (const key of ['cd', 'cdAuto', 'lineCount']) expect(got[key], key).toEqual(defaults[key]);
    // A preset without a line length gets DEFAULT_LINE_LENGTH (Parachute.java:22, :258-259).
    expect(got['lineLength']).toBeCloseTo(0.3, 12);
  });
});

describe('a picked recovery part', () => {
  it.skipIf(!ENGINE_JAVA)('is generated from the rules the patch was written against', () => {
    expect(javaSource('Streamer.java')).toContain('this.length = this.stripWidth;');
    expect(javaSource('RecoveryDevice.java')).toContain('} else { this.material = defaultMaterial; }');
    expect(javaSource('Parachute.java')).toContain(
      'if (size > 0) { this.name = preset.get(ComponentPreset.DESCRIPTION); } else { this.name = getComponentName(); }',
    );
  });

  it('packs a streamer to its strip width, whatever the part before it had', async () => {
    const engine = await loadEngine();
    for (const row of sample('streamer')) {
      if (row.type !== 'streamer') throw new Error('sample returned another type');
      const probe = { ...node('streamer', 'probe', { length: 0.37 }), ...catalogPatch(row) } as ComponentNode;
      engine.reset();
      const info = JSON.parse(engine.getComponentInfo(engine.buildRocket(JSON.stringify(design(probe))), 'probe'));
      expect(info.length, `${row.mfr} ${row.partNo}`).toBeCloseTo(row.stripWidth, 9);
    }
  });

  it('gives a streamer that states no material the kernel default, not the previous one', async () => {
    const engine = await loadEngine();
    const strip = { stripLength: 1, stripWidth: 0.1 };
    const bare = { ...node('streamer', 'probe'), ...strip } as Record<string, unknown>;
    delete bare['surfaceMaterialName'];
    delete bare['surfaceDensity'];
    engine.reset();
    const fresh = JSON.parse(
      engine.getComponentInfo(engine.buildRocket(JSON.stringify(design(bare as never))), 'probe'),
    );
    const row = { type: 'streamer', mfr: 'X', partNo: 'Y', desc: '', materialDensity: 0, ...strip } as Component;
    const probe = {
      ...node('streamer', 'probe', { surfaceMaterialName: 'Heavy', surfaceDensity: 0.5 }),
      ...catalogPatch(row),
    } as ComponentNode;
    engine.reset();
    const picked = JSON.parse(engine.getComponentInfo(engine.buildRocket(JSON.stringify(design(probe))), 'probe'));
    expect(picked.mass).toBeCloseTo(fresh.mass, 9);
  });

  it('names a parachute after the description it states', () => {
    const row = catalog.find((p): p is ParachuteComponent => p.type === 'parachute' && p.desc.length > 0)!;
    expect(catalogPatch(row, node('parachute', 'probe', { name: 'Main' }))['name']).toBe(row.desc);
    expect(catalogPatch({ ...row, desc: '' }, node('parachute', 'probe', { name: 'Main' }))['name']).toBeUndefined();
  });
});

// As desktop's JAXB loader reads the `.orc`: references resolved, last repeated element wins.
describe("a catalog row's text", () => {
  it('carries no unresolved XML reference', () => {
    const raw = catalog.filter((p) =>
      [p.mfr, p.partNo, p.desc, (p as { material?: string }).material ?? ''].some((s) =>
        /&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s),
      ),
    );
    expect(raw.map((p) => `${p.mfr} ${p.partNo}: ${p.desc}`)).toEqual([]);
    expect(catalog.filter((p) => p.mfr === 'Public Missiles' && p.desc === '29>38mm Adapter')).toHaveLength(1);
  });

  it('takes the last of a repeated description, as desktop does', () => {
    const desc = (mfr: string, partNo: string) => catalog.find((p) => p.mfr === mfr && p.partNo === partNo)?.desc;
    expect(desc('BalsaMachining', 'NB80-4')).toBe('2.558X4.00, BT80 Nose Block 4 inch, fits BT80');
    expect(desc('Giant Leap', 'CR-3.00/38')).toBe('CR 3.00/38mm');
    expect(desc('Giant Leap', 'CR-54/38')).toBe('CR 54/38mm');
  });
});

// Each as desktop's `loadFromPreset` for the part picked onto, read back from what the kernel builds from the patch.
describe('a pick onto another kind of part', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped
  const built = (engine: any, tree: RocketTree) => {
    engine.reset();
    const h = engine.buildRocket(JSON.stringify(tree));
    return {
      geo: JSON.parse(engine.getComponentGeometry(h, 'probe')) as KernelGeometry & { error?: string },
      fields: JSON.parse(engine.getComponentFields(h, 'probe')) as Record<string, unknown>,
      info: JSON.parse(engine.getComponentInfo(h, 'probe')) as Record<string, number>,
    };
  };
  const pick = (tree: RocketTree, row: Component, probe: ComponentNode) =>
    updateNode(tree, 'probe', { ...catalogPatch(row, probe), ...presetRef(row) });
  const stage = (children: ComponentNode[]) =>
    ({ components: [node('stage' as ComponentType, 'st', {}, children)] }) as unknown as RocketTree;
  const body = { outerRadius: 0.1, length: 1 } as Partial<ComponentNode>;

  // `InnerTube.loadFromPreset`: a body tube row's outer diameter, wall from the inner, and its length.
  it('sizes an inner tube from a body tube row', async () => {
    const engine = await loadEngine();
    const rows = sample('bodytube');
    for (const row of rows) {
      if (row.type !== 'bodytube') throw new Error('sample returned another type');
      const probe = node('innertube', 'probe', { outerRadius: 0.02, thickness: 0.001, length: 0.1 });
      const { geo } = built(engine, pick(stage([node('bodytube', 'tube', body, [probe])]), row, probe));
      const id = `${row.mfr} ${row.partNo}`;
      expect(geo.error, id).toBeUndefined();
      expect(geo.length, id).toBeCloseTo(row.length, 12);
      expect(geo.outerRadius, id).toBeCloseTo(row.outerDiameter / 2, 12);
      expect(geo.innerRadius, id).toBeCloseTo(row.innerDiameter! / 2, 12);
    }
  });

  // `NoseCone.loadFromPreset` turns the cone back, loads the base and shoulder as for a nose, and flips back: both at the fore end.
  it('keeps a flipped nose cone flipped, its base and shoulder at the fore end', async () => {
    const engine = await loadEngine();
    const shouldered = catalog.filter((p) => p.type === 'nosecone' && (p.shoulderLength ?? 0) > 0);
    const rows = [...sample('nosecone'), shouldered[0]!, shouldered.at(-1)!];
    for (const row of rows) {
      if (row.type !== 'nosecone') throw new Error('sample returned another type');
      const probe = node('nosecone', 'probe', { flipped: true });
      const { geo, fields } = built(engine, pick(stage([node('bodytube', 'tube', body), probe]), row, probe));
      const id = `${row.mfr} ${row.partNo}`;
      const r = row.outerDiameter / 2;
      expect(geo.error, id).toBeUndefined();
      expect(fields['flipped'], id).toBe(true);
      expect(geo.length, id).toBeCloseTo(row.length, 12);
      expect(geo.foreRadius, id).toBeCloseTo(r, 12);
      expect(geo.aftRadius, id).toBeCloseTo(0, 12);
      if (!row.filled && row.thickness != null)
        expect(geo.innerProfile?.[0], id).toBeCloseTo(Math.max(r - row.thickness, 0), 12);
      if (row.shoulderDiameter != null && (row.shoulderLength ?? 0) > 0) {
        expect(fields['shoulderLength'], id).toBeCloseTo(row.shoulderLength!, 12);
        expect(fields['shoulderRadius'], id).toBeCloseTo(Math.min(row.shoulderDiameter / 2, r), 12);
      }
    }
  });

  // `SymmetricComponent.loadFromPreset` sets the wall only when the row states one, so a row stating `filled: false`
  // and no wall hollows a solid cone at the wall it kept: the default wall when it had none.
  it('hollows a solid cone picked over with a row that states no wall', async () => {
    const engine = await loadEngine();
    const row = {
      type: 'nosecone',
      mfr: 'Test',
      partNo: 'HOLLOW',
      desc: '',
      shape: 'ogive',
      length: 0.2,
      outerDiameter: 0.05,
      filled: false,
    } as unknown as Component;
    const probe = node('nosecone', 'probe', { filled: true });
    delete probe['thickness'];
    const { geo, fields } = built(engine, pick(stage([probe, node('bodytube', 'tube', body)]), row, probe));
    expect(fields['filled']).toBe(false);
    expect(geo.innerProfile?.at(-1)).toBeCloseTo(0.025 - KERNEL_DEFAULTS.nosecone.thickness, 12);
  });

  // No catalog row reaches it: every nose cone row with no wall is filled or states a mass.
  // `SymmetricComponent.loadFromPreset` keeps `thickness` and takes `filled` from the row.
  it("keeps a filled cone's own wall when a row states none", async () => {
    const engine = await loadEngine();
    const row = {
      type: 'nosecone',
      mfr: 'Test',
      partNo: 'HOLLOW',
      desc: '',
      shape: 'ogive',
      length: 0.2,
      outerDiameter: 0.05,
      filled: false,
    } as unknown as Component;
    const own = 0.005;
    const probe = node('nosecone', 'probe', { filled: true, thickness: own });
    const { geo, fields } = built(engine, pick(stage([probe, node('bodytube', 'tube', body)]), row, probe));
    expect(fields['filled']).toBe(false);
    expect(geo.innerProfile?.at(-1)).toBeCloseTo(0.025 - own, 12);
  });

  // `RadiusRingComponent.loadFromPreset` keeps the bore when the row states none.
  it('keeps the bore of a ring picked over with a row that states none', async () => {
    const engine = await loadEngine();
    const row = {
      type: 'centeringring',
      mfr: 'Test',
      partNo: 'OPEN',
      desc: '',
      length: 0.005,
      outerDiameter: 0.06,
    } as unknown as Component;
    for (const kept of [0.01, 0.04]) {
      const probe = node('centeringring', 'probe', { innerRadius: kept, innerRadiusAuto: false });
      const { geo, info } = built(engine, pick(stage([node('bodytube', 'tube', body, [probe])]), row, probe));
      expect(geo.outerRadius, `kept ${kept}`).toBeCloseTo(0.03, 12);
      // A bore wider than the new ring leaves no material, as desktop's kept field does.
      if (kept < 0.03) expect(geo.innerRadius).toBeCloseTo(kept, 12);
      else expect(info['mass'], `kept ${kept}`).toBeCloseTo(0, 12);
    }
  });
});
