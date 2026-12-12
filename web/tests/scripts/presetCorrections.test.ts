import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { PRESET_CORRECTIONS, applyPresetCorrections } from '../../scripts/lib/presetCorrections.mjs';
import { engineJavaDir } from '../../scripts/lib/engineCheckouts.mjs';
import { RECOVERY_DENSITY_RANGE } from '../../src/services/design/recoveryDensity';

type Row = Record<string, unknown>;
type Correction = { mfr: string; partNo: string; field: string; from: number; to: number | undefined };

/** The copy desktop loads, from the build `npm run openrocket:build` makes; absent without one. */
const JAVA = engineJavaDir();
const QUEST_LEGACY = JAVA
  ? join(JAVA, '.openrocket-build/core/build/resources/main/datafiles/components/internal/Quest-legacy.orc')
  : '';

const streamer = (partNo: string, materialDensity: number): Row => ({
  type: 'streamer',
  mfr: 'FlisKits',
  partNo,
  material: 'Paper',
  materialDensity,
});

const one = [{ type: 'streamer', mfr: 'FlisKits', partNo: 'STD-660', field: 'materialDensity', from: 90, to: 0.09 }];

describe('corrections to the source parts files', () => {
  it('replaces the value the source holds', () => {
    const rows = [streamer('STD-660', 90), streamer('STD-440', 90)];
    expect(applyPresetCorrections(rows, one)).toBe(1);
    expect(rows.map((r) => r.materialDensity)).toEqual([0.09, 90]);
  });

  it('leaves a row it already corrected, as on a rerun', () => {
    const rows = [streamer('STD-660', 0.09)];
    expect(applyPresetCorrections(rows, one)).toBe(0);
    expect(rows[0]!.materialDensity).toBe(0.09);
  });

  it('refuses when the source no longer holds the value it replaces', () => {
    expect(() => applyPresetCorrections([streamer('STD-660', 0.1)], one)).toThrow(/holds 0\.1, not 90/);
  });

  it('refuses when the part is gone', () => {
    expect(() => applyPresetCorrections([streamer('STD-440', 90)], one)).toThrow(/no such part/);
  });

  it('removes a field whose correction is undefined, and leaves it gone on a rerun', () => {
    const clear = [
      { type: 'tubecoupler', mfr: 'Quest', partNo: '10100', field: 'mass', from: 0.0283495231, to: undefined },
    ];
    const rows: Row[] = [{ type: 'tubecoupler', mfr: 'Quest', partNo: '10100', mass: 0.0283495231 }];
    expect(applyPresetCorrections(rows, clear)).toBe(1);
    expect('mass' in rows[0]!).toBe(false);
    expect(applyPresetCorrections(rows, clear)).toBe(0);
  });

  it('matches every shipped correction to a catalog row holding its corrected value', () => {
    const cat = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/components.generated.json'), 'utf8')) as {
      components: Row[];
    };
    expect(applyPresetCorrections(cat.components)).toBe(0);
    expect(PRESET_CORRECTIONS.length).toBe(20);
  });

  // Each corrected value comes from somewhere other than the table, so a typo in a `to` fails here.
  it('corrects each BMS nose block from its stated inches', () => {
    const cat = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/components.generated.json'), 'utf8')) as {
      components: Row[];
    };
    const bt20 = cat.components.find((r) => r.type === 'bodytube' && r.mfr === 'Estes' && r.partNo === 'BT-20, 30316');
    expect(typeof bt20?.innerDiameter).toBe('number');
    const blocks = (PRESET_CORRECTIONS as Correction[]).filter((c) => c.mfr === 'BalsaMachining');
    expect(blocks).toHaveLength(7);
    for (const c of blocks) {
      // NB20-2 repeats NB10's inches, so it takes BT-20's bore instead.
      const expected = c.partNo === 'NB20-2' ? (bt20!.innerDiameter as number) : c.from * 25.4;
      expect(c.to, c.partNo).toBeCloseTo(expected, 9);
    }
  });

  it.skipIf(!existsSync(QUEST_LEGACY))("corrects the Quest couplers to Quest's own Kraft phenolic", () => {
    const own = readFileSync(QUEST_LEGACY, 'utf8')
      .match(/<Materials>[\s\S]*?<\/Materials>/)![0]
      .match(/<Material\b[^>]*>\s*<Name>Kraft phenolic<\/Name>\s*<Density>([^<]*)<\/Density>/)!;
    const density = Number(own[1]);
    const couplers = (PRESET_CORRECTIONS as Correction[]).filter(
      (c) => c.mfr === 'Quest' && c.field === 'materialDensity',
    );
    expect(couplers).toHaveLength(2);
    for (const c of couplers) expect(c.to! / density, c.partNo).toBeCloseTo(1, 12);
  });

  it('leaves no catalog recovery part outside the design check ranges', () => {
    const cat = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/components.generated.json'), 'utf8')) as {
      components: Row[];
    };
    const outside = (v: unknown, { min, max }: { min: number; max: number }) =>
      typeof v === 'number' && v !== 0 && (v < min || v > max);
    const bad = cat.components
      .filter(
        (r) =>
          ((r.type === 'parachute' || r.type === 'streamer') &&
            outside(r.materialDensity, RECOVERY_DENSITY_RANGE.surface)) ||
          outside(r.lineMaterialDensity, RECOVERY_DENSITY_RANGE.line),
      )
      .map((r) => `${r.mfr as string} ${r.partNo as string}`);
    expect(bad).toEqual([]);
  });
});
