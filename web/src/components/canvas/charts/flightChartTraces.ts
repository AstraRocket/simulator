import type { FlightResult, FlightSeries } from '../../../engine/openRocketEngine';
import { type Quantity, radToDeg, siToUiDelta, unitScope } from '../../../prefs/units';
import type { Units } from '../../../prefs/useUnits';
import { flightBranches, otherColumn, seriesColumn } from '../../../services/flight/flightColumns';
import {
  RESONANCE_BAND,
  dynamicPressure,
  qAlpha,
  rollPitchRatio,
  rollRate,
} from '../../../services/flight/flightEvents';
import { token } from '../../common/colorTokens';
import { ladderDigits } from '../../../i18n/format';

export interface Meta {
  key: string;
  label: string;
  literal?: boolean;
  unit: string;
  unitKey?: string;
  digits: number;
  // When set, supplies scale and label; `unit`, `scale` and `digits` are then unused.
  quantity?: Quantity;
  // A second unit group for a product: q·α is pressure times angle.
  times?: Quantity;
  // The unit chip this figure shares with its tile on the Results summary.
  scope?: string;
  ladder?: boolean;
  // Raw SI to display units, used only without `quantity`.
  scale?: number;
  level?: boolean;
  // Clipped to forward flight: after deployment the rocket tumbles and these are junk.
  aero?: boolean;
  xy?: { x: Meta; y: Meta };
  // A shaded reference band with a line at `mark`, in display units; the axis always reaches it.
  band?: { lo: number; hi: number; mark: number };
}

const ALTITUDE: Meta = {
  key: 'altitude',
  label: 'flight.altitude',
  unit: 'm',
  digits: 0,
  quantity: 'distance',
  scope: unitScope('sim', 'apogee'),
};
const VELOCITY: Meta = {
  key: 'velocity',
  label: 'flight.velocity',
  unit: 'm/s',
  digits: 0,
  quantity: 'velocity',
  scope: unitScope('sim', 'maxSpeed'),
};

export const SERIES: Meta[] = [
  ALTITUDE,
  VELOCITY,
  {
    key: 'acceleration',
    label: 'flight.acceleration',
    unit: 'm/s²',
    digits: 0,
    quantity: 'acceleration',
    scope: unitScope('sim', 'maxAccel'),
  },
  { key: 'mach', label: 'flight.mach', unit: '', digits: 2 },
  { key: 'thrust', label: 'flight.thrust', unit: 'N', digits: 1, quantity: 'force' },
  { key: 'drag', label: 'flight.drag', unit: 'N', digits: 2, quantity: 'force' },
  { key: 'mass', label: 'flight.mass', unit: 'g', digits: 0, scale: 1000, level: true, quantity: 'mass' },
  {
    key: 'stability',
    label: 'flight.stability',
    unit: '',
    unitKey: 'stability.caliber',
    digits: 2,
    level: true,
    aero: true,
  },
  {
    key: 'cpLocation',
    label: 'flight.cp',
    unit: 'cm',
    digits: 1,
    scale: 100,
    level: true,
    aero: true,
    quantity: 'length',
  },
  { key: 'cgLocation', label: 'flight.cg', unit: 'cm', digits: 1, scale: 100, level: true, quantity: 'length' },
  { key: 'aoa', label: 'flight.aoa', unit: '°', digits: 1, scale: radToDeg(1), quantity: 'angle' },
  // Derived in buildTraces, not recorded by the kernel.
  {
    key: 'dynamicPressure',
    label: 'flight.dynamicPressure',
    unit: 'Pa',
    digits: 0,
    quantity: 'pressure',
    scope: unitScope('sim', 'maxQ'),
  },
  {
    key: 'qAlpha',
    label: 'flight.qAlpha',
    unit: 'Pa·rad',
    digits: 1,
    aero: true,
    quantity: 'pressure',
    times: 'angle',
  },
  {
    key: 'rollRate',
    label: 'flight.rollRate',
    unit: 'r/s',
    digits: 2,
    quantity: 'rollRate',
    scope: unitScope('sim', 'maxRoll'),
  },
  // Derived in buildTraces: roll rate ÷ pitch natural frequency.
  { key: 'rollPitchRatio', label: 'flight.rollPitchRatio', unit: '', digits: 2, aero: true, band: RESONANCE_BAND },
  { key: 'velocityAltitude', label: 'flight.velocityAltitude', unit: '', digits: 0, xy: { x: ALTITUDE, y: VELOCITY } },
];
export const traceScale = (m: Meta, u: Pick<Units, 'factor' | 'sym'>): number => {
  if (!m.quantity) return m.scale ?? 1;
  const own = m.scope ? siToUiDelta(m.quantity, u.sym(m.quantity, m.scope), 1) : u.factor(m.quantity);
  return own * (m.times ? u.factor(m.times) : 1);
};

// The display value of SI zero: nonzero only for temperature.
export const traceOffset = (m: Meta, u: Pick<Units, 'toUi' | 'at'>): number =>
  m.quantity && !m.times ? (m.scope ? u.at(m.scope, m.quantity).toUi(0) : u.toUi(m.quantity, 0)) : 0;

export const traceLabel = (m: Meta, t: (key: string, values?: Record<string, string>) => string): string =>
  m.literal
    ? m.label
    : m.xy && !m.label
      ? t('flight.yAgainstX', { y: traceLabel(m.xy.y, t), x: traceLabel(m.xy.x, t) })
      : t(m.label);

export const traceUnit = (m: Meta, u: Pick<Units, 'sym'>, t: (key: string) => string): string =>
  m.quantity
    ? m.times
      ? `${u.sym(m.quantity)}·${u.sym(m.times)}`
      : u.sym(m.quantity, m.scope)
    : m.unitKey
      ? t(m.unitKey)
      : m.unit;

export interface PanelLine {
  color: string;
  name: string;
  pts: (readonly [number, number])[];
  xs: number[];
  ys: number[];
  t0?: number;
  t1?: number;
}

/**
 * A chart axis over the data's [min, max]. A `level` quantity pads both ends by `pad` of its span;
 * any other is anchored at zero and gets `headroom` above. Never empty.
 */
export function axisRange(
  min: number,
  max: number,
  level: boolean,
  { pad = 0.1, headroom = 0.08 }: { pad?: number; headroom?: number } = {},
): [number, number] {
  const span = (lo: number, hi: number) => hi - lo || Math.abs(hi) || 1;
  const lo = level ? min - span(min, max) * pad : Math.min(0, min);
  const hi = level ? max + span(min, max) * pad : Math.max(0, max) + span(lo, max) * headroom;
  return [lo, hi > lo ? hi : lo + 1];
}

export function panelSeries(
  branches: readonly Branch[],
  meta: Meta,
  scale: number,
  clipT: number,
  offset = 0,
): { list: PanelLine[]; lo: number; hi: number } {
  let dMin = Infinity;
  let dMax = -Infinity;
  const out: PanelLine[] = [];
  for (const b of branches) {
    const time = b.series.time ?? [];
    const raw = b.series[meta.key] ?? [];
    const p: (readonly [number, number])[] = [];
    const xa: number[] = [];
    const ya: number[] = [];
    for (let i = 0; i < time.length; i++) {
      const ti = time[i];
      const v = raw[i];
      if (ti == null || v == null || !Number.isFinite(ti) || !Number.isFinite(v)) continue;
      if (meta.aero && ti > clipT) continue;
      const y = v * scale + offset;
      p.push([ti, y] as const);
      xa.push(ti);
      ya.push(y);
      if (y < dMin) dMin = y;
      if (y > dMax) dMax = y;
    }
    out.push({ color: b.color, name: b.name, pts: p, xs: xa, ys: ya, t0: xa[0], t1: xa[xa.length - 1] });
  }
  if (!(dMin < Infinity)) {
    dMin = 0;
    dMax = 1;
  }
  if (meta.band) {
    dMin = Math.min(dMin, meta.band.lo);
    dMax = Math.max(dMax, meta.band.hi);
  }
  const [lo, hi] = axisRange(dMin, dMax, !!meta.level);
  return { list: out, lo, hi };
}

export const panelDigits = (meta: Meta, lo: number, hi: number): number =>
  meta.quantity || meta.ladder ? ladderDigits(Math.abs(hi - lo)) : meta.digits;

const BUILT_IN = new Set<string>(['time', ...SERIES.map((m) => m.key)]);

// Not clipped after deployment, matching desktop.
export function extraSeries(branches: readonly Branch[], expressions?: FlightResult['expressions']): Meta[] {
  const found = new Set<string>();
  for (const b of branches) {
    for (const [k, v] of Object.entries(b.series)) {
      if (BUILT_IN.has(k) || found.has(k) || !Array.isArray(v)) continue;
      if (v.some((x) => x != null && Number.isFinite(x))) found.add(k);
    }
  }
  return [...found]
    .map((key) => seriesColumn(key) ?? otherColumn(key, expressions))
    .sort((a, b) => (a.order === b.order ? a.key.localeCompare(b.key) : a.order - b.order))
    .map((c): Meta => ({
      key: c.key,
      label: c.labelKey ?? c.label ?? c.key,
      literal: !c.labelKey,
      unit: c.unit ?? '',
      digits: 2,
      ladder: true,
      level: true,
      quantity: c.quantity,
      scale: c.scale,
    }));
}

export const pairKey = (y: string, x: string): string =>
  y === 'velocity' && x === 'altitude' ? 'velocityAltitude' : `xy:${y}:${x}`;

// The empty label makes `traceLabel` build it from both names.
export function pairSeries(saved: readonly string[], plain: readonly Meta[]): Meta[] {
  const byKey = new Map(plain.filter((m) => !m.xy).map((m) => [m.key, m]));
  const out: Meta[] = [];
  for (const key of new Set(saved)) {
    const parts = key.split(':');
    if (parts.length !== 3 || parts[0] !== 'xy') continue;
    const y = byKey.get(parts[1]!);
    const x = byKey.get(parts[2]!);
    if (y && x && y !== x) out.push({ key, label: '', unit: '', digits: 0, xy: { x, y } });
  }
  return out;
}

export function visibleSeries(saved: readonly string[], available: readonly Meta[] = SERIES): string[] {
  const want = new Set(saved);
  return available.filter((m) => want.has(m.key)).map((m) => m.key);
}

const STAGE_COLORS = [
  token('series-1'),
  token('series-2'),
  token('series-3'),
  token('series-4'),
  token('series-5'),
  token('series-6'),
];

export interface ChartFlight {
  id: string;
  name: string;
  result: FlightResult;
}

export type Branch = {
  key: string;
  name: string;
  color: string;
  events: { type: string; time: number }[];
  series: FlightSeries;
};

// The key carries the simulation id so hiding a stage never hides another flight's same-numbered stage.
export function buildTraces(
  flight: ChartFlight | null,
  stageLabel: (i: number, name: string | undefined) => string,
): Branch[] {
  if (!flight) return [];
  return flightBranches(flight.result).map((b, i) => ({
    key: `${flight.id}:${i}`,
    name: stageLabel(i, b.name),
    color: STAGE_COLORS[i % STAGE_COLORS.length]!,
    events: b.events ?? [],
    series: {
      ...b.series,
      dynamicPressure: dynamicPressure(b.series) ?? undefined,
      qAlpha: qAlpha(b.series) ?? undefined,
      rollRate: rollRate(b.series) ?? undefined,
      rollPitchRatio: rollPitchRatio(b.series) ?? undefined,
    },
  }));
}
