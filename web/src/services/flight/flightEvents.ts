import type { FlightEventType, FlightResult, FlightSeries } from '../../engine/types';
import { finiteOr } from '../app/numbers';
import { lerpAt } from './interpolate';
import { flightBranches } from './flightColumns';
import { EVENT_NAME, MAX_Q } from './eventNames';

export { EVENT_NAME };

export type ExtraKey = 'stability' | 'twr' | 'aoa' | 'mach' | 'q' | 'delay';

export const EVENT_EXTRAS: Record<string, readonly ExtraKey[]> = {
  LAUNCHROD: ['stability', 'twr', 'aoa'],
  [MAX_Q]: ['q', 'mach'],
  BURNOUT: ['mach'],
  EJECTION_CHARGE: ['delay'],
};

/** The event's name, with the part's when the flight splits into more than one. */
export function eventLabel(t: (key: string) => string, e: EventRow, bodies: readonly string[]): string {
  const name = t(EVENT_NAME[e.type] ?? e.type);
  return bodies.length > 1 ? `${name} (${bodies[e.branch] ?? e.branchName})` : name;
}

export interface EventRow {
  /** Includes the row position: clustered motors burn out at the same instant (BasicEventSimulationEngine:510). */
  key: string;
  type: string;
  time: number;
  /** 0 is the sustainer stack. */
  branch: number;
  branchName: string;
  source?: string;
  /** SI. */
  altitude: number | null;
  velocity: number | null;
  stability: number | null;
  twr: number | null;
  /** Radians. */
  aoa: number | null;
  mach: number | null;
  /** Pa. */
  q: number | null;
  /** m from the pad, over the ground. */
  range: number | null;
  /** s: an ejection charge's delay as flown. */
  delay: number | null;
  /** m/s, upward positive. */
  vertical: number | null;
  /** m/s over the ground. */
  horizontal: number | null;
}

export interface MaxQPoint {
  time: number;
  /** Pa. */
  q: number;
  altitude: number | null;
  mach: number | null;
  /** True airspeed (m/s), not ground speed. */
  velocity: number;
}

export function seriesAt(series: FlightSeries, key: string, t: number): number | null {
  const ys = series[key];
  if (!Array.isArray(ys) || !Array.isArray(series.time)) return null;
  return lerpAt(series.time, ys, t);
}

/** The first `type` event's time. */
export function eventTime(
  events: readonly { type: string; time: number }[] | undefined,
  type: FlightEventType,
): number | undefined {
  return events?.find((e) => e.type === type)?.time;
}

/** A series read at the first `type` event, or at the last (a cluster's burnouts); null when either is missing. */
export function seriesAtEvent(
  result: Pick<FlightResult, 'events' | 'series'>,
  type: FlightEventType,
  key: string,
  last = false,
): number | null {
  const hits = result.events.filter((e) => e.type === type);
  const t = (last ? hits[hits.length - 1] : hits[0])?.time;
  return t == null ? null : finiteOr(seriesAt(result.series, key, t), null);
}

/**
 * Whether the sustainer was still climbing when the flight stopped (Max sim time, or an abort): it never hit the
 * ground and its last recorded altitude is above every one before it. The summary's maximum altitude is then only
 * the highest point recorded, not an apogee, whether or not an earlier peak raised an APOGEE event.
 */
export function highestRecordedOnly(result: FlightResult): boolean {
  const branch = flightBranches(result)[0];
  const events = branch?.events ?? result.events;
  if (eventTime(events, 'GROUND_HIT') != null) return false;
  const altitude = (branch?.series ?? result.series)?.altitude;
  if (!Array.isArray(altitude)) return false;
  let last = altitude.length - 1;
  while (last >= 0 && !Number.isFinite(altitude[last] ?? NaN)) last--;
  if (last < 1) return false;
  const top = altitude[last]!;
  for (let i = 0; i < last; i++) {
    const a = altitude[i];
    if (a != null && a >= top) return false;
  }
  return true;
}

/** s: the summary's time to apogee, or null for a flight that stopped while still climbing. */
export const timeToApogeeOf = (result: FlightResult): number | null =>
  highestRecordedOnly(result) ? null : result.summary.timeToApogee;

/**
 * The summary figures a motor guide row reads; the descent ones are null when the flight has none, and the time to
 * apogee when the flight stopped while still climbing (`highestRecorded`).
 */
export function summaryFigures(result: FlightResult) {
  const s = result.summary;
  const highestRecorded = highestRecordedOnly(result);
  return {
    highestRecorded,
    railExit: s.launchRodVelocity,
    apogee: s.maxAltitude,
    maxVelocity: s.maxVelocity,
    maxAcceleration: s.maxAcceleration,
    maxMach: s.maxMachNumber,
    timeToApogee: highestRecorded ? null : s.timeToApogee,
    optimumDelay: finiteOr(s.optimumDelay, null),
    deployVelocity: finiteOr(s.deploymentVelocity, null),
    landingVelocity: finiteOr(s.groundHitVelocity, null),
  };
}

// Pa. v is `mach * Vs` (airspeed, AbstractSimulationStepper:460), not `velocity`, which is ground speed.
export function dynamicPressure(series: FlightSeries | undefined): (number | null)[] | null {
  if (!series) return null;
  const rho = series['ρ'];
  const vs = series.Vs;
  const mach = series.mach;
  if (!Array.isArray(rho) || !Array.isArray(vs) || !Array.isArray(mach)) return null;
  return series.time.map((_, i) => {
    const r = rho[i];
    const s = vs[i];
    const m = mach[i];
    if (r == null || s == null || m == null) return null;
    const v = m * s;
    const q = 0.5 * r * v * v;
    return Number.isFinite(q) ? q : null;
  });
}

/**
 * s: where forward flight ends. The first recovery deployment; without one, the later of the first apogee and the
 * highest recorded point, so a motor that lights after the first peak and carries the rocket higher is still covered.
 * Not the ejection charge: a booster's charge lands in the sustainer branch before separation.
 */
export function forwardFlightEnd(result: {
  events: readonly { type: string; time: number }[];
  summary?: { timeToApogee?: number };
}): number {
  const deployed = eventTime(result.events, 'RECOVERY_DEVICE_DEPLOYMENT');
  if (deployed != null) return deployed;
  const apogee = eventTime(result.events, 'APOGEE');
  const peak = result.summary?.timeToApogee;
  const ends = [apogee, peak].filter((v): v is number => v != null && Number.isFinite(v));
  return ends.length ? Math.max(...ends) : Infinity;
}

/** Pa·rad. */
export function qAlpha(series: FlightSeries | undefined): (number | null)[] | null {
  const qs = dynamicPressure(series);
  if (!qs || !series) return null;
  return qs.map((q, i) => {
    const a = series.aoa[i];
    return q == null || a == null ? null : q * Math.abs(a);
  });
}

// Up to `untilT` only: under recovery, α reads near 90 degrees and q·α is meaningless.
export function maxQAlpha(series: FlightSeries | undefined, untilT: number): { time: number; value: number } | null {
  const qa = qAlpha(series);
  if (!qa || !series) return null;
  let best: { time: number; value: number } | null = null;
  for (let i = 0; i < qa.length; i++) {
    const v = qa[i];
    const t = series.time[i];
    if (v == null || t == null || t > untilT) continue;
    if (!best || v > best.value) best = { time: t, value: v };
  }
  return best;
}

/** rad/s. */
export function rollRate(series: FlightSeries | undefined): (number | null)[] | null {
  const r = series?.['dΦ'];
  return Array.isArray(r) ? r : null;
}

/** Where roll rate and pitch natural frequency come close enough for roll and pitch to couple. */
export const RESONANCE_BAND = { lo: 0.85, hi: 1.15, mark: 1 } as const;

/**
 * |roll rate| ÷ pitch natural frequency, both rad/s, so unitless. Null where the kernel leaves ωn blank
 * (on the launch guide, and wherever CP is ahead of CG) or either is missing.
 */
export function rollPitchRatio(series: FlightSeries | undefined): (number | null)[] | null {
  const roll = rollRate(series);
  const wn = series?.['ωn'];
  if (!roll || !Array.isArray(wn)) return null;
  return roll.map((r, i) => {
    const w = wn[i];
    if (r == null || w == null || !(w > 0)) return null;
    const v = Math.abs(r) / w;
    return Number.isFinite(v) ? v : null;
  });
}

export interface ResonanceFigures {
  /** Times the ratio crossed 1, interpolated between recorded points. */
  crossings: number[];
  /** Seconds the ratio spent inside the band. */
  inBand: number;
}

/**
 * The ratio's crossings of 1 and its time in the band, up to `untilT`. Interpolates between recorded points,
 * never across a gap. Null when the ratio has fewer than two points to go on.
 */
export function resonanceFigures(series: FlightSeries | undefined, untilT: number): ResonanceFigures | null {
  const ratio = rollPitchRatio(series);
  if (!ratio || !series) return null;
  const { lo, hi, mark } = RESONANCE_BAND;
  const crossings: number[] = [];
  let inBand = 0;
  let segments = 0;
  for (let i = 1; i < ratio.length; i++) {
    const r0 = ratio[i - 1];
    const r1 = ratio[i];
    const t0 = series.time[i - 1];
    const t1 = series.time[i];
    if (r0 == null || r1 == null || t0 == null || t1 == null || !(t1 > t0) || t0 >= untilT) continue;
    // A segment that runs past the limit is cut there.
    const end = Math.min(t1, untilT);
    const rEnd = r0 + ((r1 - r0) * (end - t0)) / (t1 - t0);
    segments++;
    if ((r0 - mark) * (rEnd - mark) < 0 || (rEnd === mark && r0 !== mark)) {
      crossings.push(t0 + ((mark - r0) / (rEnd - r0)) * (end - t0));
    }
    // The share of a straight segment between lo and hi.
    const dr = rEnd - r0;
    let s0 = 0;
    let s1 = 1;
    if (dr === 0) {
      if (r0 < lo || r0 > hi) continue;
    } else {
      const a = (lo - r0) / dr;
      const b = (hi - r0) / dr;
      s0 = Math.max(0, Math.min(a, b));
      s1 = Math.min(1, Math.max(a, b));
    }
    if (s1 > s0) inBand += (s1 - s0) * (end - t0);
  }
  return segments ? { crossings, inBand } : null;
}

export function maxRollRate(series: FlightSeries | undefined): number | null {
  const r = rollRate(series);
  if (!r) return null;
  let best: number | null = null;
  for (const v of r) if (v != null && Number.isFinite(v) && (best == null || Math.abs(v) > best)) best = Math.abs(v);
  return best;
}

/**
 * Calibers: the lowest and highest static margin from launcher exit to the last burnout, or to the end of forward
 * flight if that comes first. Null without either event.
 */
export function boostMargins(result: FlightResult): { min: number; max: number } | null {
  const { events, series } = result;
  const from = eventTime(events, 'LAUNCHROD');
  const burnouts = events.filter((e) => e.type === 'BURNOUT').map((e) => e.time);
  if (from == null || !burnouts.length) return null;
  const to = Math.min(Math.max(...burnouts), forwardFlightEnd(result));
  if (to < from) return null;
  const between = (series.stability ?? []).filter((_, i) => series.time[i]! > from && series.time[i]! < to);
  const margins = [seriesAt(series, 'stability', from), ...between, seriesAt(series, 'stability', to)].filter(
    (v): v is number => v != null && Number.isFinite(v),
  );
  if (!margins.length) return null;
  return margins.reduce((r, v) => ({ min: Math.min(r.min, v), max: Math.max(r.max, v) }), {
    min: Infinity,
    max: -Infinity,
  });
}

export function maxQ(series: FlightSeries | undefined): MaxQPoint | null {
  const qs = dynamicPressure(series);
  if (!qs || !series) return null;
  let best = -1;
  let bi = -1;
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i];
    if (q != null && q > best) {
      best = q;
      bi = i;
    }
  }
  if (bi < 0) return null;
  const mach = series.mach[bi] ?? null;
  const vs = series.Vs?.[bi] ?? null;
  return {
    time: series.time[bi]!,
    q: best,
    altitude: series.altitude[bi] ?? null,
    mach,
    velocity: mach != null && vs != null ? mach * vs : 0,
  };
}

/**
 * s: an ejection charge's time after the last burnout at or before it in the same branch. The kernel lights the
 * charge at burnout plus the motor's delay (BasicEventSimulationEngine), so this is the delay as flown.
 */
export function ejectionDelay(
  events: readonly { type: string; time: number }[] | undefined,
  time: number,
): number | null {
  let burnout: number | null = null;
  for (const e of events ?? [])
    if (e.type === 'BURNOUT' && e.time <= time && (burnout == null || e.time > burnout)) burnout = e.time;
  return burnout == null ? null : time - burnout;
}

/** The sustainer's first ejection charge's delay as flown; null when no charge fired (a plugged motor). */
export function flownDelay(result: FlightResult): number | null {
  const events = flightBranches(result)[0]?.events ?? result.events;
  const t = eventTime(events, 'EJECTION_CHARGE');
  return t == null ? null : ejectionDelay(events, t);
}

/** m from the pad at `t`, or null when the run recorded no ground track. */
export function rangeAt(series: FlightSeries, t: number): number | null {
  const east = seriesAt(series, 'Px', t);
  const north = seriesAt(series, 'Py', t);
  return east != null && north != null ? Math.hypot(east, north) : null;
}

export interface VelocitySplit {
  /** m/s, upward positive, so a descent reads negative. */
  vertical: number;
  /** m/s over the ground. */
  horizontal: number;
}

/**
 * The velocity at `t` in its vertical and horizontal parts; null when the run recorded no vertical velocity. Horizontal
 * is the lateral velocity, or what the total leaves over the vertical without it.
 */
function velocitySplit(series: FlightSeries, t: number): VelocitySplit | null {
  const vz = seriesAt(series, 'Vz', t);
  if (vz == null || !Number.isFinite(vz)) return null;
  const vl = seriesAt(series, 'Vl', t);
  const total = seriesAt(series, 'velocity', t);
  const horizontal =
    vl != null && Number.isFinite(vl)
      ? Math.abs(vl)
      : total != null && Number.isFinite(total)
        ? Math.sqrt(Math.max(0, total * total - vz * vz))
        : null;
  return horizontal == null ? null : { vertical: vz, horizontal };
}

/** The sustainer's velocity split at touchdown; null when it did not land or the run recorded no vertical velocity. */
export function landingSplit(result: FlightResult): VelocitySplit | null {
  const branch = flightBranches(result)[0];
  if (!branch) return null;
  const t = eventTime(branch.events, 'GROUND_HIT');
  return t == null ? null : velocitySplit(branch.series, t);
}

export type LandingVerdict = 'landed' | 'noRecovery' | 'notLanded';

/** Whether the sustainer came down, and whether a recovery device opened before it did. */
export function landingVerdict(result: FlightResult): LandingVerdict {
  const events = flightBranches(result)[0]?.events ?? result.events;
  const landed = eventTime(events, 'GROUND_HIT');
  if (landed == null) return 'notLanded';
  return events.some((e) => e.type === 'RECOVERY_DEVICE_DEPLOYMENT' && e.time <= landed) ? 'landed' : 'noRecovery';
}

const splitOrNull = (s: VelocitySplit | null) => ({ vertical: s?.vertical ?? null, horizontal: s?.horizontal ?? null });

// The stable sort keeps same-instant events in the kernel's causal order.
export function eventRows(result: FlightResult | null | undefined): EventRow[] {
  if (!result) return [];
  const rows: EventRow[] = [];
  const branches = flightBranches(result);
  // A booster branch copies pre-separation events (FlightDataBranch copy constructor); list those once.
  const eventKey = (e: { type: string; time: number; source?: string }) => `${e.type}|${e.time}|${e.source ?? ''}`;
  const shared = new Set((branches[0]?.events ?? []).map(eventKey));
  branches.forEach((b, i) => {
    const separated = i === 0 ? -Infinity : (eventTime(b.events, 'STAGE_SEPARATION') ?? -Infinity);
    const series = b.series;
    const push = (type: string, time: number, source: string | undefined, q: number | null) => {
      rows.push({
        key: `${i}:${type}:${time}:${rows.length}`,
        type,
        time,
        branch: i,
        branchName: b.name ?? '',
        ...(source ? { source } : {}),
        altitude: seriesAt(series, 'altitude', time),
        velocity: seriesAt(series, 'velocity', time),
        stability: seriesAt(series, 'stability', time),
        twr: seriesAt(series, 'Twr', time),
        aoa: seriesAt(series, 'aoa', time),
        mach: seriesAt(series, 'mach', time),
        q,
        range: rangeAt(series, time),
        delay: type === 'EJECTION_CHARGE' ? ejectionDelay(b.events, time) : null,
        ...splitOrNull(velocitySplit(series, time)),
      });
    };
    for (const e of b.events ?? []) {
      if (!Number.isFinite(e.time) || !EVENT_NAME[e.type]) continue;
      if (i !== 0 && e.time <= separated && shared.has(eventKey(e))) continue;
      push(e.type, e.time, e.source, null);
    }
    if (i !== 0) return;
    const peak = maxQ(series);
    if (peak) push(MAX_Q, peak.time, undefined, peak.q);
  });
  return rows.sort((a, b) => a.time - b.time || a.branch - b.branch);
}
