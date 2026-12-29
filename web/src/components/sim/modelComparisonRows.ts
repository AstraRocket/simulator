import type { FlightResult } from '../../engine/types';
import type { Units } from '../../prefs/useUnits';
import { comparedCell, type ComparedCell } from './comparedCell';
import { RESULT_COLUMNS, resultCell, simColumnLabel } from './simColumns';

type T = Parameters<typeof simColumnLabel>[1];

export interface ComparisonRow {
  id: string;
  label: string;
  /** One per flight. */
  cells: ComparedCell[];
}

/** The figures of one simulation's flights under each aerodynamic model, as text in the screen's units. */
export function modelComparisonRows(
  flights: readonly { result: FlightResult }[],
  ownIndex: number,
  t: T,
  u: Units,
): ComparisonRow[] {
  return RESULT_COLUMNS.flatMap((col) => {
    const cell = resultCell(col.id, u, t);
    const values = flights.map((f) => col.value(f.result.summary, f.result));
    if (!cell || values.every((v) => v === undefined || (v === null && !col.never))) return [];
    const own = values[ownIndex];
    const cells = values.map((v) => {
      if (v === null && col.never) return { value: t(col.never), diff: null };
      const { value, diff } = comparedCell(v, own, cell.fmt);
      return { value: v == null ? value : `${value} ${cell.sym}`.trim(), diff };
    });
    return [{ id: col.id, label: simColumnLabel(col.id, t, u), cells }];
  });
}
