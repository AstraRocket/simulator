// Finds the desktop preset a catalog row stands for, as `ComponentPresetDatabase.find` would plus the row's sizes.

/** As `Manufacturer.matches` compares: "LOC Precision" and "LOC/Precision" are one. */
const makerKey = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const descKey = (desc) => desc.replace(/\s+/g, ' ').trim();

const SIZE_FIELDS = {
  OuterDiameter: ['outerDiameter'],
  InnerDiameter: ['innerDiameter'],
  Length: ['length', 'stripLength'],
  Diameter: ['diameter'],
  ForeOuterDiameter: ['foreOuterDiameter'],
  AftOuterDiameter: ['aftOuterDiameter'],
  Width: ['stripWidth'],
  Height: ['height'],
};

function sizeGap(row, geometry) {
  let gap = 0;
  for (const [key, value] of Object.entries(geometry)) {
    const field = SIZE_FIELDS[key]?.find((f) => typeof row[f] === 'number');
    if (!field) continue;
    const a = row[field];
    const b = Number(value);
    gap += Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9);
  }
  return gap;
}

const sortedKeys = (_key, value) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(
        Object.keys(value)
          .sort()
          .map((k) => [k, value[k]]),
      )
    : value;

/** Every field of the preset but its digest, so presets sort the same whatever order the build lists them in. */
const stableKey = (preset) => JSON.stringify({ ...preset, digest: undefined }, sortedKeys);

const byStableKey = (a, b) => {
  const ka = stableKey(a);
  const kb = stableKey(b);
  if (ka !== kb) return ka < kb ? -1 : 1;
  return a.digest === b.digest ? 0 : a.digest < b.digest ? -1 : 1;
};

/**
 * Presets: `{ type, makers, partNo, digest, desc, geometry, ... }`, `type` as the catalog spells it and `makers` every
 * name the maker goes by. A row takes the preset of its type, maker and part number whose description matches (the
 * only one when no description does), nearest in size; on a size tie, one no earlier row took, then the first by
 * every other field. Two candidates that tie and differ only in digest cannot be told apart, so that throws rather
 * than give a saved design a digest picked by order.
 */
export function presetMatcher(presets) {
  const byPart = new Map();
  for (const preset of presets) {
    for (const maker of new Set(preset.makers.map(makerKey))) {
      const key = JSON.stringify([preset.type, maker, preset.partNo.trim()]);
      if (!byPart.has(key)) byPart.set(key, []);
      byPart.get(key).push(preset);
    }
  }
  for (const list of byPart.values()) list.sort(byStableKey);
  const taken = new Set();
  const keyOf = (row) => JSON.stringify([row.type, makerKey(row.mfr), row.partNo.trim()]);
  const holds = (row) => byPart.has(keyOf(row));
  const presetFor = (row) => {
    const all = byPart.get(keyOf(row)) ?? [];
    const described = all.filter((p) => p.desc === descKey(row.desc));
    const candidates = described.length ? described : all.length === 1 ? all : [];
    const gaps = candidates.map((p) => sizeGap(row, p.geometry));
    let best;
    let bestGap = Infinity;
    candidates.forEach((p, i) => {
      const tie = Math.abs(gaps[i] - bestGap) < 1e-9;
      if ((!tie && gaps[i] < bestGap) || (tie && taken.has(best) && !taken.has(p))) [best, bestGap] = [p, gaps[i]];
    });
    if (!best) return undefined;
    const twin = candidates.find(
      (p, i) =>
        p !== best &&
        p.digest !== best.digest &&
        Math.abs(gaps[i] - bestGap) < 1e-9 &&
        stableKey(p) === stableKey(best),
    );
    if (twin) {
      throw new Error(
        `presets ${best.digest} and ${twin.digest} of ${row.type} ${row.mfr} ${row.partNo.trim()} differ only in digest, so no row can tell which it is`,
      );
    }
    taken.add(best);
    return best;
  };
  return { holds, presetFor };
}
