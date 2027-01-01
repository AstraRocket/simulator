import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MAX_PLOT_ROWS,
  PLOT_AXES,
  PLOT_EVENTS,
  PLOT_LINES,
  type FlightPlot,
  type PlotRow,
} from '../../../services/flight/flightPlot';
import { hexOf, parseHexColor } from '../../../services/design/colorHex';
import { EVENT_NAME } from '../../../services/flight/eventNames';
import { byLabel } from '../../common/byLabel';
import { ColorInput } from '../../common/ColorInput';
import { Segmented } from '../../common/Segmented';
import { smallButton } from '../../common/smallButton';
import { tokenValues } from '../../common/colorTokens';
import { UnitChip } from '../../common/UnitChip';
import { CustomExpressionsDialog } from '../../sim/CustomExpressionsDialog';
import { EventMark } from './FlightPlotMarks';
import { FlightPlotSaved } from './FlightPlotSaved';
import type { SavedPlots } from './useSavedPlots';
import { traceLabel, traceUnit, type Meta } from './flightChartTraces';
import { useUnits } from '../../../prefs/useUnits';

const FIELD =
  'min-w-0 rounded-md bg-raised px-1.5 py-1 text-xs text-ink ring-1 ring-line/10 focus:outline-none focus:ring-accent-500';
/** A group's heading in the panel. */
const HEADING = 'text-[10px] font-semibold uppercase tracking-wide text-ink-muted';

const MID_GRAY = 0x808080;

/** A line's color as the picker needs it, `#rrggbb`: of a mixed color, the one it was mixed from. */
function pickerColor(css: string): string {
  if (css.startsWith('#')) return css;
  const name = /var\(--c-([\w-]+)\)/.exec(css)?.[1];
  const value = name ? tokenValues()(name) : '';
  return hexOf(parseHexColor(value) ?? MID_GRAY);
}

function MetaUnit({ meta, label }: { meta: Meta; label: string }) {
  const { t } = useTranslation();
  const u = useUnits();
  if (meta.quantity && meta.scope && !meta.times)
    return <UnitChip quantity={meta.quantity} scope={meta.scope} label={label} className="shrink-0 px-1" />;
  const unit = traceUnit(meta, u, t);
  return unit ? <span className="shrink-0 px-1 text-xs text-ink-faint">{unit}</span> : null;
}

function VariableSelect({
  value,
  choices,
  label,
  onPick,
}: {
  value: string;
  choices: readonly [string, string][];
  label: string;
  onPick: (key: string) => void;
}) {
  return (
    <select value={value} onChange={(e) => onPick(e.target.value)} aria-label={label} className={`flex-1 ${FIELD}`}>
      {choices.map(([key, name]) => (
        <option key={key} value={key}>
          {name}
        </option>
      ))}
    </select>
  );
}

/** One variable: its color, name, axis, line and unit. */
function PlotRowEditor({
  n,
  row: r,
  name,
  meta,
  choices,
  color,
  onChange,
}: {
  n: number;
  row: PlotRow;
  name: string;
  /** Undefined when this flight did not record it. */
  meta: Meta | undefined;
  choices: readonly [string, string][];
  /** As drawn. */
  color: string;
  /** Null takes the row away. */
  onChange: (row: PlotRow | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <li className="space-y-1 rounded-lg bg-raised/40 p-1.5 ring-1 ring-line/10">
      <div className="flex items-center gap-1">
        <ColorInput
          value={r.color ?? pickerColor(color)}
          onCommit={(picked) => onChange({ ...r, color: picked })}
          ariaLabel={t('flightPlot.colorOf', { name })}
          title={t('flightPlot.colorOf', { name })}
          className="h-6 w-7 shrink-0 cursor-pointer rounded border border-line/10 bg-raised p-0.5"
        />
        <VariableSelect
          value={r.key}
          choices={choices}
          label={t('flightPlot.variableN', { n })}
          onPick={(key) => onChange({ ...r, key })}
        />
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={t('flightPlot.remove', { name })}
          title={t('flightPlot.remove', { name })}
          className={smallButton('tight', 'ink')}
        >
          ✕
        </button>
      </div>
      <div className="flex items-center gap-1">
        <select
          value={r.axis}
          onChange={(e) => onChange({ ...r, axis: PLOT_AXES.find((a) => a === e.target.value) ?? 'auto' })}
          aria-label={t('flightPlot.axisOf', { name })}
          className={`flex-1 ${FIELD}`}
        >
          {PLOT_AXES.map((a) => (
            <option key={a} value={a}>
              {t(`flightPlot.axis.${a}`)}
            </option>
          ))}
        </select>
        <select
          value={r.line ?? ''}
          onChange={(e) => {
            const line = PLOT_LINES.find((l) => l === e.target.value);
            const { line: _old, ...rest } = r;
            onChange({ ...rest, ...(line && { line }) });
          }}
          aria-label={t('flightPlot.lineOf', { name })}
          className={`flex-1 ${FIELD}`}
        >
          <option value="">{t('flightPlot.line.auto')}</option>
          {byLabel(PLOT_LINES, (l) => t(`flightPlot.line.${l}`)).map(([l, label]) => (
            <option key={l} value={l}>
              {label}
            </option>
          ))}
        </select>
        {meta && <MetaUnit meta={meta} label={name} />}
        {r.color && (
          <button
            type="button"
            onClick={() => {
              const { color: _old, ...rest } = r;
              onChange(rest);
            }}
            aria-label={t('flightPlot.colorAuto', { name })}
            title={t('flightPlot.colorAuto', { name })}
            className={smallButton('tight', 'ink')}
          >
            ↺
          </button>
        )}
      </div>
      {!meta && <p className="text-[11px] text-ink-faint">{t('flightPlot.notRecorded')}</p>}
    </li>
  );
}

/** What the combined plot draws: the X axis, a row for each variable, and the events. */
export function FlightPlotSetup({
  plot,
  onChange,
  options,
  metaOf,
  xMeta,
  nameOf,
  colorOf,
  plots,
}: {
  plot: FlightPlot;
  onChange: (patch: Partial<FlightPlot>) => void;
  /** Every variable this flight recorded. */
  options: readonly Meta[];
  metaOf: (key: string) => Meta | undefined;
  xMeta: Meta;
  /** A variable's name, recorded or not. */
  nameOf: (key: string) => string;
  /** The row's first line as drawn. */
  colorOf: (row: number) => string;
  plots: SavedPlots;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const byKey = new Map(options.map((m) => [m.key, m]));
  const labelOf = (key: string) => {
    const m = byKey.get(key);
    return m ? traceLabel(m, t) : nameOf(key);
  };
  const choices = byLabel(
    options.map((m) => m.key),
    labelOf,
  );
  const withOwn = (key: string) => (byKey.has(key) ? choices : byLabel([...byKey.keys(), key], labelOf));
  const xChoices = byLabel([...new Set(['time', ...byKey.keys(), plot.x])], labelOf);
  const full = plot.rows.length >= MAX_PLOT_ROWS;
  const events = byLabel(PLOT_EVENTS, (k) => t(EVENT_NAME[k]!));
  const timeX = plot.x === 'time';

  return (
    <section
      aria-label={t('flightPlot.setup')}
      className="flex shrink-0 flex-col gap-3 overflow-y-auto border-line/10 px-3 pb-3 @3xl/plot:w-80 @3xl/plot:border-l"
    >
      <FlightPlotSaved plots={plots} heading={HEADING} />

      <div className="space-y-1">
        <h3 className={HEADING}>{t('flight.pairX')}</h3>
        <div className="flex items-center gap-1">
          <VariableSelect
            value={plot.x}
            choices={xChoices}
            label={t('flight.pairX')}
            onPick={(key) => onChange({ x: key })}
          />
          <MetaUnit meta={xMeta} label={labelOf(plot.x)} />
        </div>
      </div>

      <div className="space-y-1.5">
        <h3 className={HEADING}>{t('flightPlot.yAxes')}</h3>
        <ul className="space-y-1.5">
          {plot.rows.map((r, i) => (
            <PlotRowEditor
              key={i}
              n={i + 1}
              row={r}
              name={labelOf(r.key)}
              meta={metaOf(r.key)}
              choices={withOwn(r.key)}
              color={colorOf(i)}
              onChange={(next) => onChange({ rows: plot.rows.flatMap((o, k) => (k !== i ? [o] : next ? [next] : [])) })}
            />
          ))}
        </ul>
        <select
          value=""
          disabled={full}
          title={full ? t('flightPlot.full', { n: MAX_PLOT_ROWS }) : undefined}
          onChange={(e) => {
            if (e.target.value) onChange({ rows: [...plot.rows, { key: e.target.value, axis: 'auto' }] });
          }}
          aria-label={t('flight.addSeries')}
          className={`w-full disabled:opacity-50 ${FIELD}`}
        >
          <option value="">{t('flight.addSeries')}</option>
          {choices.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setEditing(true)} className={smallButton('chip', 'ink')}>
          {`${t('expressions.title')}…`}
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className={HEADING}>{t('flight.events')}</h3>
          <span className="flex gap-1">
            <button
              type="button"
              onClick={() => onChange({ events: [...PLOT_EVENTS] })}
              className={smallButton('tight', 'ink')}
            >
              {t('flightPlot.all')}
            </button>
            <button type="button" onClick={() => onChange({ events: [] })} className={smallButton('tight', 'ink')}>
              {t('flightPlot.none')}
            </button>
          </span>
        </div>
        <div title={timeX ? undefined : t('flightPlot.symbolsOnly')}>
          <Segmented
            options={[false, true]}
            value={plot.icons || !timeX}
            onChange={(icons) => onChange({ icons })}
            fmt={(v) => t(v ? 'flightPlot.symbols' : 'flightPlot.lines')}
            disabled={!timeX}
          />
        </div>
        <div className="grid grid-cols-2 gap-x-2 gap-y-1">
          {events.map(([type, label]) => (
            <label key={type} className="flex items-center gap-1.5 text-xs text-ink-soft">
              <input
                type="checkbox"
                checked={plot.events.includes(type)}
                onChange={(e) =>
                  onChange({
                    events: PLOT_EVENTS.filter((k) => (k === type ? e.target.checked : plot.events.includes(k))),
                  })
                }
                className="accent-accent-500"
              />
              {(plot.icons || !timeX) && (
                <svg aria-hidden width={12} height={12} className="shrink-0">
                  <EventMark type={type} x={6} y={6} />
                </svg>
              )}
              {label}
            </label>
          ))}
        </div>
      </div>
      {editing && <CustomExpressionsDialog onClose={() => setEditing(false)} />}
    </section>
  );
}
