// The catalog reads the `.orc` materials itself; desktop's own figures for each preset show where the two disagree.
import { nearestMaterial } from './nearestMaterial.mjs';
import { presetMatcher } from './presetMatch.mjs';
import { DENSITY_FROM_MASS } from './statedMass.mjs';

/** Far above the float noise of a unit conversion, far below any unit slip. */
const RELATIVE_TOLERANCE = 1e-6;
const MATERIAL_TYPES = ['BULK', 'SURFACE', 'LINE'];

const same = (a, b) => Math.abs(a - b) <= RELATIVE_TOLERANCE * Math.max(Math.abs(a), Math.abs(b));

/** Desktop weighs the material at nothing and the catalog took its nearest built-in instead. */
const isStandIn = (row, preset, densityOf) =>
  preset.density === 0 &&
  MATERIAL_TYPES.some((type) => {
    const nearest = nearestMaterial(type, preset.material, densityOf);
    return nearest?.material === row.material && same(nearest.materialDensity, row.materialDensity);
  });

/**
 * Rows whose material density is not the one desktop gives the preset they match (matched as `presetMatcher` does,
 * so pass rows in the order the digests were assigned). Presets carry `material` and `density` as the dumper states
 * them, `density` null when the preset has no material. A stated mass sets both densities from each side's own volume,
 * so those presets say nothing about the material and are skipped. Stand-ins are counted, not listed.
 */
export function densityDifferences(rows, presets, densityOf) {
  const { presetFor } = presetMatcher(presets);
  const differences = [];
  let standIns = 0;
  for (const row of rows) {
    const preset = presetFor(row);
    if (preset?.density == null || (preset.mass && DENSITY_FROM_MASS.has(row.type))) continue;
    const ours = Number(row.materialDensity ?? 0);
    if (same(ours, preset.density)) continue;
    if (isStandIn(row, preset, densityOf)) {
      standIns++;
      continue;
    }
    differences.push(
      `${row.type} ${row.mfr} ${row.partNo.trim()} (${preset.digest}): catalog ${row.material ?? 'no material'} ${ours}, desktop ${preset.material} ${preset.density}`,
    );
  }
  return { differences, standIns };
}
