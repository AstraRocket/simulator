import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorText } from '../../../i18n/keyedError';
import type { FlightPlot as PlotSettings } from '../../../services/flight/flightPlot';
import { exportFilename, saveBlob } from '../../../services/files/saveFile';
import { useSettings } from '../../../state/useSettings';
import { token } from '../../common/colorTokens';
import { smallButton } from '../../common/smallButton';
import { useElementResize } from '../../common/useElementResize';
import { FlightChartHeader, StageToggles } from './FlightChartControls';
import { FlightPlotSetup } from './FlightPlotSetup';
import { FlightPlotLegend, FlightPlotStage } from './FlightPlotStage';
import { FlightPlotToolbar } from './FlightPlotToolbar';
import { plotImage, plotSvg } from './flightPlotImage';
import type { ChartLayoutProps } from './useChartSeries';
import { resonanceNote } from './resonanceNote';
import { forwardFlightEnd, resonanceFigures } from '../../../services/flight/flightEvents';
import { useDragTableNote } from './useDragTableNote';
import { useFlightPlotFrame } from './useFlightPlotFrame';
import { useFlightPlotHover } from './useFlightPlotHover';
import { useFlightPlotModel } from './useFlightPlotModel';
import { useSavedPlots } from './useSavedPlots';

const MIN_W = 280;
const MIN_H = 260;
const FLOW_H = 420;

/** Every chosen variable in one plot, on a left and a right axis, against time or any other variable. */
export function FlightPlot({ flight, flow, series, maxT, onCsv, filling }: ChartLayoutProps) {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const plot = settings.flightPlot;
  const plots = useSavedPlots(plot, (patch: Partial<PlotSettings>) => update({ flightPlot: { ...plot, ...patch } }));
  const { edit } = plots;
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [{ w, h }, setSize] = useState({ w: 640, h: FLOW_H });
  const [failed, setFailed] = useState<string | null>(null);
  useElementResize(hostRef, (r) => setSize({ w: Math.max(MIN_W, r.width), h: Math.max(MIN_H, r.height) }));

  const model = useFlightPlotModel(flight, series, plot, maxT);
  const frame = useFlightPlotFrame(hostRef, model, { w, h }, maxT);
  const hover = useFlightPlotHover(model, frame, series.selectedBranches[0], maxT);
  const { lines, metas, titled } = model;
  const { ctl } = frame;
  const many = series.selectedBranches.length > 1;

  const first = series.selectedBranches[0];
  const banded = model.bands.length > 0;
  const resonance = useMemo(() => {
    if (!banded) return undefined;
    const end = forwardFlightEnd({ events: flight.result.events ?? [], summary: flight.result.summary });
    return resonanceNote(t, resonanceFigures(first?.series, Number.isFinite(end) ? end : maxT));
  }, [banded, flight, first, maxT, t]);
  const dragNote = useDragTableNote(
    flight.id,
    useMemo(() => [plot.x, ...plot.rows.map((r) => r.key)], [plot.x, plot.rows]),
  );

  const saveImage = async () => {
    const svg = svgRef.current;
    if (!svg) return;
    setFailed(null);
    try {
      const key = lines.map((l) => ({
        name: many ? `${l.branch.name}: ${titled(l.meta)}` : titled(l.meta),
        color: l.color,
        dash: l.dash,
      }));
      const blob = await plotImage(plotSvg(svg, flight.name, plots.name, key), w);
      await saveBlob(blob, exportFilename([flight.name, 'flight'], 'png'));
    } catch (e) {
      setFailed(t('flightPlot.imageFailed', { message: errorText(e, t) }));
    }
  };

  return (
    <div className="@container/plot flex h-full flex-col rounded-xl bg-surface ring-1 ring-line/10">
      <FlightChartHeader
        hoverT={hover.crosshair.hoverT}
        maxT={maxT}
        announcement={hover.announcement}
        zoom={{
          zoomBy: ctl.zoomBy,
          reset: ctl.reset,
          zoomed: ctl.zoomed,
          deepest: ctl.deepest,
          hint: t('flightPlot.zoomHint'),
        }}
        onCsv={onCsv}
        filling={filling}
      >
        <button
          type="button"
          onClick={() => void saveImage()}
          disabled={!lines.length}
          title={t('flightPlot.saveImage')}
          aria-label={t('flightPlot.saveImage')}
          className={smallButton('chip', 'ink')}
        >
          <span aria-hidden>⬇</span> PNG
        </button>
      </FlightChartHeader>
      <StageToggles series={series} dots={false} />
      <FlightPlotToolbar plot={plot} plots={plots} onChange={edit} onPick={ctl.reset} />
      {failed && (
        <p role="alert" className="px-3 pb-2 text-xs text-danger-300">
          {failed}
        </p>
      )}
      {dragNote && <p className="px-3 pb-1 text-[11px] text-ink-faint">{dragNote}</p>}
      <div
        className={`flex flex-col gap-2 @3xl/plot:flex-row ${flow ? '' : 'min-h-0 flex-1 overflow-y-auto @3xl/plot:overflow-visible'}`}
      >
        <div className="flex min-w-0 flex-1 flex-col px-3 pb-3">
          {model.eventsText && <p className="sr-only">{model.eventsText}</p>}
          <FlightPlotStage
            model={model}
            frame={frame}
            hover={hover}
            hostRef={hostRef}
            svgRef={svgRef}
            w={w}
            h={h}
            points={plot.showPoints}
            flow={flow}
            empty={plot.rows.length ? t('flightPlot.notRecorded') : t('flight.pickSeries')}
          />
          {lines.length > 0 && <FlightPlotLegend model={model} hover={hover} />}
          {resonance && <p className="pt-1 text-[10px] text-ink-muted">{resonance}</p>}
        </div>
        {plot.setup && (
          <FlightPlotSetup
            plot={plot}
            plots={plots}
            onChange={edit}
            options={series.plain}
            metaOf={(key) => metas.get(key)}
            xMeta={model.xMeta}
            nameOf={model.nameOf}
            colorOf={(row) => lines.find((l) => l.row === row)?.color ?? token('ink-muted')}
          />
        )}
      </div>
    </div>
  );
}
