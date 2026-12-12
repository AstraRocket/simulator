// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { importOrk } from '../../../src/services/files/orkFile';
import type { ComponentNode } from '../../../src/engine/types';
import { noteTexts } from '../../testing/importNotes';

const ork = (xml: string): ArrayBuffer => {
  const zipped = zipSync({ 'rocket.ork': strToU8(xml) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
};

const load = (inner: string) =>
  importOrk(
    ork(
      `<?xml version="1.0"?><openrocket version="1.8"><rocket><name>T</name><subcomponents><stage><name>S</name><subcomponents>${inner}</subcomponents></stage></subcomponents></rocket></openrocket>`,
    ),
  );

const flatten = (nodes: ComponentNode[]): ComponentNode[] =>
  nodes.flatMap((n) => [n, ...flatten((n.children ?? []) as ComponentNode[])]);

const part = (res: ReturnType<typeof load>, name: string): ComponentNode => {
  const found = flatten(res.tree.components).find((n) => n['name'] === name);
  if (!found) throw new Error(`no ${name} in the imported tree`);
  return found;
};

const tube = (wall: string, extra = '') =>
  `<bodytube><name>Body</name><length>0.3</length><radius>0.0125</radius><thickness>${wall}</thickness>${extra}</bodytube>`;

const SOLID_NOTE = 'the wall was thicker than the radius, so it was set to the radius and the part is now solid.';

describe('a .ork wall thicker than its radius', () => {
  it('makes the part solid, with a note', () => {
    const res = load(tube('0.02'));
    expect(part(res, 'Body')['thickness']).toBe(0.0125);
    expect(noteTexts(res.notes)).toContain(`Body: ${SOLID_NOTE}`);
  });

  it.each([
    ['innertube', '<outerradius>0.009</outerradius>', 0.009],
    ['tubecoupler', '<outerradius>0.012</outerradius>', 0.012],
    ['engineblock', '<outerradius>0.009</outerradius>', 0.009],
    ['launchlug', '<radius>0.003</radius>', 0.003],
    ['tubefinset', '<radius>0.005</radius>', 0.005],
  ])('makes a %s solid the same way', (type, radius, solid) => {
    const res = load(
      tube(
        '0.0005',
        `<subcomponents><${type}><name>P</name><length>0.05</length>${radius}<thickness>0.02</thickness></${type}></subcomponents>`,
      ),
    );
    expect(part(res, 'P')['thickness']).toBeCloseTo(solid, 12);
    expect(noteTexts(res.notes).filter((t) => t === `P: ${SOLID_NOTE}`)).toHaveLength(1);
  });

  it('holds the wall to an automatic radius once it is resolved', () => {
    const res = load(
      tube(
        '0.0005',
        '<subcomponents><tubecoupler><name>C</name><length>0.05</length><outerradius>auto</outerradius><thickness>0.02</thickness></tubecoupler></subcomponents>',
      ),
    );
    // The body's bore, 12.5 - 0.5 mm.
    expect(part(res, 'C')['outerRadius']).toBeCloseTo(0.012, 12);
    expect(part(res, 'C')['thickness']).toBeCloseTo(0.012, 12);
  });

  it('sizes an automatic disc inside from the solid part, which has no bore', () => {
    const res = load(
      tube(
        '0.0005',
        `<subcomponents><tubecoupler><name>C</name><length>0.05</length><outerradius>0.012</outerradius><thickness>0.02</thickness>
          <subcomponents><bulkhead><name>Plug</name><length>0.002</length><outerradius>auto</outerradius></bulkhead></subcomponents>
        </tubecoupler></subcomponents>`,
      ),
    );
    expect(part(res, 'Plug')['outerRadius']).toBe(0);
  });
});

describe('a .ork wall left as it is', () => {
  it('imports a normal wall unchanged, with no note', () => {
    const res = load(tube('0.0005'));
    expect(part(res, 'Body')['thickness']).toBe(0.0005);
    expect(noteTexts(res.notes).filter((t) => t.includes('the wall was thicker'))).toEqual([]);
  });

  it('keeps a filled body tube filled, with no note', () => {
    const res = load(
      '<bodytube><name>Body</name><length>0.3</length><radius>0.0125</radius><thickness>filled</thickness></bodytube>',
    );
    expect(part(res, 'Body')['filled']).toBe(true);
    expect(noteTexts(res.notes).filter((t) => t.includes('the wall was thicker'))).toEqual([]);
  });

  it('leaves a tube fin wall the set takes from its body tube, which the file does not state', () => {
    const res = load(
      tube(
        '0.003',
        '<subcomponents><tubefinset><name>TF</name><length>0.05</length><radius>0.002</radius></tubefinset></subcomponents>',
      ),
    );
    // The body's wall, held 0.1 mm short of the set's radius by the derivation, not by the import.
    expect(part(res, 'TF')['thickness']).toBeCloseTo(0.0019, 12);
    expect(noteTexts(res.notes).filter((t) => t.includes('the wall was thicker'))).toEqual([]);
  });
});
