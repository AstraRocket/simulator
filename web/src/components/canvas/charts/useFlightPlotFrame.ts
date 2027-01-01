import { useMemo, type RefObject } from 'react';
import { fmtNum } from '../../../i18n/format';
import type { PlotEventLabel, PlotScales } from './FlightPlotCanvas';
import { EVENT_ROW_H } from './flightChartAxis';
import { axisTicks, type Side } from './flightPlotAxes';
import type { FlightPlotModel } from './useFlightPlotModel';
import { useFlightPlotView } from './useFlightPlotView';

const X_AXIS_H = 38;
const MAX_LABEL_ROWS = 4;

/** Room for an axis's numbers and its turned title. */
const gutter = (labels: readonly string[]) => 26 + 6 * labels.reduce((n, l) => Math.max(n, l.length), 2);

/** Each label in the first row where it clears the one before, held inside a picture `w` wide. */
export function packLabels(
  events: readonly { x: number; text: string }[],
  from: number,
  to: number,
  w: number,
): PlotEventLabel[] {
  const ends: number[] = [];
  return events
    .filter((e) => e.x >= from - 1 && e.x <= to + 1)
    .map((e) => {
      const half = e.text.length * 3 + 4;
      const hold = e.x < half ? 'start' : e.x > w - half ? 'end' : undefined;
      const left = hold === 'start' ? 0 : hold === 'end' ? w - 2 * half : e.x - half;
      let row = ends.findIndex((end) => end <= left);
      if (row < 0) row = ends.length;
      ends[row] = left + 2 * half;
      return { ...e, hold, row };
    });
}

/** Where the plot sits in its `w` by `h` host, the part of it shown, and the scales, ticks and labels that follow. */
export function useFlightPlotFrame(
  hostRef: RefObject<HTMLDivElement | null>,
  { data, symbols, marked, eventName }: FlightPlotModel,
  { w, h }: { w: number; h: number },
  maxT: number,
) {
  // The label rows are settled on the whole flight, so zooming does not move the plot.
  const roughLabels = useMemo(
    () =>
      symbols
        ? []
        : packLabels(
            marked.map((e) => ({
              x: 60 + (e.time / maxT) * (w - 120),
              text: e.types.map(eventName).join(', '),
            })),
            0,
            w,
            w,
          ),
    [symbols, marked, maxT, w, eventName],
  );
  const labelRows = Math.min(
    MAX_LABEL_ROWS,
    roughLabels.reduce((n, l) => Math.max(n, l.row + 1), 0),
  );
  const top = 10 + (labelRows ? labelRows * EVENT_ROW_H + 4 : 0);
  const height = Math.max(80, h - top - X_AXIS_H);

  // The whole range's numbers set the gutters, so zooming does not resize the plot either.
  const gutters = useMemo(
    () =>
      data.y.map((a) => {
        const ticks = axisTicks(a.min, a.max, height / 44);
        return ticks.values.length ? gutter(ticks.values.map((v) => fmtNum(v, ticks.digits))) + 12 : 14;
      }),
    [data.y, height],
  );
  const box = useMemo(
    () => ({ left: gutters[0]!, top, width: Math.max(60, w - gutters[0]! - gutters[1]!), height }),
    [gutters, top, w, height],
  );

  const ctl = useFlightPlotView(hostRef, box);
  const { view } = ctl;
  const shown = useMemo(() => {
    const part = (a: { min: number; max: number }, [p, q]: readonly [number, number]) => ({
      min: a.min + (a.max - a.min) * p,
      max: a.min + (a.max - a.min) * q,
    });
    return { x: part(data.x, view.x), y: [part(data.y[0], view.y), part(data.y[1], view.y)] as const };
  }, [data, view]);
  const scales = useMemo<PlotScales>(() => {
    const y = (side: Side) => (v: number) =>
      box.top + (1 - (v - shown.y[side].min) / (shown.y[side].max - shown.y[side].min)) * box.height;
    return {
      X: (v) => box.left + ((v - shown.x.min) / (shown.x.max - shown.x.min)) * box.width,
      Y: [y(0), y(1)],
    };
  }, [box, shown]);
  const xTicks = useMemo(() => axisTicks(shown.x.min, shown.x.max, box.width / 90), [shown, box]);
  const yTicks = useMemo(
    () =>
      [
        axisTicks(shown.y[0].min, shown.y[0].max, box.height / 44),
        axisTicks(shown.y[1].min, shown.y[1].max, box.height / 44),
      ] as const,
    [shown, box],
  );
  const eventLabels = useMemo(
    () =>
      symbols
        ? []
        : packLabels(
            marked.map((e) => ({ x: scales.X(e.time), text: e.types.map(eventName).join(', ') })),
            box.left,
            box.left + box.width,
            w,
          ).filter((l) => l.row < labelRows),
    [symbols, marked, scales, box, eventName, labelRows, w],
  );

  return { box, ctl, shown, scales, xTicks, yTicks, eventLabels };
}

export type FlightPlotFrame = ReturnType<typeof useFlightPlotFrame>;
