import { describe, it, expect } from 'vitest';
import { readData } from '../../testing/dataDir';
import { KERNEL_DEFAULTS } from '../../../src/tree/kernelDefaults';
import {
  boreClears,
  materialFamilies,
  materialFamily,
  noseShapes,
  describeNotes,
  emptyQuery,
  fitRuleFor,
  fitScore,
  manufacturers,
  parachuteCdA,
  queryComponents,
  queryIsEmpty,
  type ComponentQuery,
  type FitContext,
  type SortKey,
} from '../../../src/services/parts/componentFilter';
import {
  isComponentRow,
  type BodyTubeComponent,
  type Component,
  type ParachuteComponent,
  type TubeComponent,
} from '../../../src/services/parts/componentDb';
const catalog: Component[] = readData<{ components: unknown[] }>('components.generated.json').components.filter(
  isComponentRow,
);

const ofType = <T extends Component['type']>(t: T) =>
  catalog.filter((p): p is Extract<Component, { type: T }> => p.type === t);

const byPartNo = (pn: string) => {
  const hit = catalog.find((p) => p.partNo === pn);
  if (!hit) throw new Error(`catalog no longer has ${pn}; pick another anchor`);
  return hit;
};

const q = (over: Partial<ComponentQuery> = {}): ComponentQuery => ({ ...emptyQuery, ...over });

describe('the catalog this file is anchored to', () => {
  it('still has rows of every type', () => {
    expect(catalog.length).toBeGreaterThan(2000);
    for (const t of ['bodytube', 'nosecone', 'centeringring', 'tubecoupler', 'parachute', 'bulkhead'] as const)
      expect(ofType(t).length).toBeGreaterThan(50);
  });
});

describe('describeNotes', () => {
  it('drops what the columns already say and keeps what only the prose has', () => {
    const cases: [partNo: string, desc: string, notes: string][] = [
      ['BT_1.15_12_MMT', 'Blue Tube, 1.15"/29mm, MMT, 12" len', 'Blue Tube · MMT'],
      ['CR-38/29', 'Centering ring, plywood, 29mm to 38mm, .25"', 'plywood'],
      ['CHUTE12-N', 'Parachute, nylon, 12 in., 6 lines, PN CHUTE12-N', 'nylon · 6 lines'],
      [
        'BMS50V2C',
        'Nose cone, balsa, BT50, ogive, 3.0" long, V2 nose cone, PN BMS50V2C',
        'balsa · BT50 · V2 nose cone',
      ],
      ['PS-2.1', 'Body tube, phenolic, 2.1, piston, 2.0"', 'phenolic · piston'],
    ];
    for (const [partNo, desc, notes] of cases) {
      const p = byPartNo(partNo);
      expect(p.desc, `${partNo} description changed upstream`).toBe(desc);
      expect(describeNotes(p), partNo).toBe(notes);
    }
  });

  it('drops a part number however the description punctuates it', () => {
    const p = byPartNo('CHUTE12-N');
    expect(describeNotes({ ...p, desc: 'nylon, PN CHUTE-12-N' })).toBe('nylon');
    expect(describeNotes({ ...p, desc: 'nylon, PN CHUTE12N' })).toBe('nylon');
  });

  it('drops a part number spread across the field two different ways', () => {
    const p = byPartNo('BNC-20R, 70240');
    expect(describeNotes(p)).not.toContain('PN');
    expect(describeNotes({ ...p, partNo: '30400, 30408', desc: 'paper, PN 30400/30408' })).toBe('paper');
  });

  it('keeps a PN that names an identifier the part-number column does not carry', () => {
    const p = byPartNo('BNC-20J');
    expect(p.desc).toContain('PN BNC-20L');
    expect(describeNotes(p)).toContain('PN BNC-20L');
  });

  it('does not mistake a unit hiding inside a word for a measurement', () => {
    expect(describeNotes({ ...byPartNo('BT_1.15_12_MMT'), desc: 'MMT' } as BodyTubeComponent)).toBe('MMT');
    expect(describeNotes({ ...byPartNo('CHUTE12-N'), desc: '6 lines' })).toBe('6 lines');
  });

  it('drops a stated Cd the Cd column already shows', () => {
    const hex = byPartNo('HX-009');
    expect(hex.desc, 'HX-009 description changed upstream').toBe('Hexagonal Parachute [Cd .75 (.3895 oz) 1.94 in^3]');
    expect(describeNotes(hex)).toBe('Hexagonal Parachute [(.3895 oz) 1.94 in^3]');
    expect(describeNotes(byPartNo('CFC-012-N'))).toBe('Elliptical Parachute [(1.3 oz) 7.4 in^3]');
  });

  it('keeps a stated Cd that disagrees with the Cd column', () => {
    const hex = byPartNo('HX-009') as ParachuteComponent;
    expect(describeNotes({ ...hex, cd: 0.8 })).toBe(hex.desc);
    expect(describeNotes({ ...hex, cd: null })).toBe(hex.desc);
  });

  it('leaves a row with nothing but measurements empty rather than repeating them', () => {
    expect(describeNotes({ ...byPartNo('PS-2.1'), desc: 'Body tube, 2.0", 24" len' } as BodyTubeComponent)).toBe('');
  });
});

describe('fitRuleFor', () => {
  const fit: FitContext = { parentInner: 0.0515, foreMatch: 0.0546, aftMatch: 0.0663 };

  it('measures the parts that live inside an airframe against its bore', () => {
    for (const t of ['tubecoupler', 'centeringring', 'bulkhead'] as const)
      expect(fitRuleFor(t, fit)).toEqual({ kind: 'inside', target: 0.0515 });
  });

  it('matches the parts that ARE the airframe at the ends their rows state', () => {
    for (const t of ['bodytube', 'transition'] as const)
      expect(fitRuleFor(t, fit)).toEqual({ kind: 'ends', fore: 0.0546, aft: 0.0663 });
    expect(fitRuleFor('nosecone', fit)).toEqual({ kind: 'ends', fore: null, aft: 0.0663 });
    expect(fitRuleFor('nosecone', { foreMatch: 0.0546 })).toBeNull();
  });

  it('abstains rather than guessing', () => {
    expect(fitRuleFor('tubecoupler', undefined)).toBeNull();
    expect(fitRuleFor('bodytube', { parentInner: 0.0515 })).toBeNull();
    expect(fitRuleFor('parachute', fit)).toBeNull();
  });
});

describe('fitScore', () => {
  const inside = { kind: 'inside' as const, target: 0.0515112 };
  const tube = (od: number) => ({ ...byPartNo('PS-2.1'), outerDiameter: od }) as BodyTubeComponent;

  it('scores a snug fit best and rejects one that rattles', () => {
    expect(fitScore(tube(0.0515112), inside)).toBeCloseTo(0, 6);
    expect(fitScore(tube(0.0508), inside)!).toBeCloseTo(0.0007112, 6);
    expect(fitScore(tube(0.048), inside)).toBeNull();
  });

  it('allows a hair over the bore but not a real interference', () => {
    expect(fitScore(tube(0.0515412), inside)).not.toBeNull();
    expect(fitScore(tube(0.053), inside)).toBeNull();
  });

  it("matches an end within desktop's band, max(0.05 d, 1 mm), strictly inside", () => {
    // Desktop's ComponentPresetRowFilter(double, int): epsilon = max(0.05 * d, 0.001).
    const d = 0.0546608;
    const eps = Math.max(0.05 * d, 0.001);
    const match = { kind: 'ends' as const, fore: d, aft: null };
    expect(fitScore(tube(d), match)).toBeCloseTo(0, 9);
    expect(fitScore(tube(d - 0.5 * eps), match)!).toBeCloseTo(0.5 * eps, 9);
    expect(fitScore(tube(d + 0.99 * eps), match)).not.toBeNull();
    expect(fitScore(tube(d + 1.01 * eps), match)).toBeNull();
    expect(fitScore(tube(d - 1.01 * eps), match)).toBeNull();
    expect(fitScore(tube(d), { kind: 'ends', fore: d, aft: d + 2 * eps })).toBeNull();
  });

  it('never scores a parachute, which has no outer diameter to measure', () => {
    expect(fitScore(byPartNo('CHUTE12-N'), inside)).toBeNull();
  });
});

describe('boreClears', () => {
  const ring = (id: number | null) => ({ ...byPartNo('CR-38/29'), innerDiameter: id }) as TubeComponent;

  it('rejects a centering ring whose bore is too small for what it centers', () => {
    expect(boreClears(ring(0.0324866), { mountOuter: 0.0418846 })).toBe(false);
    expect(boreClears(ring(0.0418846), { mountOuter: 0.0418846 })).toBe(true);
    expect(boreClears(ring(0.0408846), { mountOuter: 0.0418846 })).toBe(false);
  });

  it('rejects a bore far wider than the mount, which centers nothing', () => {
    expect(boreClears(ring(0.0418846), { mountOuter: 0.0294 })).toBe(false);
  });

  it('says nothing about types that do not ring anything, or when there is no child', () => {
    expect(boreClears(byPartNo('PS-2.1'), { mountOuter: 0.0418846 })).toBe(true);
    expect(boreClears(ring(0.0324866), {})).toBe(true);
  });
});

describe('queryComponents', () => {
  const tubes = ofType('bodytube');
  const couplers = ofType('tubecoupler');

  it("hides the library's legacy parts until they are asked for", () => {
    const legacy = tubes.filter((p) => p.legacy);
    expect(legacy.length).toBeGreaterThan(0);
    const shown = queryComponents(tubes, q(), 'bodytube');
    expect(shown.length).toBe(tubes.length - legacy.length);
    expect(shown.some((r) => r.part.legacy)).toBe(false);
    expect(queryComponents(tubes, q({ showLegacy: true }), 'bodytube').length).toBe(tubes.length);
  });

  it('narrows 237 couplers to the handful that fit a real bore', () => {
    const fit: FitContext = { parentInner: 0.0515112 };
    const all = queryComponents(couplers, q({ showLegacy: true }), 'tubecoupler', fit);
    const fits = queryComponents(couplers, q({ fitsOnly: true }), 'tubecoupler', fit);
    expect(all.length).toBe(couplers.length);
    expect(fits.length).toBeGreaterThan(0);
    expect(fits.length).toBeLessThan(12);
    for (const r of fits) expect(r.fit).not.toBeNull();
    expect(fits.map((r) => r.fit!)).toEqual([...fits.map((r) => r.fit!)].sort((a, b) => a - b));
  });

  it('puts the fitting parts first without hiding the rest', () => {
    const ranked = queryComponents(couplers, q({ showLegacy: true }), 'tubecoupler', { parentInner: 0.0515112 });
    expect(ranked.length).toBe(couplers.length);
    expect(ranked[0]!.fit).not.toBeNull();
    expect(ranked.at(-1)!.fit).toBeNull();
  });

  it('keeps the rows with no score last even when the sort is reversed', () => {
    const desc = queryComponents(couplers, q({ dir: -1 }), 'tubecoupler', { parentInner: 0.0515112 });
    expect(desc[0]!.fit).not.toBeNull();
    expect(desc.at(-1)!.fit).toBeNull();
  });

  it('ANDs free-text terms across manufacturer, part number and description', () => {
    const hits = queryComponents(tubes, q({ text: 'blue tube mmt' }), 'bodytube');
    expect(hits.length).toBeGreaterThan(0);
    for (const { part } of hits) {
      const hay = `${part.mfr} ${part.partNo} ${part.desc}`.toLowerCase();
      for (const term of ['blue', 'tube', 'mmt']) expect(hay).toContain(term);
    }
  });

  it('filters by manufacturer exactly', () => {
    const hits = queryComponents(tubes, q({ mfr: 'Estes' }), 'bodytube');
    expect(hits.length).toBeGreaterThan(0);
    expect(new Set(hits.map((r) => r.part.mfr))).toEqual(new Set(['Estes']));
  });

  it('filters by outer-diameter bounds, inclusive', () => {
    const hits = queryComponents(tubes, q({ odMin: 0.05, odMax: 0.06 }), 'bodytube');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThan(tubes.length);
    for (const { part } of hits) {
      expect(part.outerDiameter).toBeGreaterThanOrEqual(0.05);
      expect(part.outerDiameter).toBeLessThanOrEqual(0.06);
    }
  });

  it('sorts by each dimension, both ways', () => {
    for (const key of ['od', 'id', 'length'] as const) {
      const up = queryComponents(tubes, q({ sort: key }), 'bodytube').map((r) =>
        key === 'od' ? r.part.outerDiameter : key === 'id' ? r.part.innerDiameter : r.part.length,
      );
      const down = queryComponents(tubes, q({ sort: key, dir: -1 }), 'bodytube').map((r) =>
        key === 'od' ? r.part.outerDiameter : key === 'id' ? r.part.innerDiameter : r.part.length,
      );
      const nums = (xs: (number | null)[]) => xs.filter((x): x is number => x != null);
      expect(nums(up), key).toEqual([...nums(up)].sort((a, b) => a - b));
      expect(nums(down), key).toEqual([...nums(down)].sort((a, b) => b - a));
    }
  });

  it('sorts by manufacturer and part number as text', () => {
    const mfrs = queryComponents(tubes, q({ sort: 'mfr' }), 'bodytube').map((r) => r.part.mfr.toLowerCase());
    expect(mfrs).toEqual([...mfrs].sort((a, b) => a.localeCompare(b)));
  });

  it('returns every match, leaving any capping to the caller', () => {
    expect(queryComponents(tubes, q({ showLegacy: true }), 'bodytube').length).toBe(tubes.length);
    expect(tubes.length).toBeGreaterThan(300);
  });
});

describe('materialFamily', () => {
  it('files every material in the shipped catalog, with nothing left over', () => {
    const unmatched = catalog.filter((p) => 'material' in p && p.material && materialFamily(p) === null);
    expect(unmatched.map((p) => ('material' in p ? p.material : ''))).toEqual([]);
  });

  it('collapses the near-duplicate names that made a raw-name filter useless', () => {
    const tubes = ofType('bodytube');
    const raw = new Set(tubes.map((p) => p.material));
    expect(raw.size).toBeGreaterThan(30);
    expect(materialFamilies(tubes).length).toBeLessThan(10);
  });

  it('reads the family from the material, not from the leading word', () => {
    // Rule order matters: both composites contain "fiber"; glassed phenolic is phenolic.
    const of = (name: string) => materialFamily({ ...byPartNo('PS-2.1'), material: name } as Component);
    expect(of('Fiberglass, G12, filament wound tube, bulk')).toBe('Fiberglass');
    expect(of('Carbon fiber epoxy composite, filament wound, bulk')).toBe('Carbon fiber');
    expect(of('PML glassed phenolic')).toBe('Phenolic');
    expect(of('Vulcanized Fiber')).toBe('Fiber');
    expect(of('Aircraft plywood (Birch)')).toBe('Plywood');
    expect(of('Birch')).toBe('Birch');
  });

  it('has no family for a part that carries no material', () => {
    expect(materialFamily({ ...byPartNo('CHUTE12-N'), material: undefined } as Component)).toBeNull();
  });
});

describe('the material and shape facets', () => {
  it('filters body tubes by material family', () => {
    const tubes = ofType('bodytube');
    const hits = queryComponents(tubes, q({ material: 'Fiberglass' }), 'bodytube');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThan(tubes.length);
    for (const { part } of hits) expect(materialFamily(part)).toBe('Fiberglass');
  });

  it('filters nose cones by shape', () => {
    const cones = ofType('nosecone');
    const hits = queryComponents(cones, q({ shape: 'ogive' }), 'nosecone');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThan(cones.length);
    for (const { part } of hits) expect(part.shape).toBe('ogive');
  });

  it('offers only the shapes and families this type actually has', () => {
    expect(noseShapes(ofType('nosecone')).length).toBeGreaterThan(1);
    expect(noseShapes(ofType('bodytube'))).toEqual([]);
    const ringFamilies = materialFamilies(ofType('centeringring'));
    const tubeFamilies = materialFamilies(ofType('bodytube'));
    expect(ringFamilies).not.toEqual(tubeFamilies);
    for (const f of ringFamilies)
      expect(queryComponents(ofType('centeringring'), q({ material: f }), 'centeringring').length).toBeGreaterThan(0);
  });

  it('shape narrows nothing on a type that has none', () => {
    expect(queryComponents(ofType('bodytube'), q({ shape: 'ogive' }), 'bodytube')).toEqual([]);
  });

  it('still finds a specific grade by name, which the family hides', () => {
    const g12 = queryComponents(ofType('bodytube'), q({ text: 'g12' }), 'bodytube');
    expect(g12.length).toBeGreaterThan(0);
    for (const { part } of g12) expect(part.material).toContain('G12');
  });
});

describe('sorting by shape and drag coefficient', () => {
  it('sorts nose cones by shape', () => {
    const cones = ofType('nosecone');
    const shapes = queryComponents(cones, q({ sort: 'shape' }), 'nosecone').map((r) => r.part.shape);
    expect(new Set(shapes).size).toBeGreaterThan(1);
    expect(shapes).toEqual([...shapes].sort((a, b) => a.localeCompare(b)));
    const down = queryComponents(cones, q({ sort: 'shape', dir: -1 }), 'nosecone').map((r) => r.part.shape);
    expect(down).toEqual([...down].sort((a, b) => b.localeCompare(a)));
  });

  it('sorts parachutes by drag coefficient, using the default the picker applies', () => {
    const chutes = ofType('parachute');
    const cds = queryComponents(chutes, q({ sort: 'cd' }), 'parachute').map(
      (r) => r.part.cd ?? KERNEL_DEFAULTS.parachute.cd,
    );
    expect(cds).toEqual([...cds].sort((a, b) => a - b));
  });

  it('sorts parachutes by drag area, the Cd times the canopy area', () => {
    const chutes = ofType('parachute');
    const hex = byPartNo('HX-009');
    expect(parachuteCdA(hex)).toBeCloseTo(0.75 * Math.PI * (hex.type === 'parachute' ? hex.diameter / 2 : 0) ** 2, 12);
    const areas = queryComponents(chutes, q({ sort: 'cdA', showLegacy: true }), 'parachute').map((r) =>
      parachuteCdA(r.part),
    );
    expect(areas.every((a) => a != null)).toBe(true);
    expect(areas).toEqual([...areas].sort((a, b) => a! - b!));
  });

  it('sorts by mass and packed size with the rows that list none last, either way', () => {
    const cases: [SortKey, Component['type'], (p: Component) => number | undefined][] = [
      ['mass', 'nosecone', (p) => p.mass],
      ['mass', 'parachute', (p) => p.mass],
      ['packedLength', 'parachute', (p) => (p.type === 'parachute' ? p.packedLength : undefined)],
      ['packedDiameter', 'parachute', (p) => (p.type === 'parachute' ? p.packedDiameter : undefined)],
    ];
    for (const [sort, type, value] of cases)
      for (const dir of [1, -1] as const) {
        const got = queryComponents(ofType(type), q({ sort, dir, showLegacy: true }), type).map((r) => value(r.part));
        const known = got.filter((v): v is number => v != null);
        expect(known.length, `${sort} ${type}`).toBeGreaterThan(10);
        expect(got.slice(0, known.length), `${sort} ${type} ${dir}`).toEqual([...known].sort((a, b) => dir * (a - b)));
        expect(got.slice(known.length).every((v) => v == null)).toBe(true);
      }
  });

  it('sorts by material name, ignoring case', () => {
    const tubes = ofType('bodytube');
    const mats = queryComponents(tubes, q({ sort: 'material', showLegacy: true }), 'bodytube').map((r) =>
      (r.part.material ?? '').toLowerCase(),
    );
    expect(new Set(mats).size).toBeGreaterThan(3);
    expect(mats).toEqual([...mats].sort((a, b) => a.localeCompare(b)));
  });

  it('leaves a shape sort alone on a type that has no shape', () => {
    const tubes = ofType('bodytube');
    expect(queryComponents(tubes, q({ sort: 'shape', showLegacy: true }), 'bodytube').length).toBe(tubes.length);
  });
});

describe("the user's own saved parts", () => {
  const saved = (partNo: string, outerDiameter: number): BodyTubeComponent => ({
    type: 'bodytube',
    mfr: 'Bench',
    partNo,
    desc: '',
    materialDensity: 680,
    outerDiameter,
    innerDiameter: outerDiameter - 0.001,
    length: 0.3,
    id: `custom:bodytube:Bench:${partNo}`,
    custom: true,
    patch: { length: 0.3 },
  });

  it('sorts ahead of the catalog under every column and direction', () => {
    const list: Component[] = [...ofType('bodytube'), saved('mine', 0.05)];
    for (const sort of ['mfr', 'partNo', 'od', 'id', 'length'] as const)
      for (const dir of [1, -1] as const) {
        const first = queryComponents(list, q({ sort, dir }), 'bodytube')[0];
        expect(first?.part.partNo, `${sort} ${dir}`).toBe('mine');
      }
  });

  it('sorts ahead of the catalog under the fit ranking too', () => {
    const fit: FitContext = { foreMatch: 0.0258 };
    const list: Component[] = [...ofType('bodytube'), saved('mine', 0.2)];
    const rows = queryComponents(list, q({ sort: 'fit' }), 'bodytube', fit);
    expect(rows[0]?.part.partNo).toBe('mine');
    expect(rows[1]?.fit).toBeLessThan(rows[0]?.fit ?? Infinity);
  });

  it('still orders saved parts among THEMSELVES by the active column', () => {
    const list: Component[] = [saved('b', 0.05), saved('a', 0.06), ...ofType('bodytube')];
    const up = queryComponents(list, q({ sort: 'partNo' }), 'bodytube');
    expect([up[0]?.part.partNo, up[1]?.part.partNo]).toEqual(['a', 'b']);
    const down = queryComponents(list, q({ sort: 'partNo', dir: -1 }), 'bodytube');
    expect([down[0]?.part.partNo, down[1]?.part.partNo]).toEqual(['b', 'a']);
  });

  it('is filtered like any other row', () => {
    const list: Component[] = [...ofType('bodytube'), saved('mine', 0.05)];
    expect(queryComponents(list, q({ mfr: 'Estes' }), 'bodytube').some((r) => r.part.custom)).toBe(false);
    expect(queryComponents(list, q({ text: 'bench' }), 'bodytube').map((r) => r.part.partNo)).toEqual(['mine']);
  });
});

describe('parachute drag coefficients', () => {
  it('are stated by some makers and left to the default by the rest', () => {
    const chutes = ofType('parachute');
    expect(chutes.length).toBeGreaterThan(100);
    expect(chutes.some((p) => p.cd != null)).toBe(true);
    expect(chutes.some((p) => p.cd == null)).toBe(true);
    for (const p of chutes) if (p.cd != null) expect(p.cd).toBeGreaterThan(0);
  });
});

describe('an inner tube is served by the body tubes', () => {
  it('abstains from a fit rule, because the motor it has to take is not in the tree', () => {
    expect(fitRuleFor('innertube', { parentInner: 0.0515112, foreMatch: 0.0546608 })).toBeNull();
  });

  it('reaches the motor mount tubes the catalog files as body tubes', () => {
    const mmt = queryComponents(ofType('bodytube'), q({ text: 'mmt' }), 'innertube');
    expect(mmt.length).toBeGreaterThan(10);
    for (const { part } of mmt) expect(`${part.partNo} ${part.desc}`.toLowerCase()).toContain('mmt');
  });
});

describe('facets', () => {
  it('lists manufacturers alphabetically, deduplicated', () => {
    const ms = manufacturers(ofType('bodytube'));
    expect(ms.length).toBeGreaterThan(5);
    expect(ms).toEqual([...new Set(ms)]);
    expect(ms).toEqual([...ms].sort((a, b) => a.localeCompare(b)));
  });

  it('knows when nothing is narrowing the list', () => {
    expect(queryIsEmpty(emptyQuery)).toBe(true);
    expect(queryIsEmpty(q({ sort: 'od', dir: -1 }))).toBe(true);
    expect(queryIsEmpty(q({ text: '  ' }))).toBe(true);
    for (const over of [
      { text: 'bt' },
      { mfr: 'Estes' },
      { material: 'Paper' },
      { shape: 'ogive' },
      { odMin: 0.05 },
      { odMax: 0.05 },
      { fitsOnly: true },
    ])
      expect(queryIsEmpty(q(over)), JSON.stringify(over)).toBe(false);
  });
});
