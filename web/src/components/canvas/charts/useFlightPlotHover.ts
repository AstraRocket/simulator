import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { withFixedUnit } from '../../../i18n/format';
import { crosshairReadout } from './chartSummary';
import { traceLabel, type Branch } from './flightChartTraces';
import { plotEvents, pointAt } from './flightPlotLines';
import { useChartCrosshair } from './useChartCrosshair';
import type { FlightPlotFrame } from './useFlightPlotFrame';
import type { FlightPlotModel } from './useFlightPlotModel';

/** The crosshair: a moment of the flight, every line's point at it, and the line nearest the pointer. */
export function useFlightPlotHover(
  { lines, timeX, wanted, digits, unitOf }: FlightPlotModel,
  { box, ctl, shown, scales }: FlightPlotFrame,
  first: Branch | undefined,
  maxT: number,
) {
  const { t } = useTranslation();
  const timeText = (at: number) => withFixedUnit(at, t('units.second'), 2);
  const crosshair = useChartCrosshair(timeX ? shown.x.min : 0, timeX ? shown.x.max : maxT);
  const { hoverT, keyT, setHoverT } = crosshair;
  const [near, setNear] = useState(0);
  const here = hoverT == null ? [] : lines.map((l) => pointAt(l, hoverT));

  const onMove = (e: ReactPointerEvent) => {
    if (ctl.onMove(e)) return;
    const p = ctl.at(e);
    if (p.x < box.left || p.x > box.left + box.width || p.y < box.top || p.y > box.top + box.height) {
      setHoverT(null);
      return;
    }
    const at = crosshair.clampT(shown.x.min + ((p.x - box.left) / box.width) * (shown.x.max - shown.x.min));
    let time: number | null = timeX ? at : null;
    let best = Infinity;
    let line = 0;
    lines.forEach((l, i) => {
      const test = (x: number, y: number, when: number) => {
        const d = Math.hypot(scales.X(x) - p.x, scales.Y[l.side](y) - p.y);
        if (d < best) [best, line, time] = [d, i, when];
      };
      if (timeX) {
        const q = pointAt(l, at);
        if (q) test(q.x, q.y, at);
      } else l.xs.forEach((x, k) => test(x, l.ys[k]!, l.time[k]!));
    });
    setNear(line);
    setHoverT(time);
  };

  const nearest = here[near] ? near : here.findIndex((p) => p);
  const tipLine = lines[nearest];
  const tipAt = here[nearest];
  const tip = hoverT != null && tipLine && tipAt ? { line: tipLine, at: tipAt } : null;
  const tipEvents =
    tip && hoverT != null
      ? plotEvents(tip.line.branch.events, wanted).find(
          (e) => Math.abs(e.time - hoverT) <= (timeX ? ((shown.x.max - shown.x.min) / box.width) * 5 : 0.05),
        )
      : undefined;

  const announcement =
    keyT == null
      ? ''
      : crosshairReadout(
          `${t('flight.time')} ${timeText(keyT)}`,
          lines
            .filter((l) => l.branch === first)
            .map((l) => ({
              label: traceLabel(l.meta, t),
              value: pointAt(l, keyT)?.y ?? null,
              digits: digits.get(l.row) ?? 2,
              unit: unitOf(l.meta),
            })),
        );
  return { crosshair, here, nearest, tip, tipEvents, announcement, timeText, onMove };
}

export type FlightPlotHover = ReturnType<typeof useFlightPlotHover>;
