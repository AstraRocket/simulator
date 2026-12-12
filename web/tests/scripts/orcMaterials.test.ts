import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { ownMaterials, siDensity, withoutComments } from '../../scripts/lib/orcMaterials.mjs';
import { engineJavaDir } from '../../scripts/lib/engineCheckouts.mjs';
// @ts-expect-error - a plain .mjs build script helper, no types
import { PRESET_CORRECTIONS } from '../../scripts/lib/presetCorrections.mjs';

const own = ownMaterials as (text: string, file?: string) => Map<string, number>;

const material = (name: string, density: number, type: string, unit?: string) =>
  `<Material${unit ? ` UnitsOfMeasure="${unit}"` : ''}><Name>${name}</Name><Density>${density}</Density><Type>${type}</Type></Material>`;
const file = (...materials: string[]) =>
  `<OpenRocketComponent><Materials>${materials.join('')}</Materials></OpenRocketComponent>`;

describe("a parts file's own materials", () => {
  it('skips a commented-out material ahead of the live one', () => {
    const text = file(`<!-- ${material('Balsa', 999, 'BULK', 'kg/m3')} -->`, material('Balsa', 128, 'BULK', 'kg/m3'));
    expect(own(text).get('BULK\u0000Balsa')).toBe(128);
  });

  it('drops every commented-out block, parts included', () => {
    const text =
      '<A><!-- <RailButton>x</RailButton> --><RailButton>y</RailButton><!--\n<RailButton>z</RailButton>\n--></A>';
    expect((withoutComments(text) as string).match(/<RailButton>/g)).toHaveLength(1);
  });

  it('converts the density from its unit, as MaterialDTO does', () => {
    const text = file(
      material('Rip stop nylon', 0.06685, 'SURFACE', 'g/m2'),
      material('Kevlar', 1.2, 'LINE', 'g/m'),
      material('Fiberglass', 1.85, 'BULK', 'g/cm3'),
      material('Mylar', 0.0334, 'SURFACE', 'kg/m²'),
    );
    const m = own(text);
    expect(m.get('SURFACE\u0000Rip stop nylon')).toBeCloseTo(0.06685e-3, 15);
    expect(m.get('LINE\u0000Kevlar')).toBeCloseTo(0.0012, 15);
    expect(m.get('BULK\u0000Fiberglass')).toBeCloseTo(1850, 9);
    expect(m.get('SURFACE\u0000Mylar')).toBe(0.0334);
  });

  it('keeps the number when no unit is stated', () => {
    expect(own(file(material('Paper', 90, 'SURFACE'))).get('SURFACE\u0000Paper')).toBe(90);
  });

  it('refuses a unit it has no entry for, naming the file and material', () => {
    expect(() => own(file(material('Odd', 1, 'BULK', 'kg/cm3')), 'odd.orc')).toThrow(
      /odd\.orc material "Odd": no BULK density unit "kg\/cm3"/,
    );
    expect(() => siDensity('SURFACE', 1, 'kg/m3')).toThrow(/no SURFACE density unit/);
  });

  const java = engineJavaDir();
  const giantLeap = java
    ? join(java, '.openrocket-build/core/resources-src/datafiles/openrocket-database/orc/giantleaprocketry.orc')
    : '';
  it.skipIf(!existsSync(giantLeap))("reads Giant Leap's g/m² nylon at the density desktop flies", () => {
    // The TAC correction states the value desktop reads, which it replaces.
    const tac = (PRESET_CORRECTIONS as { partNo: string; from: number }[]).find((c) => c.partNo === 'TAC-24')!;
    const density = own(readFileSync(giantLeap, 'utf8'), 'giantleaprocketry.orc').get('SURFACE\u0000Rip stop nylon')!;
    expect(density / tac.from).toBeCloseTo(1, 12);
  });
});
