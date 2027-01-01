import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { NO_VALUE } from '../../../i18n/noValue';
import { CrosshairLine } from './FlightChartHover';
import { FlightPlotCanvas } from './FlightPlotCanvas';
import { traceLabel } from './flightChartTraces';
import type { PlotEvent } from './flightPlotLines';
import type { FlightPlotFrame } from './useFlightPlotFrame';
import type { FlightPlotHover } from './useFlightPlotHover';
import type { FlightPlotModel } from './useFlightPlotModel';

const NO_EVENTS: readonly PlotEvent[] = [];

interface Parts {
  model: FlightPlotModel;
  frame: FlightPlotFrame;
  hover: FlightPlotHover;
}

/** The plot itself and everything done to it with the pointer or the keyboard. */
export function FlightPlotStage({
  model,
  frame,
  hover,
  hostRef,
  svgRef,
  w,
  h,
  points,
  flow,
  empty,
}: Parts & {
  hostRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
  w: number;
  h: number;
  points: boolean;
  flow: boolean;
  /** Said when there is no line to draw. */
  empty: string;
}) {
  const { t } = useTranslation();
  const { lines, symbols, marked } = model;
  const { box, ctl, scales } = frame;
  const { crosshair, onMove } = hover;
  const { setHoverT } = crosshair;
  return (
    <div // eslint-disable-line jsx-a11y-x/no-noninteractive-element-interactions -- a focusable crosshair: the arrows move it, and the group names it without claiming a widget role it does not fit
      ref={hostRef}
      // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- a focusable crosshair: the arrows move it, and the group names it without claiming a widget role it does not fit
      tabIndex={0}
      role="group"
      aria-label={t('flight.crosshairHint')}
      className={`relative select-none overflow-hidden focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:outline-none ${flow ? 'h-[420px]' : 'min-h-[260px] flex-1'} ${ctl.zoomed ? 'touch-none' : 'touch-pan-y'} ${lines.length ? 'cursor-crosshair' : ''}`}
      onPointerDown={(e) => {
        if (lines.length && ctl.onDown(e)) setHoverT(null);
      }}
      onPointerMove={onMove}
      onPointerUp={ctl.onUp}
      onPointerCancel={ctl.onCancel}
      onPointerLeave={() => {
        if (!ctl.busy()) setHoverT(null);
      }}
      onDoubleClick={ctl.reset}
      onFocus={(e) => {
        // A press focuses too, and the pointer places the crosshair then.
        if (e.currentTarget.matches(':focus-visible')) crosshair.onFocus();
      }}
      onBlur={crosshair.onBlur}
      onKeyDown={crosshair.onKeyDown}
    >
      {lines.length === 0 ? (
        <p className="grid h-full place-items-center text-sm text-ink-faint">{empty}</p>
      ) : (
        <>
          <svg
            ref={svgRef}
            width={w}
            height={h}
            role="img"
            aria-label={model.summary}
            className="absolute left-0 top-0 block"
          >
            <FlightPlotCanvas
              box={box}
              w={w}
              h={h}
              scales={scales}
              lines={lines}
              xTicks={frame.xTicks}
              yTicks={frame.yTicks}
              xTitle={model.xTitle}
              yTitles={model.yTitles}
              bands={model.bands}
              events={symbols ? NO_EVENTS : marked}
              eventLabels={frame.eventLabels}
              icons={model.icons}
              points={points}
              eventName={model.eventName}
            />
            <HoverMarks model={model} frame={frame} hover={hover} />
          </svg>
          <HoverCard model={model} frame={frame} hover={hover} w={w} />
        </>
      )}
    </div>
  );
}

function HoverMarks({ model: { lines, timeX }, frame: { box, ctl, scales }, hover }: Parts) {
  const { here, nearest } = hover;
  const { hoverT } = hover.crosshair;
  const { drag } = ctl;
  return (
    <g data-plot-hover pointerEvents="none">
      {hoverT != null && timeX && <CrosshairLine x={scales.X(hoverT)} top={box.top} bottom={box.top + box.height} />}
      {here.map((p, i) => {
        if (!p) return null;
        const [x, y] = [scales.X(p.x), scales.Y[lines[i]!.side](p.y)];
        const inside =
          x >= box.left - 1 && x <= box.left + box.width + 1 && y >= box.top - 1 && y <= box.top + box.height + 1;
        return inside ? <circle key={i} cx={x} cy={y} r={i === nearest ? 4 : 3} fill={lines[i]!.color} /> : null;
      })}
      {drag && (
        <rect
          x={Math.min(drag.from.x, drag.to.x)}
          y={Math.min(drag.from.y, drag.to.y)}
          width={Math.abs(drag.to.x - drag.from.x)}
          height={Math.abs(drag.to.y - drag.from.y)}
          className="fill-accent-500/15 stroke-accent-500"
        />
      )}
    </g>
  );
}

function HoverCard({ model, frame: { box, scales }, hover, w }: Parts & { w: number }) {
  const { t } = useTranslation();
  const { tip, tipEvents, timeText } = hover;
  const { hoverT } = hover.crosshair;
  const { timeX, xMeta, xText, valueText, lineName, eventName } = model;
  if (!tip || hoverT == null) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 rounded-lg bg-raised/95 px-2 py-1.5 text-[11px] leading-snug text-ink-soft shadow-xl ring-1 ring-line/15"
      style={{
        top: Math.min(box.top + box.height - 60, Math.max(4, scales.Y[tip.line.side](tip.at.y) - 30)),
        ...(scales.X(tip.at.x) > w / 2 ? { right: w - scales.X(tip.at.x) + 12 } : { left: scales.X(tip.at.x) + 12 }),
      }}
    >
      <p className="font-semibold text-ink-strong">{lineName(tip.line)}</p>
      {tipEvents && <p className="text-warn-400">{tipEvents.types.map(eventName).join(', ')}</p>}
      <p className="tabular-nums">{valueText(tip.line, tip.at.y)}</p>
      {!timeX && (
        <p className="tabular-nums">
          {traceLabel(xMeta, t)}: {xText(tip.at.x)}
        </p>
      )}
      <p className="tabular-nums">
        {t('flight.time')}: {timeText(hoverT)}
      </p>
    </div>
  );
}

/** A key to the lines, which reads each one's value while the crosshair is out. */
export function FlightPlotLegend({ model: { lines, lineName, valueText }, hover }: Omit<Parts, 'frame'>) {
  const { here } = hover;
  const { hoverT } = hover.crosshair;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-[11px] text-ink-soft">
      {lines.map((l, i) => {
        const p = here[i];
        return (
          <li key={`${l.row}:${l.branch.key}`} className="flex h-4 items-center gap-1.5">
            <svg aria-hidden width={26} height={8} className="shrink-0">
              <line x1={0} y1={4} x2={26} y2={4} stroke={l.color} strokeWidth={2.5} strokeDasharray={l.dash} />
            </svg>
            {lineName(l)}
            {/* Always there, so the key keeps its rows and the plot its height as values come and go. */}
            <span className="inline-block min-w-16 font-semibold tabular-nums text-ink-strong">
              {hoverT == null ? '' : p ? valueText(l, p.y) : NO_VALUE}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
