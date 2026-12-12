// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import {
  SIZE_RULES,
  settleSizes,
  sizeLimit,
  typedRefusal,
  withSizeNotes,
  type SizeNote,
} from '../../../src/services/design/sizeRules';
import { catalogPatch, syncDerived, updateNode, sizeNotesOf } from '../../../src/services/design/treeEdit';
import { pasteNode } from '../../../src/services/design/clipboard';
import { scalePart, scaleRocket } from '../../../src/services/design/scaleRocket';
import { importOrk } from '../../../src/services/files/orkFile';
import { importRkt } from '../../../src/services/files/rktImport';
import type { Component } from '../../../src/services/parts/componentDb';
import { findNode } from '../../../src/tree/findParts';
import { noteTexts } from '../../testing/importNotes';

const n = (o: object) => o as unknown as ComponentNode;
const design = (...children: object[]): RocketTree =>
  ({ name: 'T', components: [n({ type: 'stage', id: 's', name: 'S', children: children.map(n) })] }) as RocketTree;
const at = (tree: RocketTree, id: string): ComponentNode => findNode(tree, id)!;
const rules = (notes: readonly SizeNote[]) => notes.map((x) => `${x.id}:${x.rule}`);

const body = (extra: object = {}, children: object[] = []) => ({
  type: 'bodytube',
  id: 'body',
  name: 'Body',
  length: 0.3,
  outerRadius: 0.02,
  thickness: 0.001,
  children,
  ...extra,
});
// Automatic: its radius is the body's bore.
const coupler = (extra: object = {}) => ({
  type: 'tubecoupler',
  id: 'cpl',
  name: 'Coupler',
  length: 0.05,
  outerRadiusAuto: true,
  thickness: 0.003,
  position: { method: 'bottom', offset: 0 },
  ...extra,
});

const ork = (inner: string): ArrayBuffer => {
  const xml = `<?xml version="1.0"?><openrocket version="1.8"><rocket><name>T</name><subcomponents><stage><name>S</name><subcomponents>${inner}</subcomponents></stage></subcomponents></rocket></openrocket>`;
  const zipped = zipSync({ 'rocket.ork': strToU8(xml) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
};
const flatten = (nodes: ComponentNode[]): ComponentNode[] =>
  nodes.flatMap((x) => [x, ...flatten((x.children ?? []) as ComponentNode[])]);
const named = (tree: RocketTree, name: string) => flatten(tree.components).find((x) => x['name'] === name)!;

describe('the size rule list', () => {
  it('names every rule once, in the order the cleanup applies them', () => {
    expect(SIZE_RULES.map((r) => r.id)).toEqual([
      'R1',
      'R2',
      'R3',
      'R4',
      'R5',
      'R7',
      'R6',
      'R8',
      'R9',
      'R10',
      'R11',
      'R12',
    ]);
  });

  it('only warns for a ring bore against its mounts and tube fins that collide', () => {
    for (const id of ['R4', 'R10']) {
      const rule = SIZE_RULES.find((r) => r.id === id)!;
      expect([rule.typed, rule.otherwise, rule.settle]).toEqual(['warn', 'warn', undefined]);
    }
  });

  it('returns the same tree, with no notes, when every size holds', () => {
    const tree = syncDerived(design(body({}, [coupler()])));
    expect(settleSizes(tree)).toEqual({ tree, notes: [] });
  });
});

describe('R1: a tube wall is at most its radius', () => {
  it('makes a coupler solid when the body around it shrinks', () => {
    const tree = syncDerived(design(body({}, [coupler()])));
    const next = updateNode(tree, 'body', { outerRadius: 0.003 });
    expect(at(next, 'cpl')['outerRadius']).toBeCloseTo(0.002, 12);
    expect(at(next, 'cpl')['thickness']).toBeCloseTo(0.002, 12);
    expect(rules(sizeNotesOf(next))).toEqual(['cpl:R1']);
  });

  it('writes the radius as the wall when a left-out default wall is past it', () => {
    const tree = syncDerived(
      design(body({}, [coupler({ thickness: undefined, outerRadiusAuto: false, outerRadius: 0.0015 })])),
    );
    expect(at(tree, 'cpl')['thickness']).toBe(0.0015);
    expect(rules(sizeNotesOf(tree))).toEqual(['cpl:R1']);
  });

  it('makes it solid when only the body is scaled', () => {
    const tree = syncDerived(design(body({}, [coupler()])));
    const next = syncDerived(scalePart(tree, 'body', 0.1, false));
    expect(at(next, 'cpl')['thickness']).toBe(at(next, 'cpl')['outerRadius']);
    expect(rules(sizeNotesOf(next))).toEqual(['cpl:R1']);
  });

  it('leaves a whole rocket scaled together as it was', () => {
    const tree = syncDerived(design(body({}, [coupler()])));
    const next = syncDerived(scaleRocket(tree, 0.5));
    expect(at(next, 'cpl')['thickness']).toBeCloseTo(0.0015, 12);
    expect(sizeNotesOf(next)).toEqual([]);
  });

  it('makes a coupler pasted into a narrower body solid', () => {
    const narrow = syncDerived(design(body({ outerRadius: 0.0035 })));
    const pasted = pasteNode(narrow, n(coupler({ id: 'clip' })), 'body')!;
    const copy = at(pasted.tree, pasted.id);
    expect(copy['thickness']).toBe(copy['outerRadius']);
    expect(rules(sizeNotesOf(pasted.tree))).toEqual([`${pasted.id}:R1`]);
  });

  it('makes a coupler solid when a catalog tube with a small bore is picked for its body', () => {
    const tree = syncDerived(design(body({}, [coupler()])));
    const tube = {
      type: 'bodytube',
      mfr: 'M',
      partNo: 'P',
      desc: 'Narrow',
      materialDensity: 700,
      outerDiameter: 0.006,
      innerDiameter: 0.002,
      length: 0.3,
    } as Component;
    const next = updateNode(tree, 'body', catalogPatch(tube, at(tree, 'body')));
    expect(at(next, 'cpl')['outerRadius']).toBeCloseTo(0.001, 12);
    expect(at(next, 'cpl')['thickness']).toBeCloseTo(0.001, 12);
  });

  it('keeps a catalog part with an inner diameter of 0 solid, with no note', () => {
    const tree = syncDerived(design(body({}, [coupler({ outerRadiusAuto: false, outerRadius: 0.01 })])));
    const plug = {
      type: 'tubecoupler',
      mfr: 'M',
      partNo: 'P',
      desc: 'Plug',
      materialDensity: 700,
      outerDiameter: 0.02,
      innerDiameter: 0,
      length: 0.05,
    } as Component;
    const next = updateNode(tree, 'cpl', catalogPatch(plug, at(tree, 'cpl')));
    expect(at(next, 'cpl')['thickness']).toBe(0.01);
    expect(sizeNotesOf(next)).toEqual([]);
  });

  it('leaves a filled body tube wall alone', () => {
    const tree = design(body({ filled: true, thickness: 0.5 }));
    expect(settleSizes(tree).tree).toBe(tree);
  });

  it('makes a part solid when a .ork opens with its wall past the radius, with a note', () => {
    const res = importOrk(
      ork('<bodytube><name>B</name><length>0.3</length><radius>0.01</radius><thickness>0.02</thickness></bodytube>'),
    );
    expect(named(res.tree, 'B')['thickness']).toBe(0.01);
    expect(noteTexts(res.notes)).toContain(
      'B: the wall was thicker than the radius, so it was set to the radius and the part is now solid.',
    );
  });

  it('keeps a RockSim tube with no bore solid', () => {
    const rkt = `<RockSimDocument><FileVersion>4</FileVersion><DesignInformation><RocketDesign><Name>R</Name><StageCount>1</StageCount><Stage3Parts>
      <BodyTube><Name>B</Name><Len>300</Len><OD>20</OD><ID>0</ID><ConstructionType>1</ConstructionType></BodyTube>
      </Stage3Parts></RocketDesign></DesignInformation></RockSimDocument>`;
    const res = importRkt(rkt);
    const b = named(res.tree, 'B');
    expect(b['filled'] === true || b['thickness'] === b['outerRadius']).toBe(true);
    expect(noteTexts(res.notes).join(' ')).not.toMatch(/the wall was thicker/);
  });

  it('refuses a typed wall that leaves less than the least bore, and takes one that leaves it', () => {
    const tube = n(body());
    expect(typedRefusal(tube, 'thickness', 0.02)).toBe('prop.wallLeavesNoBore');
    expect(typedRefusal(tube, 'thickness', 0.0199)).toBeNull();
    expect(sizeLimit(tube, 'thickness')).toEqual({ max: 0.02 });
  });
});

describe('R2: a nose cone or transition wall is at most its widest end', () => {
  it('clamps the wall of a transition whose ends shrink', () => {
    const tree = design({
      type: 'transition',
      id: 't',
      length: 0.1,
      foreRadius: 0.01,
      aftRadius: 0.02,
      thickness: 0.005,
    });
    const next = updateNode(tree, 't', { foreRadius: 0.002, aftRadius: 0.003 });
    expect(at(next, 't')['thickness']).toBe(0.003);
    expect(rules(sizeNotesOf(next))).toEqual(['t:R2']);
  });

  it('leaves a filled nose cone alone and limits the typed wall to its base radius', () => {
    const nose = { type: 'nosecone', id: 'nose', length: 0.1, aftRadius: 0.01, thickness: 0.05, filled: true };
    const tree = design(nose);
    expect(settleSizes(tree).tree).toBe(tree);
    expect(sizeLimit(n(nose), 'thickness')).toEqual({ max: 0.01 });
  });
});

describe('R3: a ring outer radius is at least its bore', () => {
  const ring = (extra: object) => ({
    type: 'centeringring',
    id: 'ring',
    length: 0.002,
    position: { method: 'top', offset: 0 },
    ...extra,
  });

  it('raises a fixed outer radius to the bore', () => {
    const tree = design(body({}, [ring({ outerRadius: 0.01, innerRadius: 0.015 })]));
    const out = settleSizes(tree);
    expect(at(out.tree, 'ring')).toMatchObject({ outerRadius: 0.015, innerRadius: 0.015 });
  });

  it('shrinks the bore to an automatic outer radius, which stays automatic', () => {
    const tree = syncDerived(design(body({}, [ring({ outerRadiusAuto: true, innerRadius: 0.01 })])));
    const next = updateNode(tree, 'body', { outerRadius: 0.008 });
    expect(at(next, 'ring')).toMatchObject({ outerRadiusAuto: true, innerRadius: 0.007, outerRadius: 0.007 });
    expect(rules(sizeNotesOf(next))).toEqual(['ring:R3']);
    expect(sizeNotesOf(next)[0]!.key).toBe('sizeNote.ringBore');
  });

  it('gives the panel the bore as the outer floor and the outer radius as the bore ceiling', () => {
    const r = n(ring({ outerRadius: 0.02, innerRadius: 0.01 }));
    expect(sizeLimit(r, 'outerRadius')).toEqual({ min: 0.01 });
    expect(sizeLimit(r, 'innerRadius')).toEqual({ max: 0.02 });
  });
});

describe('R5: rail button parts fit, settled in factory order', () => {
  it('settles the parts and writes them back', () => {
    const tree = design(
      body({}, [
        {
          type: 'railbutton',
          id: 'rb',
          outerDiameter: 0.006,
          innerDiameter: 0.008,
          height: 0.01,
          baseHeight: 0.009,
          flangeHeight: 0.002,
        },
      ]),
    );
    const out = settleSizes(tree);
    expect(at(out.tree, 'rb')).toMatchObject({ innerDiameter: 0.006, height: 0.01, baseHeight: 0.009 });
    expect(at(out.tree, 'rb')['flangeHeight']).toBeCloseTo(0.001, 15);
    expect(rules(out.notes)).toEqual(['rb:R5']);
  });

  it('bounds each typed part by the others', () => {
    const rb = n({
      type: 'railbutton',
      outerDiameter: 0.01,
      innerDiameter: 0.004,
      height: 0.01,
      baseHeight: 0.002,
      flangeHeight: 0.003,
    });
    expect(sizeLimit(rb, 'innerDiameter')).toEqual({ max: 0.01 });
    expect(sizeLimit(rb, 'height')).toEqual({ min: 0.005 });
    expect(sizeLimit(rb, 'baseHeight')).toEqual({ max: 0.007 });
  });
});

describe('R6 to R8: shoulders', () => {
  const nose = (extra: object) => ({
    type: 'nosecone',
    id: 'nose',
    length: 0.1,
    aftRadius: 0.02,
    thickness: 0.002,
    ...extra,
  });

  it('holds a shoulder to its end when the end shrinks, automatic end included', () => {
    const tree = design({
      type: 'transition',
      id: 't',
      length: 0.05,
      foreRadiusAuto: true,
      aftRadius: 0.02,
      thickness: 0.001,
      foreShoulderLength: 0.02,
      foreShoulderRadius: 0.018,
      foreShoulderThickness: 0.001,
    });
    const synced = syncDerived(tree);
    // A lone transition's automatic fore end is the kernel's 25 mm.
    expect(at(synced, 't')['foreShoulderRadius']).toBe(0.018);
    const shrunk = syncDerived(design(body({ outerRadius: 0.01 }), at(synced, 't')));
    expect(at(shrunk, 't')['foreShoulderRadius']).toBeCloseTo(0.01, 12);
    expect(rules(sizeNotesOf(shrunk))).toContain('t:R6');
  });

  it('seeds a 0 shoulder radius beside a length as the kernel does, so a file cannot keep it', () => {
    const out = settleSizes(design(nose({ shoulderLength: 0.03, shoulderRadius: 0, shoulderThickness: 0.002 })));
    // 25 mm less the 2 mm wall, held to the 20 mm base.
    expect(at(out.tree, 'nose')['shoulderRadius']).toBe(0.02);
    expect(rules(out.notes)).toEqual(['nose:R7']);
  });

  it('seeds a .ork shoulder stored as 0', () => {
    const res = importOrk(
      ork(
        '<nosecone><name>N</name><length>0.1</length><aftradius>0.03</aftradius><thickness>0.002</thickness><aftshoulderradius>0</aftshoulderradius><aftshoulderlength>0.03</aftshoulderlength><aftshoulderthickness>0.002</aftshoulderthickness></nosecone>',
      ),
    );
    expect(named(res.tree, 'N')['shoulderRadius']).toBeCloseTo(0.023, 12);
  });

  it('refuses a typed 0 shoulder diameter beside a length', () => {
    const node = n(nose({ shoulderLength: 0.03, shoulderRadius: 0.01 }));
    expect(typedRefusal(node, 'shoulderRadius', 0)).toBe('prop.shoulderNeedsDiameter');
    expect(typedRefusal(n(nose({})), 'shoulderRadius', 0)).toBeNull();
  });

  it('holds a shoulder wall to the shoulder radius', () => {
    const tree = design(nose({ shoulderLength: 0.03, shoulderRadius: 0.015, shoulderThickness: 0.002 }));
    const next = updateNode(tree, 'nose', { shoulderRadius: 0.001 });
    expect(at(next, 'nose')['shoulderThickness']).toBe(0.001);
    expect(rules(sizeNotesOf(next))).toEqual(['nose:R8']);
    expect(sizeLimit(at(tree, 'nose'), 'shoulderThickness')).toEqual({ max: 0.015 });
  });

  it('leaves a shoulder with no length alone: there is no shoulder to fit', () => {
    const stored = { shoulderRadius: 0.03, shoulderThickness: 0.04 };
    const out = settleSizes(design(nose(stored)));
    expect(at(out.tree, 'nose')).toMatchObject(stored);
    expect(out.notes).toEqual([]);
  });
});

describe('a catalog part the cleanup resizes', () => {
  it('drops its catalog link, since it no longer matches the row', () => {
    const tree = design(body({ preset: { manufacturer: 'M', partNo: 'P' }, thickness: 0.03 }));
    expect(at(settleSizes(tree).tree, 'body')['preset']).toBeUndefined();
  });

  it('keeps the link on a catalog part the cleanup leaves alone', () => {
    const preset = { manufacturer: 'M', partNo: 'P' };
    expect(at(settleSizes(design(body({ preset }))).tree, 'body')['preset']).toEqual(preset);
  });
});

describe('R9: a fin tab is at most the body radius at both its ends', () => {
  const fin = {
    type: 'trapezoidfinset',
    id: 'fins',
    finCount: 3,
    rootChord: 0.05,
    tipChord: 0.03,
    sweep: 0.02,
    height: 0.04,
    thickness: 0.003,
    tabHeight: 0.015,
    tabLength: 0.02,
    tabOffset: 0,
    tabOffsetMethod: 'middle',
    position: { method: 'bottom', offset: 0 },
  };

  it('makes the tab shallower when the body shrinks', () => {
    const tree = syncDerived(design(body({}, [fin])));
    expect(at(tree, 'fins')['tabHeight']).toBe(0.015);
    const next = updateNode(tree, 'body', { outerRadius: 0.01 });
    expect(at(next, 'fins')['tabHeight']).toBe(0.01);
    expect(rules(sizeNotesOf(next))).toEqual(['fins:R9']);
  });

  it('reads the limit only with the design', () => {
    const tree = design(body({}, [fin]));
    expect(sizeLimit(at(tree, 'fins'), 'tabHeight')).toEqual({});
    expect(sizeLimit(at(tree, 'fins'), 'tabHeight', { tree, parent: at(tree, 'body') })).toEqual({ max: 0.02 });
  });
});

describe('R11 and R12: ranges', () => {
  it('holds a Haack parameter to 1/3 and every other shape to 1', () => {
    const tree = design(
      { type: 'nosecone', id: 'h', length: 0.1, aftRadius: 0.02, shape: 'haack', shapeParameter: 0.6 },
      {
        type: 'transition',
        id: 'p',
        length: 0.1,
        foreRadius: 0.02,
        aftRadius: 0.02,
        shape: 'power',
        shapeParameter: 1.5,
      },
    );
    const out = settleSizes(tree);
    expect(at(out.tree, 'h')['shapeParameter']).toBeCloseTo(1 / 3, 15);
    expect(at(out.tree, 'p')['shapeParameter']).toBe(1);
  });

  it('holds a .ork Haack parameter past LV-Haack to 1/3', () => {
    const res = importOrk(
      ork(
        '<nosecone><name>N</name><length>0.1</length><aftradius>0.02</aftradius><shape>haack</shape><shapeparameter>0.9</shapeparameter></nosecone>',
      ),
    );
    expect(named(res.tree, 'N')['shapeParameter']).toBeCloseTo(1 / 3, 15);
  });

  it('holds counts, cant and tab offset in range', () => {
    const tree = design(
      body({}, [
        {
          type: 'trapezoidfinset',
          id: 'f',
          finCount: 12,
          cant: 1,
          rootChord: 0.05,
          tabOffset: 0.2,
          position: { method: 'bottom', offset: 0 },
        },
        { type: 'parachute', id: 'c', lineCount: 5000 },
        { type: 'launchlug', id: 'l', instanceCount: 2.6, outerRadius: 0.005, thickness: 0.001 },
      ]),
    );
    const out = settleSizes(tree);
    expect(at(out.tree, 'f')).toMatchObject({ finCount: 8, tabOffset: 0.05 });
    expect(at(out.tree, 'f')['cant']).toBeCloseTo((15 * Math.PI) / 180, 15);
    expect(at(out.tree, 'c')['lineCount']).toBe(1024);
    expect(at(out.tree, 'l')['instanceCount']).toBe(3);
  });

  it('raises a count of 0 that is needed to the least allowed', () => {
    const tree = design(body({}, [{ type: 'trapezoidfinset', id: 'f', finCount: 0, rootChord: 0.05 }]));
    expect(at(settleSizes(tree).tree, 'f')['finCount']).toBe(1);
  });
});

describe('the notes', () => {
  it('keeps notes still shown and replaces one for the same part and rule', () => {
    const a = { id: 'a', rule: 'R1', key: 'sizeNote.tubeWall', values: { part: 'A' } } as SizeNote;
    const b = { id: 'b', rule: 'R1', key: 'sizeNote.tubeWall', values: { part: 'B' } } as SizeNote;
    expect(withSizeNotes([a, b], [{ ...a }])).toEqual([b, a]);
    expect(withSizeNotes([a], [])).toEqual([a]);
  });
});

describe('a fairing with the older single shape', () => {
  const withFairing = (fairing: Record<string, unknown>): RocketTree => ({
    name: 'r',
    components: [
      {
        type: 'stage',
        id: 's',
        children: [
          {
            type: 'bodytube',
            id: 'bt',
            length: 0.3,
            outerRadius: 0.02,
            thickness: 0.001,
            children: [{ type: 'fairing', id: 'f', name: 'Shroud', ...fairing } as ComponentNode],
          },
        ],
      },
    ],
  });

  it('is cleaned to its two ends, with no note', () => {
    const { tree, notes } = settleSizes(withFairing({ fairingShape: 'box', fairingAftShape: 'streamlined' }));
    const f = findNode(tree, 'f')!;
    expect(f['fairingShape']).toBeUndefined();
    expect([f['fairingForeShape'], f['fairingAftShape']]).toEqual(['box', 'streamlined']);
    expect(notes).toEqual([]);
  });

  it('leaves a fairing that names its own ends as it is', () => {
    const tree = withFairing({ fairingForeShape: 'box', fairingAftShape: 'halfround' });
    expect(settleSizes(tree).tree).toBe(tree);
  });

  it('is cleaned when a file opens', () => {
    const res = importOrk(
      ork(
        '<bodytube><name>B</name><length>0.3</length><radius>0.02</radius><thickness>0.001</thickness><subcomponents><fairing><name>Shroud</name><length>0.08</length><width>0.02</width><height>0.02</height><fairingshape>streamlined</fairingshape></fairing></subcomponents></bodytube>',
      ),
    );
    const f = named(res.tree, 'Shroud');
    expect(f['fairingShape']).toBeUndefined();
    expect([f['fairingForeShape'], f['fairingAftShape']]).toEqual(['streamlined', 'streamlined']);
  });
});
