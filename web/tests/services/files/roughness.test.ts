// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { RocketTree } from '../../../src/engine/types';
import type { Keyed } from '../../../src/i18n/keyedError';
import { exportCdx1 } from '../../../src/services/files/rasaeroExport';
import { exportOrk } from '../../../src/services/files/orkExport';
import { importOrk } from '../../../src/services/files/orkFile';
import { nearestFinish, roughnessPatch } from '../../../src/services/design/roughness';
import { noteTexts } from '../../testing/importNotes';

const design = (nose: Record<string, unknown>): RocketTree => ({
  components: [
    {
      type: 'stage',
      id: 's',
      children: [
        { type: 'nosecone', id: 'n', name: 'Nose', length: 0.1, aftRadius: 0.0127, shape: 'ogive', ...nose },
        { type: 'bodytube', id: 'b', length: 0.254, outerRadius: 0.0127 },
      ],
    },
  ],
});
const noseOf = (t: RocketTree) => t.components[0]!.children![0]!;

describe('a typed roughness', () => {
  it.each([
    [0, 'mirror'],
    [6.35, 'optimum'],
    [35, 'smooth'],
    [45, 'normal'],
    [500, 'rough'],
  ])('%s µm is nearest to %s', (um, finish) => {
    expect(nearestFinish(um)).toBe(finish);
  });

  it('is held to what the kernel takes', () => {
    expect(roughnessPatch(900)).toEqual({ roughness: 500e-6, finish: 'rough' });
    expect(roughnessPatch(-1)).toEqual({ roughness: 0, finish: 'mirror' });
  });
});

describe('a typed roughness in a .ork', () => {
  it.each([0, 0.1, 6.35, 35])('goes out on the nearest finish and comes back exactly: %s µm', (um) => {
    const patch = roughnessPatch(um);
    const xml = exportOrk({ name: 'R', tree: design(patch) });
    expect(xml).toContain(`<finish roughness="${String(patch['roughness'])}">${String(patch['finish'])}</finish>`);
    const back = noseOf(importOrk(xml).tree);
    expect(back['roughness']).toBe(patch['roughness']);
    expect(back['finish']).toBe(patch['finish']);
  });

  it('writes no attribute for a plain finish', () => {
    expect(exportOrk({ name: 'R', tree: design({ finish: 'smooth' }) })).toContain('<finish>smooth</finish>');
  });

  it.each(['x', '-0.00001', '0.001', ''])('keeps the finish and is noted when it is %j', (bad) => {
    const xml = exportOrk({ name: 'R', tree: design({ finish: 'smooth' }) }).replace(
      '<finish>smooth',
      `<finish roughness="${bad}">smooth`,
    );
    const res = importOrk(xml);
    expect(noseOf(res.tree)['roughness']).toBeUndefined();
    expect(noseOf(res.tree)['finish']).toBe('smooth');
    expect(noteTexts(res.notes).filter((n) => n.startsWith('Nose: the file gives a surface roughness'))).toHaveLength(
      1,
    );
  });
});

it('is warned of in a RASAero export', () => {
  const keys = (nose: Record<string, unknown>) => {
    const warnings: Keyed[] = [];
    exportCdx1({ tree: design(nose), name: 'x', warnings });
    return warnings.map((w) => w.key);
  };
  expect(keys(roughnessPatch(35))).toContain('errors.exportRasaeroRoughness');
  expect(keys({ finish: 'smooth' })).not.toContain('errors.exportRasaeroRoughness');
});
