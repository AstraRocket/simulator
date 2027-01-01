import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { fmtNum, ladderDigits, withUnit } from '../../../i18n/format';
import { useUnits } from '../../../prefs/useUnits';
import { EVENT_NAME } from '../../../services/flight/eventNames';
import { otherColumn, seriesColumn } from '../../../services/flight/flightColumns';
import type { FlightPlot } from '../../../services/flight/flightPlot';
import { must } from '../../../services/app/must';
import type { TitlePart } from './FlightPlotCanvas';
import { eventsSummary, timeSeriesSummary, xySummary } from './chartSummary';
import { traceLabel, traceUnit, type ChartFlight, type Meta } from './flightChartTraces';
import type { Side } from './flightPlotAxes';
import { TIME_META, plotData, plotEvents, plotMeta, type PlotLine } from './flightPlotLines';
import type { ChartSeries } from './useChartSeries';

/** What the combined plot shows and says: its lines, axes' ranges, events, names and values, before any zoom. */
export function useFlightPlotModel(flight: ChartFlight, series: ChartSeries, plot: FlightPlot, maxT: number) {
  const { t } = useTranslation();
  const u = useUnits();
  const { branches, selectedBranches, plain } = series;
  const { expressions } = flight.result;
  const metas = useMemo(() => new Map(plain.map((m) => [m.key, plotMeta(m)])), [plain]);
  const nameOf = (key: string) => {
    if (key === TIME_META.key) return t('flight.time');
    const c = seriesColumn(key) ?? otherColumn(key, expressions);
    return c.labelKey ? t(c.labelKey) : (c.label ?? key);
  };
  const xMeta: Meta = useMemo(
    () => (plot.x === TIME_META.key ? TIME_META : (metas.get(plot.x) ?? { ...TIME_META, key: plot.x, unit: '' })),
    [plot.x, metas],
  );
  const timeX = plot.x === TIME_META.key;

  const data = useMemo(
    () =>
      plotData(
        plot.rows,
        plot.rows.map((r) => metas.get(r.key)),
        xMeta,
        branches,
        selectedBranches,
        maxT,
        u,
      ),
    [plot.rows, metas, xMeta, branches, selectedBranches, maxT, u],
  );
  const { lines } = data;

  const unitOf = useCallback((m: Meta) => traceUnit(m, u, t), [u, t]);
  const titled = useCallback(
    (m: Meta): string => {
      const unit = unitOf(m);
      return unit ? `${traceLabel(m, t)} (${unit})` : traceLabel(m, t);
    },
    [unitOf, t],
  );
  const many = selectedBranches.length > 1;
  const lineName = useCallback(
    (l: PlotLine) => (many ? `${l.branch.name}: ${traceLabel(l.meta, t)}` : traceLabel(l.meta, t)),
    [many, t],
  );

  const eventName = useCallback((type: string) => t(EVENT_NAME[type] ?? type), [t]);
  const wanted = useMemo(() => new Set(plot.showEvents ? plot.events : []), [plot.showEvents, plot.events]);
  const symbols = plot.icons || !timeX;
  const marked = useMemo(
    () =>
      plotEvents(
        // One model's: every model's together would draw each event several times, slightly apart.
        selectedBranches.filter((b) => b.model === selectedBranches[0]?.model).flatMap((b) => b.events),
        wanted,
      ),
    [selectedBranches, wanted],
  );
  const icons = useMemo(
    () => (symbols ? lines.map((l) => plotEvents(l.branch.events, wanted)) : []),
    [symbols, lines, wanted],
  );

  const xTitle = useMemo<TitlePart[]>(
    () => [{ text: metas.has(plot.x) || timeX ? titled(xMeta) : plot.x }],
    [metas, plot.x, timeX, titled, xMeta],
  );
  const yTitles = useMemo(() => {
    const side = (s: Side): TitlePart[] => {
      const seen = new Map<number, TitlePart>();
      for (const l of lines)
        if (l.side === s && !seen.has(l.row))
          seen.set(l.row, { text: titled(l.meta), ...(!many && { color: l.color }) });
      return [...seen.values()];
    };
    return [side(0), side(1)] as const;
  }, [lines, titled, many]);
  const bands = useMemo(() => {
    const out = new Map<number, { side: Side; lo: number; hi: number; mark: number }>();
    for (const l of lines) if (l.meta.band) out.set(l.row, { side: l.side, ...l.meta.band });
    return [...out.values()];
  }, [lines]);

  /** The decimals each variable reads in, by its own span rather than its axis's. */
  const digits = useMemo(() => {
    const span = new Map<number, [number, number]>();
    for (const l of lines) {
      const s = span.get(l.row) ?? [Infinity, -Infinity];
      for (const v of l.ys) {
        if (v < s[0]) s[0] = v;
        if (v > s[1]) s[1] = v;
      }
      span.set(l.row, s);
    }
    return new Map([...span].map(([k, [lo, hi]]) => [k, hi >= lo ? ladderDigits(hi - lo) : 2]));
  }, [lines]);
  const valueText = (l: PlotLine, y: number) => withUnit(fmtNum(y, digits.get(l.row) ?? 2), unitOf(l.meta));
  const xText = (x: number) => withUnit(fmtNum(x, ladderDigits(data.x.max - data.x.min)), unitOf(xMeta));

  const summary = usePlotSummary(lines, digits, timeX, xMeta, data.x);
  const eventsText = useMemo(
    () =>
      eventsSummary(
        t,
        marked.flatMap((e) => e.types.map((type) => ({ type, time: e.time }))),
        eventName,
      ),
    [t, marked, eventName],
  );

  return {
    metas,
    nameOf,
    xMeta,
    timeX,
    data,
    lines,
    unitOf,
    titled,
    lineName,
    eventName,
    wanted,
    symbols,
    marked,
    icons,
    xTitle,
    yTitles,
    bands,
    digits,
    valueText,
    xText,
    summary,
    eventsText,
  };
}

export type FlightPlotModel = ReturnType<typeof useFlightPlotModel>;

/** The picture in words, a sentence for each variable. */
function usePlotSummary(
  lines: readonly PlotLine[],
  digits: ReadonlyMap<number, number>,
  timeX: boolean,
  xMeta: Meta,
  x: { min: number; max: number },
): string {
  const { t } = useTranslation();
  const u = useUnits();
  return useMemo(() => {
    const unitOf = (m: Meta) => traceUnit(m, u, t);
    const rows = new Map<number, PlotLine[]>();
    for (const l of lines) rows.set(l.row, [...(rows.get(l.row) ?? []), l]);
    return [...rows.values()]
      .map((list) => {
        const { meta, row } = must(list[0], 'a row has a line');
        const stages = list.map((l) => {
          const keep = l.ys.flatMap((y, i) => (Number.isNaN(y) || Number.isNaN(l.xs[i]!) ? [] : [i]));
          return { name: l.branch.name, xs: keep.map((i) => l.xs[i]!), ys: keep.map((i) => l.ys[i]!) };
        });
        const d = digits.get(row) ?? 2;
        return timeX
          ? timeSeriesSummary(t, traceLabel(meta, t), unitOf(meta), d, !!meta.level, stages)
          : xySummary(t, t('flight.yAgainstX', { y: traceLabel(meta, t), x: traceLabel(xMeta, t) }), stages, {
              y: (v) => withUnit(fmtNum(v, d), unitOf(meta)),
              x: (v) => withUnit(fmtNum(v, ladderDigits(x.max - x.min)), unitOf(xMeta)),
            });
      })
      .join('. ');
  }, [lines, digits, timeX, t, u, xMeta, x]);
}
