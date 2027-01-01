import type { PlotAxis, PlotLineStyle, PlotRow } from '../../../services/flight/flightPlot';
import { unitScope } from '../../../prefs/units';
import type { Units } from '../../../prefs/useUnits';
import { lerpAt } from '../../../services/flight/interpolate';
import { assignSides, fitAxes, type AxisRange, type Extent, type Side } from './flightPlotAxes';
import { DASHES, lineStyle, traceOffset, traceScale, type Branch, type Meta } from './flightChartTraces';

export const TIME_META: Meta = { key: 'time', label: 'flight.time', unit: 's', digits: 2 };

/** Its own unit chip where it shares none with a results tile. */
export const plotMeta = (m: Meta): Meta =>
  m.quantity && !m.times && !m.scope ? { ...m, scope: unitScope('plot', m.key) } : m;

const LINE_DASH: Record<PlotLineStyle, string | undefined> = {
  solid: undefined,
  dashed: '6 4',
  dotted: '2 3',
  dashdot: '8 3 2 3',
};

export interface PlotLine {
  /** Its row in the setup panel. */
  row: number;
  branch: Branch;
  meta: Meta;
  side: Side;
  color: string;
  dash: string | undefined;
  /** In display units; NaN where the flight has no value, which breaks the line. */
  time: number[];
  xs: number[];
  ys: number[];
}

export interface PlotData {
  lines: PlotLine[];
  x: AxisRange;
  /** Left, then right; NaN with nothing on it. */
  y: [AxisRange, AxisRange];
  sides: Side[];
}

const values = (b: Branch, m: Meta, u: Units): number[] => {
  const scale = traceScale(m, u);
  const offset = traceOffset(m, u);
  const raw = b.series[m.key] ?? [];
  return (b.series.time ?? []).map((_, i) => {
    const v = raw[i];
    return v == null || !Number.isFinite(v) ? NaN : v * scale + offset;
  });
};

function extentOf(lists: readonly number[][]): Extent {
  const e = { min: NaN, max: NaN };
  for (const list of lists)
    for (const v of list) {
      if (v < e.min || (Number.isNaN(e.min) && !Number.isNaN(v))) e.min = v;
      if (v > e.max || (Number.isNaN(e.max) && !Number.isNaN(v))) e.max = v;
    }
  return e;
}

const WANTED: Record<PlotAxis, Side | null> = { auto: null, left: 0, right: 1 };

/** `n` is the line's place among every line, hidden stages included, so hiding one recolors nothing. */
function look(row: PlotRow, n: number, branchAt: number): { color: string; dash: string | undefined } {
  const own = lineStyle(n);
  // One chosen color for every stage leaves the dashes to tell them apart.
  const dash = row.color ? (branchAt ? DASHES[(branchAt - 1) % DASHES.length] : undefined) : own.dash;
  return { color: row.color ?? own.color, dash: row.line ? LINE_DASH[row.line] : dash };
}

/** `metas[i]` is row i's variable, undefined where this flight did not record it. */
export function plotData(
  rows: readonly PlotRow[],
  metas: readonly (Meta | undefined)[],
  xMeta: Meta,
  branches: readonly Branch[],
  shown: readonly Branch[],
  maxT: number,
  u: Units,
): PlotData {
  const xs = shown.map((b) => values(b, xMeta, u));
  const drawn = rows.flatMap((row, i) => {
    const meta = metas[i];
    if (!meta) return [];
    return shown.map((branch, k) => {
      const at = branches.indexOf(branch);
      return {
        row: i,
        branch,
        meta,
        ...look(row, i * branches.length + at, at),
        time: branch.series.time ?? [],
        xs: xs[k] ?? [],
        ys: values(branch, meta, u),
      };
    });
  });
  // As on desktop, the first stage settles the automatic axes and every stage then has to fit.
  const first = rows.map((_, i) =>
    extentOf(drawn.filter((l) => l.row === i && l.branch === shown[0]).map((l) => l.ys)),
  );
  const every = rows.map((_, i) => extentOf(drawn.filter((l) => l.row === i).map((l) => l.ys)));
  const sides = assignSides(
    first,
    rows.map((r) => WANTED[r.axis]),
  );
  const x = xMeta.key === 'time' ? { min: 0, max: maxT } : extentOf(xs);
  const pad = xMeta.key === 'time' ? 0 : (x.max - x.min) * 0.03 || 1;
  return {
    lines: drawn.map((l) => ({ ...l, side: sides[l.row]! })),
    x: Number.isNaN(x.min) ? { min: 0, max: 1 } : { min: x.min - pad, max: x.max + pad },
    y: fitAxes(every, sides),
    sides,
  };
}

/** The line's point at a time; null outside its own stage's flight or where it has no value. */
export function pointAt(l: Pick<PlotLine, 'time' | 'xs' | 'ys'>, t: number): { x: number; y: number } | null {
  const last = l.time.length - 1;
  if (last < 0 || t < l.time[0]! || t > l.time[last]!) return null;
  const x = lerpAt(l.time, l.xs, t);
  const y = lerpAt(l.time, l.ys, t);
  return x != null && y != null && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

export interface PlotEvent {
  time: number;
  types: string[];
}

/** Events at most 0.05 s apart share one mark, as on desktop. */
export function plotEvents(
  events: readonly { type: string; time: number }[],
  wanted: ReadonlySet<string>,
): PlotEvent[] {
  const out: PlotEvent[] = [];
  const sorted = events.filter((e) => wanted.has(e.type) && Number.isFinite(e.time)).sort((a, b) => a.time - b.time);
  for (const e of sorted) {
    const last = out[out.length - 1];
    if (last && e.time - last.time <= 0.05) {
      if (!last.types.includes(e.type)) last.types.push(e.type);
    } else out.push({ time: e.time, types: [e.type] });
  }
  return out;
}
