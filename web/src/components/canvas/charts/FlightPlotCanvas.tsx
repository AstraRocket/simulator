import { memo, useId, useMemo } from 'react';
import { polylinePath } from '../../common/svgPath';
import { fmtNum } from '../../../i18n/format';
import { EVENT_ROW_H } from './flightChartAxis';
import { EventMark } from './FlightPlotMarks';
import { pointAt, type PlotEvent, type PlotLine } from './flightPlotLines';
import type { Side, Ticks } from './flightPlotAxes';
import type { PlotBox } from './useFlightPlotView';

/** One piece of an axis title, in its line's color where it has one of its own. */
export interface TitlePart {
  text: string;
  color?: string;
}

export interface PlotEventLabel {
  /** Where the event is, which the name sits over unless it is held at an edge of the picture. */
  x: number;
  hold?: 'start' | 'end';
  text: string;
  row: number;
}

export interface PlotScales {
  X: (v: number) => number;
  /** Left, then right. */
  Y: readonly [(v: number) => number, (v: number) => number];
}

/** About as many characters as fit along an axis, so a long title is cut instead of running off the plot. */
function cut(parts: readonly TitlePart[], room: number): TitlePart[] {
  let left = Math.floor(room / 6);
  const out: TitlePart[] = [];
  for (const p of parts) {
    if (left <= 1) break;
    out.push(p.text.length > left ? { ...p, text: `${p.text.slice(0, left - 1)}…` } : p);
    left -= p.text.length + 2;
  }
  return out;
}

function AxisTitle({
  parts,
  x,
  y,
  room,
  turned,
}: {
  parts: TitlePart[];
  x: number;
  y: number;
  room: number;
  turned?: boolean;
}) {
  return (
    <text
      x={x}
      y={y}
      transform={turned ? `rotate(-90 ${x} ${y})` : undefined}
      textAnchor="middle"
      className="fill-ink-muted text-[11px] font-semibold"
    >
      {cut(parts, room).map((p, i) => (
        <tspan key={i} style={p.color ? { fill: p.color } : undefined}>
          {i ? `; ${p.text}` : p.text}
        </tspan>
      ))}
    </text>
  );
}

/** Everything but the crosshair, memoized: a pointer move re-renders only what follows it. */
export const FlightPlotCanvas = memo(function FlightPlotCanvas({
  box,
  w,
  h,
  scales,
  lines,
  xTicks,
  yTicks,
  xTitle,
  yTitles,
  bands,
  events,
  eventLabels,
  icons,
  points,
  eventName,
}: {
  box: PlotBox;
  w: number;
  h: number;
  scales: PlotScales;
  lines: readonly PlotLine[];
  xTicks: Ticks;
  yTicks: readonly [Ticks, Ticks];
  xTitle: TitlePart[];
  yTitles: readonly [TitlePart[], TitlePart[]];
  bands: readonly { side: Side; lo: number; hi: number; mark: number }[];
  /** Upright lines; empty when the events are symbols or off. */
  events: readonly PlotEvent[];
  eventLabels: readonly PlotEventLabel[];
  /** Symbols on the lines, a list for each line. */
  icons: readonly (readonly PlotEvent[])[];
  points: boolean;
  eventName: (type: string) => string;
}) {
  const clip = `${useId()}-plot`;
  const { X, Y } = scales;
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  const drawn = useMemo(
    () =>
      lines.map((l) => {
        const at = l.xs.map((x, i): [number, number] => [X(x), Y[l.side](l.ys[i]!)]);
        return {
          path: polylinePath(at, 'comma'),
          dots: points
            ? at.flatMap(([x, y]) => (Number.isFinite(x + y) ? [`M${x.toFixed(1)},${y.toFixed(1)}h0`] : [])).join('')
            : '',
        };
      }),
    [lines, X, Y, points],
  );
  const grid = yTicks[0].values.length ? 0 : 1;
  const tick = 'fill-ink-muted text-[10px] tabular-nums';
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <rect x={box.left} y={box.top} width={box.width} height={box.height} />
        </clipPath>
      </defs>
      <rect x={box.left} y={box.top} width={box.width} height={box.height} className="fill-raised/40" />
      {xTicks.values.map((v) => (
        <g key={v}>
          <line x1={X(v)} y1={box.top} x2={X(v)} y2={bottom} className={v ? 'stroke-line/10' : 'stroke-line/30'} />
          <text x={X(v)} y={bottom + 14} textAnchor="middle" className={tick}>
            {fmtNum(v, xTicks.digits)}
          </text>
        </g>
      ))}
      {yTicks[grid].values.map((v) => (
        <line
          key={v}
          x1={box.left}
          y1={Y[grid](v)}
          x2={right}
          y2={Y[grid](v)}
          className={v ? 'stroke-line/10' : 'stroke-line/30'}
        />
      ))}
      {([0, 1] as const).map((side) =>
        yTicks[side].values.map((v) => (
          <text
            key={`${side}:${v}`}
            x={side ? right + 6 : box.left - 6}
            y={Y[side](v) + 3.5}
            textAnchor={side ? 'start' : 'end'}
            className={tick}
          >
            {fmtNum(v, yTicks[side].digits)}
          </text>
        )),
      )}
      <g clipPath={`url(#${clip})`}>
        {bands.map((b, i) => (
          <g key={i}>
            <rect
              x={box.left}
              y={Y[b.side](b.hi)}
              width={box.width}
              height={Math.max(0, Y[b.side](b.lo) - Y[b.side](b.hi))}
              className="fill-warn-400/10"
            />
            <line
              x1={box.left}
              y1={Y[b.side](b.mark)}
              x2={right}
              y2={Y[b.side](b.mark)}
              className="stroke-warn-400/50"
            />
          </g>
        ))}
        {events.map((e, i) => (
          <line
            key={i}
            x1={X(e.time)}
            y1={box.top}
            x2={X(e.time)}
            y2={bottom}
            className="stroke-warn-400/50"
            strokeDasharray="3 2"
          />
        ))}
        {drawn.map((d, i) => (
          <g key={i} fill="none" stroke={lines[i]!.color}>
            <path
              d={d.path}
              data-plot-line
              strokeDasharray={lines[i]!.dash}
              strokeWidth={1.75}
              strokeLinejoin="round"
            />
            {d.dots && <path d={d.dots} data-plot-points strokeWidth={5} strokeLinecap="round" />}
          </g>
        ))}
        {icons.flatMap((list, i) =>
          list.map((e) => {
            const l = lines[i]!;
            const p = pointAt(l, e.time);
            const names = e.types.map(eventName).join(', ');
            return (
              p && (
                <EventMark
                  key={`${i}:${e.time}`}
                  type={e.types.at(-1) ?? ''}
                  x={X(p.x)}
                  y={Y[l.side](p.y)}
                  title={names}
                />
              )
            );
          }),
        )}
      </g>
      <rect x={box.left} y={box.top} width={box.width} height={box.height} className="fill-none stroke-line/20" />
      {eventLabels.map((l, i) => (
        <line
          key={i}
          x1={l.x}
          y1={6 + (l.row + 1) * EVENT_ROW_H}
          x2={l.x}
          y2={box.top}
          className="stroke-warn-400/30"
        />
      ))}
      {eventLabels.map((l, i) => (
        // The halo keeps a name readable where another event's stem passes behind it.
        <text
          key={i}
          x={l.hold === 'start' ? 2 : l.hold === 'end' ? w - 2 : l.x}
          y={4 + (l.row + 1) * EVENT_ROW_H}
          textAnchor={l.hold ?? 'middle'}
          paintOrder="stroke"
          strokeWidth={3}
          strokeLinejoin="round"
          className="fill-warn-400 stroke-surface text-[10px]"
        >
          {l.text}
        </text>
      ))}
      <AxisTitle parts={xTitle} x={box.left + box.width / 2} y={bottom + 31} room={box.width} />
      {yTitles[0].length > 0 && (
        <AxisTitle turned parts={yTitles[0]} x={13} y={box.top + box.height / 2} room={box.height} />
      )}
      {yTitles[1].length > 0 && (
        <AxisTitle turned parts={yTitles[1]} x={w - 6} y={box.top + box.height / 2} room={Math.min(h, box.height)} />
      )}
    </>
  );
});
