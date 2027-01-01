import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { withFixedUnit } from '../../../i18n/format';
import { SERIES, pairKey, traceLabel } from './flightChartTraces';
import { CustomExpressionsDialog } from '../../sim/CustomExpressionsDialog';
import { PLOT_LAYOUTS } from '../../../services/flight/flightPlot';
import { useSettings } from '../../../state/useSettings';
import { FillButtons } from '../../common/FillArea';
import type { FillState } from '../../common/useFill';
import { Segmented } from '../../common/Segmented';
import { ToggleButton } from '../../common/ToggleButton';
import { smallButton } from '../../common/smallButton';
import type { ChartSeries, StageToggle } from './useChartSeries';

const PAIR = '__pair';
const EXPRESSIONS = '__expressions';

/** `zoomBy` takes what the visible span is multiplied by; `deepest` is as far in as it goes. */
export interface ChartZoomButtons {
  zoomBy: (factor: number) => void;
  reset: () => void;
  zoomed: boolean;
  deepest: boolean;
  /** The + button's tooltip, where there is more to say than its name. */
  hint?: string;
}

export function FlightChartHeader({
  hoverT,
  maxT,
  announcement,
  zoom,
  onCsv,
  filling,
  children,
}: {
  hoverT: number | null;
  maxT: number;
  announcement: string;
  zoom: ChartZoomButtons;
  onCsv: () => void;
  filling: FillState;
  /** More buttons, before the CSV one. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const plot = settings.flightPlot;
  const zBtn = smallButton('chip', 'ink');
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3">
      <div className="flex items-center gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t('view.flight')}</h2>
        <Segmented
          options={PLOT_LAYOUTS}
          value={plot.layout}
          onChange={(layout) => update({ flightPlot: { ...plot, layout } })}
          fmt={(v) => t(`flightPlot.layout.${v}`)}
          title={(v) => t(`flightPlot.layoutTitle.${v}`)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs tabular-nums text-ink-muted">
          {t('flight.time')} {withFixedUnit(hoverT ?? maxT, t('units.second'), hoverT != null ? 2 : 1)}
        </span>
        <span className="sr-only" role="status" aria-live="polite">
          {announcement}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => zoom.zoomBy(0.6)}
            disabled={zoom.deepest}
            title={zoom.hint ?? t('flight.zoomIn')}
            aria-label={t('flight.zoomIn')}
            className={zBtn}
          >
            +
          </button>
          <button
            onClick={() => zoom.zoomBy(1 / 0.6)}
            disabled={!zoom.zoomed}
            title={t('flight.zoomOut')}
            aria-label={t('flight.zoomOut')}
            className={zBtn}
          >
            −
          </button>
          <button
            onClick={zoom.reset}
            disabled={!zoom.zoomed}
            title={t('flight.zoomReset')}
            aria-label={t('flight.zoomReset')}
            className={zBtn}
          >
            ⤢
          </button>
          <FillButtons {...filling} />
        </div>
        {children}
        <button
          onClick={onCsv}
          title={t('flight.exportCsv')}
          aria-label={t('flight.exportCsv')}
          className={smallButton('chip', 'ink')}
        >
          <span aria-hidden>⬇</span> CSV
        </button>
      </div>
    </div>
  );
}

/** A button for each stage, where there are several. */
export function StageToggles({
  series,
  dots = true,
}: {
  series: StageToggle;
  /** Each stage has a color of its own. */ dots?: boolean;
}) {
  const { t } = useTranslation();
  const { branches, stages, isOn, toggleStage } = series;
  if (stages.length < 2) return null;
  const shown = stages.filter((stage) => isOn({ stage })).length;
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-3 pt-2">
      <span className="mr-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
        {t('flight.stages')}
      </span>
      {stages.map((stage) => {
        const active = isOn({ stage });
        // aria-disabled, not disabled: it stays focusable so its reason can be read.
        const locked = active && shown === 1;
        // With several models a stage has a color for each.
        const [line, ...more] = branches.filter((b) => b.stage.key === stage.key);
        return (
          <button
            key={stage.key}
            onClick={() => toggleStage(stage.key)}
            aria-pressed={active}
            aria-disabled={locked || undefined}
            title={locked ? t('flight.lastStageShown') : undefined}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 aria-disabled:cursor-not-allowed ${active ? 'bg-elevated text-ink-strong ring-line/20' : 'bg-raised text-ink-muted ring-line/10'}`}
          >
            {dots && line && !more.length && (
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: line.color, opacity: active ? 1 : 0.4 }}
              />
            )}
            {stage.name}
          </button>
        );
      })}
    </div>
  );
}

export function SeriesPicker({ series }: { series: ChartSeries }) {
  const { t } = useTranslation();
  const { extras, plain, pairs, on, saved, toggle } = series;
  const openExtras = extras.filter((m) => on.includes(m.key));
  const addable = extras.filter((m) => !on.includes(m.key));
  const [pairing, setPairing] = useState<{ y: string; x: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const pairReady = !!pairing?.y && !!pairing.x && pairing.y !== pairing.x;
  const pill =
    'rounded-full bg-raised px-2.5 py-1 text-[11px] font-medium text-ink-muted ring-1 ring-line/10 focus:outline-none focus:ring-accent-500';
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 px-3 py-2">
        {[...SERIES, ...openExtras, ...pairs].map((m) => {
          const active = on.includes(m.key);
          return (
            <ToggleButton
              key={m.key}
              active={active}
              onClick={() => toggle(m.key)}
              className="rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-line/10"
            >
              {traceLabel(m, t)}
            </ToggleButton>
          );
        })}
        <select
          value=""
          onChange={(e) => {
            if (e.target.value === PAIR) setPairing({ y: '', x: '' });
            else if (e.target.value === EXPRESSIONS) setEditing(true);
            else if (e.target.value) toggle(e.target.value);
          }}
          aria-label={t('flight.addSeries')}
          className={`max-w-48 ${pill}`}
        >
          <option value="">{t('flight.addSeries')}</option>
          <option value={PAIR}>{t('flight.addPair')}</option>
          <option value={EXPRESSIONS}>{`${t('expressions.title')}…`}</option>
          {addable.map((m) => (
            <option key={m.key} value={m.key}>
              {traceLabel(m, t)}
            </option>
          ))}
        </select>
      </div>
      {editing && <CustomExpressionsDialog onClose={() => setEditing(false)} />}
      {pairing && (
        <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2">
          {(['y', 'x'] as const).map((axis) => (
            <select
              key={axis}
              value={pairing[axis]}
              onChange={(e) => setPairing({ ...pairing, [axis]: e.target.value })}
              aria-label={t(axis === 'y' ? 'flight.pairY' : 'flight.pairX')}
              className={`max-w-48 ${pill}`}
            >
              <option value="">{t(axis === 'y' ? 'flight.pairY' : 'flight.pairX')}</option>
              {plain.map((m) => (
                <option key={m.key} value={m.key}>
                  {traceLabel(m, t)}
                </option>
              ))}
            </select>
          ))}
          <button
            type="button"
            disabled={!pairReady}
            onClick={() => {
              const key = pairKey(pairing.y, pairing.x);
              if (!saved.includes(key)) toggle(key);
              setPairing(null);
            }}
            className={smallButton('chip', 'ink')}
          >
            {t('flight.pairAdd')}
          </button>
          <button type="button" onClick={() => setPairing(null)} className={smallButton('chip', 'ink')}>
            {t('common.cancel')}
          </button>
        </div>
      )}
    </>
  );
}
