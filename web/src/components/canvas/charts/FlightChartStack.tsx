import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { forwardFlightEnd } from '../../../services/flight/flightEvents';
import { EVENT_LABEL, clusterEventLabels } from '../../../services/flight/simReport';
import { PAD_L, PAD_R, PANEL_H, minWindow } from './flightChartAxis';
import { useChartZoom } from './useChartZoom';
import { useChartCrosshair } from './useChartCrosshair';
import type { ChartLayoutProps } from './useChartSeries';
import { useCrosshairAnnouncement } from './useCrosshairAnnouncement';
import { EventLabelStrip } from './FlightChartEvents';
import { eventStripHeight, packEventLabels } from './flightChartEventLabels';
import { ModelKey } from '../../common/ModelKey';
import { FlightChartHeader, SeriesPicker, StageToggles } from './FlightChartControls';
import { FlightChartPanel } from './FlightChartPanel';
import { eventsSummary } from './chartSummary';
import { FlightXYPanel } from './FlightXYPanel';
import { useElementResize } from '../../common/useElementResize';
import { useDragTableNote } from './useDragTableNote';

/** A panel for each series, one above another on a shared time axis. */
export function FlightChartStack({ flight, flow, series, maxT, onCsv, filling }: ChartLayoutProps) {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hostH, setHostH] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  const { branches, selectedBranches, on, activeMetas } = series;

  const iw = w - PAD_L - PAD_R;
  const zoomCtl = useChartZoom(hostRef, maxT, iw);
  const { t0, t1, zoomed, X, invX, localX, zoomAt } = zoomCtl;
  const crosshair = useChartCrosshair(t0, t1);
  const { hoverT, setHoverT } = crosshair;

  useElementResize(hostRef, (r) => {
    setW(Math.max(280, r.width));
    setHostH(r.height);
  });

  const centerT = () => hoverT ?? (t0 + t1) / 2;

  const events = useMemo(
    () =>
      selectedBranches
        // One model's: every model's together would draw each event several times, slightly apart.
        .filter((b) => b.model === selectedBranches[0]?.model)
        .flatMap((b) => b.events)
        .filter((e) => EVENT_LABEL[e.type] && e.time <= maxT),
    [selectedBranches, maxT],
  );

  const clipT = useMemo(() => {
    const end = forwardFlightEnd({ events: flight.result.events ?? [], summary: flight.result.summary });
    return Number.isFinite(end) ? end : maxT;
  }, [flight, maxT]);

  const eventLabels = useMemo(() => {
    const labelW = (type: string) => t(EVENT_LABEL[type] ?? type).length * 5.2 + 10;
    return packEventLabels(clusterEventLabels(events, X), w, labelW);
    // `X` already changes with the window (t0, t1) and the width.
  }, [events, X, w, t]);
  const stripH = eventStripHeight(eventLabels);
  const eventsText = useMemo(() => eventsSummary(t, events, (type) => t(EVENT_LABEL[type] ?? type)), [events, t]);

  const solo = expanded && on.includes(expanded) ? expanded : null;
  const shownMetas = solo ? activeMetas.filter((m) => m.key === solo) : activeMetas;
  // What is left for each chart, less its title and the gap under it.
  const shareH = Math.max(PANEL_H, (hostH - stripH - 18) / Math.max(1, shownMetas.length) - 30);
  const soloH = flow ? 2 * PANEL_H : shareH;
  const panelH = solo ? soloH : filling.fill !== 'none' ? shareH : PANEL_H;
  const toggleExpand = (k: string) => setExpanded(solo === k ? null : k);

  const announcement = useCrosshairAnnouncement(crosshair.keyT, selectedBranches, activeMetas, shownMetas);
  const dragNote = useDragTableNote(
    flight.id,
    shownMetas.map((m) => m.key),
  );

  const onDown = (e: React.PointerEvent) => {
    if (zoomCtl.startPan(e)) setHoverT(null);
  };
  const onMove = (e: React.PointerEvent) => {
    if (zoomCtl.pan(e)) return;
    setHoverT(crosshair.clampT(invX(localX(e.clientX))));
  };

  return (
    <div className="flex h-full flex-col rounded-xl bg-surface ring-1 ring-line/10">
      <FlightChartHeader
        hoverT={hoverT}
        maxT={maxT}
        announcement={announcement}
        zoom={{
          zoomBy: (f) => zoomAt(f, centerT()),
          reset: zoomCtl.reset,
          zoomed,
          deepest: t1 - t0 <= minWindow(maxT) + 1e-9,
        }}
        onCsv={onCsv}
        filling={filling}
      />
      <StageToggles series={series} />
      {branches.length > series.stages.length && (
        <div className="px-3 pt-2">
          <ModelKey items={selectedBranches} />
        </div>
      )}
      <SeriesPicker series={series} />
      <div // eslint-disable-line jsx-a11y-x/no-noninteractive-element-interactions -- a focusable crosshair: the arrows move it, and the group names it without claiming a widget role it does not fit
        ref={hostRef}
        // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- a focusable crosshair: the arrows move it, and the group names it without claiming a widget role it does not fit
        tabIndex={0}
        role="group"
        aria-label={t('flight.crosshairHint')}
        className={`${flow ? '' : 'min-h-0 flex-1 overflow-y-auto'} px-3 pb-3 focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-inset focus-visible:outline-none ${zoomed ? 'cursor-grab' : ''}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={zoomCtl.endPan}
        onPointerCancel={zoomCtl.endPan}
        onFocus={crosshair.onFocus}
        onBlur={crosshair.onBlur}
        onKeyDown={crosshair.onKeyDown}
        onPointerLeave={() => {
          if (!zoomCtl.isPanning()) setHoverT(null);
        }}
      >
        {activeMetas.length === 0 ? (
          <p className="grid h-full place-items-center text-sm text-ink-faint">{t('flight.pickSeries')}</p>
        ) : (
          <>
            {eventsText && <p className="sr-only">{eventsText}</p>}
            {dragNote && <p className="pt-1 text-[11px] text-ink-faint">{dragNote}</p>}
            {stripH > 0 && <EventLabelStrip labels={eventLabels} w={w} stripH={stripH} t={t} />}
            {shownMetas.map((m) =>
              m.xy ? (
                <FlightXYPanel
                  key={m.key}
                  meta={m}
                  branches={selectedBranches}
                  w={w}
                  height={panelH}
                  hoverT={hoverT}
                  expanded={solo === m.key}
                  onToggleExpand={() => toggleExpand(m.key)}
                />
              ) : (
                <FlightChartPanel
                  key={m.key}
                  meta={m}
                  branches={selectedBranches}
                  w={w}
                  X={X}
                  hoverT={hoverT}
                  clipT={clipT}
                  events={events}
                  height={panelH}
                  expanded={solo === m.key}
                  onToggleExpand={() => toggleExpand(m.key)}
                />
              ),
            )}
          </>
        )}
      </div>
    </div>
  );
}
