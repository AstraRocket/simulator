import { xmlText } from './orcText.mjs';

/** Desktop's JAXB loader never sees a commented-out block, so neither may the regex readers. */
export const withoutComments = (text) => text.replace(/<!--[\s\S]*?-->/g, '');

/**
 * SI per unit, from the density groups of desktop's `UnitGroup`, which `MaterialDTO` converts a
 * `<Material UnitsOfMeasure="...">` density with. Desktop's kg/cm³ factor reads 1000999, not 1e6; no file uses it,
 * so it is left out and refused rather than copied.
 */
const DENSITY_UNITS = {
  BULK: { 'g/cm3': 1000, 'kg/dm3': 1000, 'kg/m3': 1, 'oz/in3': 1729.99404, 'lb/ft3': 16.0184634 },
  SURFACE: {
    'g/cm2': 10,
    'g/m2': 0.001,
    'kg/cm2': 10000,
    'kg/dm2': 100,
    'kg/m2': 1,
    'oz/in2': 43.9418487,
    'oz/ft2': 0.305151727,
    'lb/ft2': 4.88242764,
  },
  LINE: { 'g/cm': 0.1, 'g/m': 0.001, 'kg/cm': 100, 'kg/dm': 10, 'kg/m': 1, 'oz/ft': 0.0930102465 },
};

/** The density in SI, as desktop reads it. Without a unit desktop keeps the number; a unit it has no entry for is refused. */
export function siDensity(type, density, unit) {
  if (unit == null) return density;
  const key = unit.replace(/²/g, '2').replace(/³/g, '3');
  const factor = DENSITY_UNITS[type]?.[key];
  if (factor === undefined) throw new Error(`no ${type} density unit "${unit}"`);
  return density * factor;
}

/**
 * A parts file's own `<Materials>`, keyed by type and exact name, in SI. First definition wins, as desktop's lookup
 * does. Throws, naming the file, on a unit `siDensity` refuses.
 */
export function ownMaterials(text, file = '') {
  const own = new Map();
  const section = withoutComments(text).match(/<Materials>([\s\S]*?)<\/Materials>/);
  if (!section) return own;
  for (const b of section[1].match(/<Material\b[^>]*>[\s\S]*?<\/Material>/g) ?? []) {
    const name = xmlText(b.match(/<Name>([^<]*)<\/Name>/)?.[1] ?? '').trim();
    const type = b.match(/<Type>([^<]*)<\/Type>/)?.[1]?.trim();
    const density = Number(b.match(/<Density>([^<]*)<\/Density>/)?.[1]);
    if (!name || !type || !Number.isFinite(density)) continue;
    const key = `${type}\u0000${name}`;
    if (own.has(key)) continue;
    const unit = b.match(/^<Material\b[^>]*\bUnitsOfMeasure="([^"]*)"/)?.[1];
    try {
      own.set(key, siDensity(type, density, unit));
    } catch (e) {
      throw new Error(`${file} material "${name}": ${e.message}`, { cause: e });
    }
  }
  return own;
}
