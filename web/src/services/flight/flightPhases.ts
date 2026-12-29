import type { FlightSeries } from '../../engine/types';
import { eventTime } from './flightEvents';
import { groundPointAt, type GroundPoint } from './groundTrack';

export type FlightPhase = 'boost' | 'coast' | 'descent';

interface TimedEvent {
  type: string;
  time: number;
}

// A burnout with no open burn extends the previous window (cluster motors burning out apart).
export function boostWindows(events: readonly TimedEvent[]): [number, number][] {
  const out: [number, number][] = [];
  let start: number | null = null;
  for (const e of [...events].sort((a, b) => a.time - b.time)) {
    if (e.type === 'IGNITION') {
      start ??= e.time;
    } else if (e.type === 'BURNOUT') {
      if (start != null) out.push([start, e.time]);
      else if (out.length) out[out.length - 1]![1] = Math.max(out[out.length - 1]![1], e.time);
      else out.push([0, e.time]);
      start = null;
    }
  }
  return out;
}

/** Which phase a branch is in at a time, given when it reached its apogee. */
export function phaseAt(events: readonly TimedEvent[], apogeeT: number): (t: number) => FlightPhase {
  const burns = boostWindows(events);
  return (t) => (burns.some(([a, b]) => t >= a && t < b) ? 'boost' : t <= apogeeT ? 'coast' : 'descent');
}

/** A branch's track over the ground cut where its phase changes, each stretch starting where the last one ended. */
export function groundPhases(branch: {
  events?: readonly TimedEvent[];
  series: FlightSeries;
}): { phase: FlightPhase; points: GroundPoint[] }[] {
  const events = branch.events ?? [];
  const at = phaseAt(events, eventTime(events, 'APOGEE') ?? Infinity);
  const out: { phase: FlightPhase; points: GroundPoint[] }[] = [];
  let last: { t: number; point: GroundPoint } | null = null;
  (branch.series.time ?? []).forEach((t, i) => {
    const point = groundPointAt(branch.series, i);
    if (t == null || !point) return;
    if (last) {
      // By the middle of the stretch, so one that starts at the apogee is descent.
      const phase = at((last.t + t) / 2);
      const open = out.at(-1);
      if (open?.phase === phase) open.points.push(point);
      else out.push({ phase, points: [last.point, point] });
    }
    last = { t, point };
  });
  return out;
}
