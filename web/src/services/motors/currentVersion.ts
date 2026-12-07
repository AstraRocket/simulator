import type { CatalogMotor } from './motorDb';
import { parseDelays } from './motorPicker';

/** mm. Two diameters this close are one casing, rounded differently. */
const DIAMETER_MM = 1.5;
/** mm. */
const LENGTH_MM = 5;
/** g, and a share of the lighter: both must be passed to count. */
const MASS_G = 1;
const MASS_SHARE = 0.05;
const IMPULSE_SHARE = 0.03;
/** Past this the same name is another motor, not a current version of it. */
const SAME_MOTOR_IMPULSE_SHARE = 0.1;

/** Each names its note text, `importNote.versionDiff_<difference>`. */
export const VERSION_DIFFERENCES = ['length', 'mass', 'impulse', 'delays'] as const;
export type VersionDifference = (typeof VERSION_DIFFERENCES)[number];

export interface CurrentVersion {
  motor: CatalogMotor;
  /** How it differs from the motor the file loaded, in the order a note lists them. */
  differences: VersionDifference[];
}

/**
 * The propellant letters after the common name in a full designation: "W" in "I65W" and "HP-I65W", "" in "B4-4". Null
 * when the full designation does not hold the common name, so the letters cannot be told.
 */
export function propellantLetters(m: CatalogMotor): string | null {
  const full = (m.code ?? m.designation).toUpperCase();
  const name = m.designation.toUpperCase();
  const at = full.indexOf(name);
  if (at < 0) return null;
  // A following digit means the name matched only a prefix ("I6" in "I65W").
  const rest = full.slice(at + name.length);
  if (/^\d/.test(rest)) return null;
  return /^[A-Z]*/.exec(rest)?.[0] ?? '';
}

const near = (a: number | undefined, b: number | undefined, within: number) =>
  a == null || b == null || Math.abs(a - b) <= within;

/** Both stated and different, so one motor cannot be the other. */
const conflicts = (a: string | undefined, b: string | undefined) =>
  !!a && !!b && a.trim().toLowerCase() !== b.trim().toLowerCase();

function differences(loaded: CatalogMotor, current: CatalogMotor): VersionDifference[] {
  const out: VersionDifference[] = [];
  if (!near(loaded.length, current.length, LENGTH_MM)) out.push('length');
  const lighter = Math.min(loaded.mass, current.mass);
  const dm = Math.abs(loaded.mass - current.mass);
  if (dm > MASS_G && dm > lighter * MASS_SHARE) out.push('mass');
  if (Math.abs(loaded.impulse - current.impulse) > Math.min(loaded.impulse, current.impulse) * IMPULSE_SHARE)
    out.push('impulse');
  const a = parseDelays(loaded.delays);
  const b = parseDelays(current.delays);
  if (a.plugged !== b.plugged || a.delays.join() !== b.delays.join()) out.push('delays');
  return out;
}

/** Close enough in impulse, and plugged or delayed alike: the same name can be a motor of quite another kind. */
function sameMotor(a: CatalogMotor, b: CatalogMotor): boolean {
  if (Math.abs(a.impulse - b.impulse) > Math.min(a.impulse, b.impulse) * SAME_MOTOR_IMPULSE_SHARE) return false;
  const pa = parseDelays(a.delays);
  const pb = parseDelays(b.delays);
  const pluggedOnly = (p: typeof pa) => p.plugged && p.delays.length === 0;
  return pluggedOnly(pa) === pluggedOnly(pb);
}

/**
 * The motors in production that are a current version of an out-of-production one: the same maker, common name,
 * propellant letters and motor type, a diameter within 1.5 mm, no other propellant named, a total impulse within 10 %,
 * and plugged only or not alike. Empty for a motor still
 * in production or an imported one. Only a note is made of them: the motor a file names is still the one loaded.
 */
export function currentVersionsOf(catalog: readonly CatalogMotor[], loaded: CatalogMotor): CurrentVersion[] {
  if (!loaded.oop || loaded.custom) return [];
  const letters = propellantLetters(loaded);
  return catalog
    .filter(
      (m) =>
        m !== loaded &&
        !m.oop &&
        !m.custom &&
        m.manufacturer === loaded.manufacturer &&
        m.designation.toUpperCase() === loaded.designation.toUpperCase() &&
        !conflicts(m.type, loaded.type) &&
        near(m.diameter, loaded.diameter, DIAMETER_MM) &&
        !conflicts(m.propInfo, loaded.propInfo) &&
        (letters === null || propellantLetters(m) === null || propellantLetters(m) === letters) &&
        sameMotor(loaded, m),
    )
    .map((motor) => ({ motor, differences: differences(loaded, motor) }));
}
