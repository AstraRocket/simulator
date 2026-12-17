import { fmtSiteTime } from '../../../i18n/format';
import { driftEllipse, ellipsePolygon } from '../../../services/flight/driftEllipse';
import type { HourLanding } from '../../../services/flight/forecastHours';
import type { GroundPoint } from '../../../services/flight/groundTrack';

/** Where one forecast hour lands, with its time at the site. */
export interface HourMark {
  label: string;
  at: GroundPoint;
  /** The hour the simulation itself flew. */
  flown: boolean;
}

export const hourLabel = (validMs: number, timezone: string | undefined): string =>
  fmtSiteTime(validMs, timezone, { timeOnly: true });

/** The hours that landed, in order; `stage` picks whose landings. */
export const hourMarks = (
  hours: readonly HourLanding[],
  stage: number,
  timezone: string | undefined,
): readonly HourMark[] =>
  hours.flatMap(({ landings, validMs, offset }) => {
    const at = landings[stage];
    return at ? [{ label: hourLabel(validMs, timezone), at, flown: offset === 0 }] : [];
  });

// Fewer say nothing of a spread.
const MIN_SPREAD = 3;

/** The 2σ outline around the hours' landings; empty with too few. */
export function hourSpread(marks: readonly HourMark[]): readonly GroundPoint[] {
  const ellipse = marks.length >= MIN_SPREAD ? driftEllipse(marks.map((m) => m.at)) : null;
  return ellipse ? ellipsePolygon(ellipse) : [];
}

/** Moves places on a line apart until each is `gap` from the next, keeping their order and their middle. */
export function spreadApart(places: readonly number[], gap: number): number[] {
  const order = places.map((_, i) => i).sort((a, b) => places[a]! - places[b]!);
  const out = [...places];
  let last = -Infinity;
  for (const i of order) {
    last = Math.max(places[i]!, last + gap);
    out[i] = last;
  }
  const pushed = out.reduce((sum, v, i) => sum + v - places[i]!, 0) / Math.max(1, places.length);
  return out.map((v) => v - pushed);
}
