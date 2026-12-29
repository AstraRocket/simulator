import type { FlightResult } from '../../engine/types';
import { fmtNum, stageLabel } from '../../i18n/format';
import type { Units } from '../../prefs/useUnits';
import { componentName } from '../../services/app/warningText';
import { EVENT_NAME, eventRows, type EventRow } from '../../services/flight/flightEvents';
import { must } from '../../services/app/must';
import { eventUnits } from './flightSheet';
import { comparedCell, type ComparedCell } from './comparedCell';

type T = (key: string, opts?: Record<string, unknown>) => string;

export interface EventFigure {
  id: 'time' | 'altitude' | 'velocity' | 'vertical' | 'horizontal' | 'range';
  label: string;
  unit: string;
}

export interface ComparedEvent {
  key: string;
  event: string;
  source: string;
  stage: string;
  /** By figure, then by flight; null for a flight without the event. */
  cells: (ComparedCell | null)[][];
}

/** One simulation's flight events under each aerodynamic model, matched up, as text in the events table's units. */
export function eventComparison(
  flights: readonly { result: FlightResult }[],
  ownIndex: number,
  t: T,
  u: Units,
): { figures: EventFigure[]; events: ComparedEvent[] } {
  const { alt, spd, rng } = eventUnits(u);
  const speed = (v: number) => spd.fmt(v, 1);
  const figures: (EventFigure & { fmt: (v: number) => string })[] = [
    { id: 'time', label: t('flight.time'), unit: t('units.second'), fmt: (v) => fmtNum(v, 2) },
    { id: 'altitude', label: t('flight.altitude'), unit: alt.sym, fmt: (v) => alt.fmt(v) },
    { id: 'velocity', label: t('flight.velocity'), unit: spd.sym, fmt: speed },
    { id: 'vertical', label: t('csv.head.verticalVelocity'), unit: spd.sym, fmt: speed },
    { id: 'horizontal', label: t('csv.head.horizontalVelocity'), unit: spd.sym, fmt: speed },
    { id: 'range', label: t('flight.range'), unit: rng.sym, fmt: (v) => rng.fmt(v) },
  ];

  // The same event of the same part, counted where it happens more than once.
  const matched = new Map<string, (EventRow | undefined)[]>();
  flights.forEach((f, i) => {
    const seen = new Map<string, number>();
    for (const r of eventRows(f.result)) {
      const what = `${r.branch}|${r.type}|${r.source ?? ''}`;
      const nth = seen.get(what) ?? 0;
      seen.set(what, nth + 1);
      const key = `${what}|${nth}`;
      const rows = matched.get(key) ?? flights.map(() => undefined);
      rows[i] = r;
      matched.set(key, rows);
    }
  });

  const staged = flights.some((f) => (f.result.branches?.length ?? 0) > 1);
  const events = [...matched]
    .map(([key, rows]) => ({ key, rows, first: must(rows[ownIndex] ?? rows.find(Boolean), 'a flight with the event') }))
    .sort((a, b) => a.first.time - b.first.time)
    .map(({ key, rows, first }) => ({
      key,
      event: t(EVENT_NAME[first.type] ?? first.type),
      source: first.source ? componentName(first.source, t) : '',
      stage: staged ? stageLabel(t, first.branch, first.branchName) : '',
      cells: figures.map((f) => rows.map((r) => (r ? comparedCell(r[f.id], rows[ownIndex]?.[f.id], f.fmt) : null))),
    }));
  return { figures: figures.map(({ id, label, unit }) => ({ id, label, unit })), events };
}
