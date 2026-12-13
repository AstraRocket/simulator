import { describe, it, expect } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { presetMatcher } from '../../scripts/lib/presetMatch.mjs';

type Preset = {
  type: string;
  makers: string[];
  partNo: string;
  digest: string;
  desc: string;
  geometry: Record<string, string>;
  mass?: number | null;
};
type Row = { type: string; mfr: string; partNo: string; desc: string; outerDiameter?: number; length?: number };

const match = presetMatcher as (presets: Preset[]) => {
  holds: (row: Row) => boolean;
  presetFor: (row: Row) => Preset | undefined;
};

const tube = (digest: string, more: Partial<Preset> = {}): Preset => ({
  type: 'bodytube',
  makers: ['LOC Precision', 'LOC/Precision'],
  partNo: 'BT-3.00 ',
  digest,
  desc: 'Body tube',
  geometry: { OuterDiameter: '0.0787', Length: '0.762' },
  ...more,
});
const row = (more: Partial<Row> = {}): Row => ({
  type: 'bodytube',
  mfr: 'LOC/Precision',
  partNo: 'BT-3.00',
  desc: 'Body tube',
  outerDiameter: 0.0787,
  length: 0.762,
  ...more,
});

const digestsFor = (presets: Preset[], rows: Row[]) => {
  const { presetFor } = match(presets);
  return rows.map((r) => presetFor(r)?.digest);
};

describe('matching a catalog row to its desktop preset', () => {
  it('takes the preset whose description matches over a nearer size', () => {
    const presets = [
      tube('a', { desc: 'Long tube' }),
      tube('b', { geometry: { OuterDiameter: '0.0787', Length: '0.8' } }),
    ];
    expect(digestsFor(presets, [row()])).toEqual(['b']);
  });

  it('gives tied presets the same rows in either input order', () => {
    const light = tube('f00', { mass: 0.1 });
    const heavy = tube('0ff', { mass: 0.2 });
    const rows = [row(), row()];
    expect(digestsFor([light, heavy], rows)).toEqual(['f00', '0ff']);
    expect(digestsFor([heavy, light], rows)).toEqual(['f00', '0ff']);
  });

  it('refuses presets that differ only in digest', () => {
    expect(() => digestsFor([tube('a'), tube('b')], [row()])).toThrow(/differ only in digest/);
    expect(() => digestsFor([tube('b'), tube('a')], [row()])).toThrow(/differ only in digest/);
  });

  it('takes either of two identical presets, as they carry one digest', () => {
    expect(digestsFor([tube('a'), tube('a')], [row()])).toEqual(['a']);
  });
});
