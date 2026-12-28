// The name RASAero II knows a motor by, as desktop's RASAeroCommonConstants.OPENROCKET_TO_RASAERO_MOTOR finds it in
// RASAero's own `rasp.eng` (scripts/sync-rasaero-motors.mjs): the full designation without its delay, else the common
// name (F39 of F39T) in a case of the same size, the selected delay and the exact designation settling a tie. A motor
// with no single entry is left out with a warning, as desktop leaves it out; a name RASAero lacks stops RASAero II.
//
// On top of desktop, a common-name match is refused when the propellant could be another: when the propellant code in
// RASAero's name (K711-WH, J400RR, F13RCJ) names another propellant than the motor's own, or, when the name carries no
// code that names the motor's own, when the catalog has a motor of the same maker and common name with another
// propellant that fits the same case.
import table from './raspMotors.generated.json';

interface RaspMotor {
  maker: string;
  name: string;
  /** m. */
  diameter: number;
  /** m. */
  length: number;
  delays: string;
}

/** What the lookup needs of a catalog row. */
export interface CatalogRow {
  designation: string;
  code?: string;
  manufacturer: string;
  /** mm. */
  diameter: number;
  /** mm. */
  length?: number;
  propInfo?: string;
}

export interface MotorToName {
  /** The common name (F39). */
  designation: string;
  /** The full designation (F39T), which desktop's motor carries as its designation. */
  code?: string;
  manufacturer?: string;
  /** m. */
  diameter: number;
  /** m. */
  length: number;
  /** s; NaN or absent when not known. */
  delay?: number;
}

export type RasaeroName =
  | { kind: 'found'; engine: string }
  | { kind: 'noMaker' }
  | { kind: 'missing' }
  | { kind: 'ambiguous' }
  | { kind: 'propellant' };

const RASP: readonly RaspMotor[] = (table.motors as [string, string, number, number, string][]).map(
  ([maker, name, d, l, delays]) => ({ maker, name, diameter: d / 1000, length: l / 1000, delays }),
);

// Desktop's RASAeroCommonConstants.OPENROCKET_TO_RASAERO_MANUFACTURER, by the names its Manufacturer table matches.
const RASAERO_MFG: Array<[abbrev: string, names: string[]]> = [
  ['AT', ['AEROTECH', 'AT', 'ISP']],
  ['ES', ['ESTES', 'ESTES INDUSTRIES', 'ES', 'E']],
  ['AP', ['APOGEE', 'APOGEE COMPONENTS', 'AP']],
  ['QU', ['QUEST', 'QUEST AEROSPACE', 'QU', 'Q']],
  [
    'CTI',
    [
      'CESARONI',
      'CESARONI TECHNOLOGY',
      'CESARONI TECHNOLOGY INC',
      'CESARONI TECHNOLOGY INCORPORATED',
      'CTI',
      'CES',
      'PRO38',
    ],
  ],
  ['NoThrust', ['NOTHRUST', 'NO THRUST']],
  ['EM', ['ELLIS', 'ELLIS MOUNTAIN', 'EM']],
  ['Contrail', ['CONTRAIL', 'CONTRAIL ROCKETS', 'CONTRAIL ROCKET', 'CR']],
  ['RV', ['ROCKETVISION', 'ROCKETVISION FLIGHT-STAR', 'ROCKET VISION', 'RV']],
  ['RR', ['ROADRUNNER', 'ROADRUNNER ROCKETRY', 'RR']],
  ['SRS', ['SKYR', 'SKY RIPPER', 'SKYRIPPER', 'SKY RIPPER SYSTEMS', 'SRS']],
  ['LR', ['LOKI', 'LOKI RESEARCH', 'LR']],
  ['PML', ['PML', 'PUBLIC MISSILES', 'PUBLIC MISSILES LTD', 'PUBLIC MISSILES LIMITED']],
  ['KBA', ['KBA', 'KOSDON BY AEROTECH', 'KOSDON/AT', 'KOSDON/AEROTECH', 'K-AT']],
  ['GM', ['GORILLA', 'GORILLA ROCKET MOTORS', 'GORILLA MOTORS', 'GM']],
  ['RTW', ['RATT', 'RATT WORKS', 'RTW', 'RT']],
  ['HT', ['HYPERTEK', 'HT']],
  ['AMW', ['AMW', 'ANIMAL MOTOR WORKS', 'ANIMAL', 'AW']],
  ['WCH', ['WEST COAST HYBRIDS', 'WEST COAST HYBRID', 'WEST COAST', 'WCH', 'WCR']],
  // Not an Animal Motor Works alias in desktop's Manufacturer table.
  ['AMW/ProX', ['AMW PROX', 'AMW/PROX']],
  ['LR-EX', ['LOKI RESEARCH EX', 'LOKI EX', 'LR-EX']],
  ['DEAP-EX', ['DEREK DEVILLE DEAP EX', 'DEAP EX', 'DEAP-EX']],
  ['Hist', ['HISTORICAL', 'HIST']],
];
const RASAERO_MFG_LOOKUP: Record<string, string> = Object.fromEntries(
  RASAERO_MFG.flatMap(([abbrev, names]) => names.map((n) => [n, abbrev])),
);

export function rasaeroManufacturerAbbrev(mfg: string | undefined): string | null {
  if (!mfg) return null;
  const n = mfg.trim().toUpperCase().replace(/[.,]/g, '').replace(/\s+/g, ' ');
  if (n.startsWith('AEROTECH') || n.startsWith('AT-') || n.startsWith('RCS-')) return 'AT';
  return RASAERO_MFG_LOOKUP[n] ?? null;
}

/** `AbstractMotorLoader.removeDelay`. */
const removeDelay = (s: string): string => (/-([0-9]+|[pP])$/.test(s) ? s.slice(0, s.lastIndexOf('-')) : s);

/** `RASAeroCommonConstants.normalizeMotorDesignation`. */
const normalize = (s: string): string => removeDelay(s.trim()).replace(/\s+/g, '').toUpperCase();

/** `RASAeroCommonConstants.commonMotorDesignation`, through `ThrustCurveMotor.Builder.simplifyDesignation`. */
function common(s: string): string {
  const n = normalize(s);
  return /^[0-9]*[ -]*([A-Z][0-9]+).*/.exec(n)?.[1] ?? n.replace(/\s/g, '');
}

/** `RASAeroCommonConstants.motorDimensionsMatch`, in m. */
function fits(diameter: number, length: number, r: RaspMotor): boolean {
  return (
    Math.abs(diameter - r.diameter) <= Math.max(0.001, diameter * 0.02) &&
    Math.abs(length - r.length) <= Math.max(0.003, length * 0.02)
  );
}

/** `RASAeroMotor.hasDelay`. */
const hasDelay = (r: RaspMotor, delay: number): boolean =>
  r.delays.split('-').some((d) => {
    const v = Number(d);
    return d.trim() !== '' && Number.isFinite(v) && Math.abs(v - delay) < 0.01;
  });

/** `selectUniqueMotor`: one entry, or several that all bear one name. */
function selectUnique(candidates: RaspMotor[], m: MotorToName, desig: string): RaspMotor | null {
  if (candidates.length <= 1) return candidates[0] ?? null;
  let matches = candidates.filter((c) => fits(m.diameter, m.length, c));
  const delay = m.delay;
  if (matches.length > 1 && delay !== undefined && !Number.isNaN(delay)) {
    const byDelay = matches.filter((c) => hasDelay(c, delay));
    if (byDelay.length) matches = byDelay;
  }
  if (matches.length > 1) {
    const exact = matches.filter((c) => c.name.toLowerCase() === desig.toLowerCase());
    if (exact.length) matches = exact;
  }
  const first = matches[0];
  return first && matches.every((c) => c.name === first.name) ? first : null;
}

// Propellant codes as RASAero's names write them after the common name, per maker. A code that is not here reads as
// nothing: it can neither confirm a propellant nor refuse one.
const PROPELLANT_CODES: Record<string, Record<string, readonly string[]>> = {
  AT: {
    G: ['Mojave Green'],
    J: ['Blackjack'],
    M: ['Metalstorm'],
    N: ['Warp 9'],
    R: ['Redline'],
    T: ['Blue Thunder'],
    W: ['White Lightning', 'Super White Lightning'],
  },
  CTI: {
    BS: ['Blue Streak'],
    CL: ['Classic'],
    CS: ['C-Star'],
    GR: ['Green3'],
    IM: ['Imax'],
    MY: ['Mellow'],
    PK: ['Pink'],
    RL: ['Red Lightning'],
    SK: ['Skidmark'],
    SS: ['Smoky Sam'],
    VM: ['Vmax'],
    WH: ['White'],
    WT: ['White Thunder'],
  },
  AMW: {
    BB: ['Blue Baboon'],
    GG: ['Green Gorilla'],
    RR: ['Red Rhino'],
    SK: ['Skidmark'],
    ST: ['Super Tiger'],
    WT: ['White Wolf'],
    WW: ['White Wolf'],
  },
  LR: {
    CT: ['Cocktail'],
    IB: ['Ice Blue'],
    LB: ['Loki Blue'],
    LC: ['Cocktail'],
    LR: ['Loki Red'],
    LW: ['Loki White'],
    SF: ['Spitfire'],
  },
};

/** The codes RASAero's name carries after the common name: AeroTech's one letter, the others' separated tokens. */
function propellantCodes(name: string, maker: string): string[] {
  const n = normalize(name);
  const cn = common(name);
  const at = n.indexOf(cn);
  const tokens = (at < 0 ? '' : n.slice(at + cn.length)).split(/[^A-Z0-9]+/).filter(Boolean);
  if (maker !== 'AT') return tokens;
  // AeroTech's letter follows the number, glued, and may sit beside RC (reloadable): D7RC, E7RCJ, E12JRC.
  const first = (tokens[0] ?? '').replace(/^RC(?=[A-Z])/, '').replace(/(?<=[A-Z])RC$/, '');
  return first ? [first] : [];
}

/** Does a propellant (`Classic/Dual Thrust`) count as one a code names (`Classic`)? */
const sameOrPart = (prop: string, named: string): boolean => prop === named || prop.startsWith(`${named}/`);

/** What the propellant codes in RASAero's name say of the motor's own propellant; `none` when none is read. */
function propellantVerdict(name: string, maker: string, prop: string | undefined): 'agrees' | 'contradicts' | 'none' {
  const codes = PROPELLANT_CODES[maker];
  if (!codes || !prop) return 'none';
  let verdict: 'agrees' | 'none' = 'none';
  for (const t of propellantCodes(name, maker)) {
    const agrees = t === 'DT' ? /\/Dual Thrust$/i.test(prop) : codes[t]?.some((p) => sameOrPart(prop, p));
    if (agrees === undefined) continue;
    if (!agrees) return 'contradicts';
    verdict = 'agrees';
  }
  return verdict;
}

const mm = (m: number) => m * 1000;

/** The catalog row of this motor: same maker, full or common name, and case diameter. */
function ownRow(m: MotorToName, maker: string, catalog: readonly CatalogRow[]): CatalogRow | undefined {
  const want = normalize(m.code || m.designation);
  return catalog.find(
    (r) =>
      rasaeroManufacturerAbbrev(r.manufacturer) === maker &&
      normalize(r.code || r.designation) === want &&
      Math.abs(r.diameter - mm(m.diameter)) <= 1,
  );
}

/** Another catalog motor of this maker and common name, of another propellant, that fits the same entry. */
function hasOtherPropellant(
  m: MotorToName,
  maker: string,
  hit: RaspMotor,
  own: CatalogRow | undefined,
  catalog: readonly CatalogRow[],
): boolean {
  const cn = common(m.code || m.designation);
  return catalog.some(
    (r) =>
      r !== own &&
      rasaeroManufacturerAbbrev(r.manufacturer) === maker &&
      common(r.code || r.designation) === cn &&
      r.propInfo !== own?.propInfo &&
      r.length !== undefined &&
      fits(r.diameter / 1000, r.length / 1000, hit),
  );
}

export function rasaeroMotorName(m: MotorToName, catalog: readonly CatalogRow[] = []): RasaeroName {
  const maker = rasaeroManufacturerAbbrev(m.manufacturer);
  if (!maker) return { kind: 'noMaker' };
  const rows = RASP.filter((r) => r.maker.toLowerCase() === maker.toLowerCase());
  const desig = m.code || m.designation;

  let candidates = rows.filter((r) => normalize(r.name) === normalize(desig));
  let hit = selectUnique(candidates, m, desig);
  let byCommon = false;
  if (!hit && !candidates.length) {
    const cn = common(desig);
    candidates = rows.filter((r) => common(r.name) === cn && fits(m.diameter, m.length, r));
    hit = selectUnique(candidates, m, desig);
    byCommon = true;
  }
  if (!hit) return { kind: candidates.length ? 'ambiguous' : 'missing' };

  if (byCommon) {
    const own = ownRow(m, maker, catalog);
    // A code that names the motor's own propellant settles it; with none, another propellant in that case may be meant.
    const verdict = propellantVerdict(hit.name, maker, own?.propInfo);
    if (verdict === 'contradicts') return { kind: 'propellant' };
    if (verdict === 'none' && hasOtherPropellant(m, maker, hit, own, catalog)) return { kind: 'propellant' };
  }
  // The two spaces in 'NAME  (MAKER)' are what RASAero and desktop's importer read back.
  return { kind: 'found', engine: `${hit.name}  (${hit.maker})` };
}
