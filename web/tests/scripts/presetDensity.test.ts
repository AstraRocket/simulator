import { describe, it, expect } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { densityDifferences } from '../../scripts/lib/presetDensity.mjs';

type Preset = Record<string, unknown> & { digest: string };
type Row = Record<string, unknown>;

const compare = densityDifferences as (
  rows: Row[],
  presets: Preset[],
  densityOf: (type: string, name: string) => number | undefined,
) => { differences: string[]; standIns: number };

const builtIn = (type: string, name: string) => (type === 'SURFACE' && name === 'Ripstop nylon' ? 0.067 : undefined);

const streamer = (digest: string, desc: string, material: string, density: number): Preset => ({
  type: 'streamer',
  makers: ['FlisKits'],
  partNo: 'STD-440',
  digest,
  desc,
  geometry: { Length: '1', Width: '0.1' },
  mass: null,
  material,
  density,
});
const row = (desc: string, material: string, materialDensity: number): Row => ({
  type: 'streamer',
  mfr: 'FlisKits',
  partNo: 'STD-440',
  desc,
  stripLength: 1,
  stripWidth: 0.1,
  material,
  materialDensity,
});

describe("comparing the catalog's material densities with desktop's", () => {
  it('lists a density desktop gives otherwise', () => {
    const { differences } = compare([row('Mylar', 'Mylar', 0.5)], [streamer('d1', 'Mylar', 'Mylar', 0.05)], builtIn);
    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatch(/streamer FlisKits STD-440 \(d1\): catalog Mylar 0\.5, desktop Mylar 0\.05/);
  });

  it('counts the nearest built-in taken for a weightless material without listing it', () => {
    const presets = [streamer('d1', 'Nylon', 'Rip stop nylon', 0)];
    const result = compare([row('Nylon', 'Ripstop nylon', 0.067)], presets, builtIn);
    expect(result).toEqual({ differences: [], standIns: 1 });
  });

  it('compares each row with the preset of its description', () => {
    const presets = [streamer('mylar', 'Mylar', 'Mylar', 0.05), streamer('paper', 'Paper', 'Paper', 0.09)];
    const rows = [row('Paper', 'Paper', 0.09), row('Mylar', 'Mylar', 0.05)];
    expect(compare(rows, presets, builtIn).differences).toEqual([]);
  });

  it('skips a density a stated mass set', () => {
    const preset = { ...streamer('t', 'Tube', 'Paper', 900), type: 'bodytube', mass: 0.01 };
    const tubeRow = { ...row('Tube', 'Paper', 700), type: 'bodytube' };
    expect(compare([tubeRow], [preset], builtIn).differences).toEqual([]);
  });
});
