import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceStore, isModelComparisonStale, selectShownSim, selectSimModels } from '../../state/store';
import { AERO_MODEL_LABELS, type AeroModel } from '../../services/flight/aeroModel';
import { aeroTablesOf, hasAeroTables } from '../../services/flight/aeroTables';
import { useElementResize } from '../common/useElementResize';
import type { ModelComparison } from '../../services/flight/modelComparison';
import { useSettings } from '../../state/useSettings';
import { CheckMenu } from '../common/CheckMenu';
import { useUnits } from '../../prefs/useUnits';
import { useLauncherT } from '../common/useLauncher';
import type { SheetStat } from '../../services/report/flightSummaryPdf';
import { useFlightSheet } from './useFlightSheet';
import { RESULT_COLUMNS } from './simColumns';
import { modelComparisonRows, type ComparisonRow } from './modelComparisonRows';

const MODEL_PX = 130;
const FIGURE_PX = 125;
const MIN_FIGURES = 2;
const CARD = 'rounded-xl bg-surface p-3 ring-1 ring-line/10';
const CARD_TITLE = 'text-xs font-semibold text-ink-strong';
/** The first figure of the second card. */
const SECOND_CARD = 'exitMargin';

function Verdict({ stat }: { stat: SheetStat | undefined }) {
  if (!stat?.status && !stat?.detail) return null;
  return (
    <span className="block text-[10px] leading-snug text-ink-muted">
      {stat.detail}
      {stat.detail && stat.status && ' · '}
      {stat.status && <span className={stat.tone ?? 'text-warn-400'}>{stat.status}</span>}
    </span>
  );
}

/** A line for each model with the figures across, in as many tables down the card as it takes to fit its width. */
function FigureBands({
  rows,
  flights,
  own,
  verdicts,
}: {
  rows: readonly ComparisonRow[];
  flights: ModelComparison['flights'];
  own: AeroModel;
  verdicts: readonly ReadonlyMap<string, SheetStat>[];
}) {
  const { t } = useTranslation();
  const fitRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(7);
  useElementResize(fitRef, (r) => setFit(Math.max(MIN_FIGURES, Math.floor((r.width - MODEL_PX) / FIGURE_PX))));
  const size = Math.ceil(rows.length / Math.ceil(rows.length / fit));
  const bands = Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size));

  return (
    <div ref={fitRef} className="space-y-4">
      {bands.map((band) => (
        <table key={band[0]!.id} className="w-full table-fixed text-xs">
          <thead>
            <tr className="align-bottom text-ink-muted">
              <th scope="col" style={{ width: MODEL_PX }} className="py-1 pr-2 text-left font-medium">
                {t('csv.head.model')}
              </th>
              {band.map((row) => (
                <th key={row.id} scope="col" className="px-2 py-1 text-right font-medium">
                  {row.label}
                </th>
              ))}
              {/* Keeps a shorter last band's columns under the others'. */}
              {band.length < size && <td colSpan={size - band.length} />}
            </tr>
          </thead>
          <tbody>
            {flights.map((f, i) => (
              <tr key={f.model} className="border-t border-line/10 align-top">
                <th scope="row" className="py-1 pr-2 text-left font-normal text-ink-muted">
                  {t(AERO_MODEL_LABELS[f.model])}
                  {f.model === own && <span className="block text-[10px] text-ink-faint">{t('models.own')}</span>}
                </th>
                {band.map((row) => {
                  const { value, diff } = row.cells[i]!;
                  return (
                    <td key={row.id} className="px-2 py-1 text-right tabular-nums text-ink-strong">
                      <span className="whitespace-nowrap">{value}</span>{' '}
                      {diff && <span className="whitespace-nowrap text-ink-muted">{diff}</span>}
                      <Verdict stat={verdicts[i]!.get(row.label)} />
                    </td>
                  );
                })}
                {band.length < size && <td colSpan={size - band.length} />}
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}

/** The shown simulation's figures under each aerodynamic model, with each one's difference from its own model;
 * nothing with one model shown, or once the simulation has run again. */
export function ModelComparisonCard() {
  const { t, i18n } = useTranslation();
  const tl = useLauncherT('shown');
  const u = useUnits();
  const sim = useWorkspaceStore(selectShownSim);
  const comparison = useWorkspaceStore((s) => selectSimModels(s, sim));
  const stale = useWorkspaceStore((s) => comparison !== null && isModelComparisonStale(s, comparison));
  const hidden = useWorkspaceStore((s) => s.hiddenModels);
  const sheetOf = useFlightSheet(sim.result ?? null);
  const { settings, update } = useSettings();
  if (!comparison) return null;

  const { own } = comparison;
  // Its own first, as the events table under it has them.
  const flights = comparison.flights
    .filter((f) => !hidden.includes(f.model))
    .sort((a, b) => Number(b.model === own) - Number(a.model === own));
  if (flights.length < 2) return null;
  const rows = modelComparisonRows(
    flights,
    flights.findIndex((f) => f.model === own),
    tl,
    u,
  );
  // What the summary cards add to a figure: its verdict, and their second line.
  const stats = flights.map((f) => new Map(sheetOf(f.result).stats.map((s) => [s.label, s])));

  const off = settings.hiddenFigures;
  const toggle = (id: string) =>
    update({ hiddenFigures: off.includes(id) ? off.filter((x) => x !== id) : [...off, id] });
  const second = RESULT_COLUMNS.findIndex((c) => c.id === SECOND_CARD);
  const inSecond = new Set(RESULT_COLUMNS.slice(second).map((c) => c.id));
  const on = rows.filter((r) => !off.includes(r.id));
  const flying = on.filter((r) => !inSecond.has(r.id));
  const ends = on.filter((r) => inSecond.has(r.id));
  const bands = { flights, own, verdicts: stats };

  return (
    <section aria-label={t('models.title')} className="space-y-3">
      <div className={CARD}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className={CARD_TITLE}>{t('models.title')}</h3>
          <CheckMenu
            summary={t('dash.columns')}
            items={rows
              .map((r) => ({ key: r.id, label: r.label, checked: !off.includes(r.id) }))
              .sort((a, b) => a.label.localeCompare(b.label, i18n.language))}
            onToggle={toggle}
            width="w-64"
            align="right"
          />
        </div>
        {stale && <p className="mb-2 text-xs text-warn-400">{t('models.stale')}</p>}
        {hasAeroTables(aeroTablesOf(sim.xmlExtra)) && (
          <p className="mb-2 text-xs text-warn-400">{t('models.tablesNote')}</p>
        )}
        {flying.length > 0 && <FigureBands rows={flying} {...bands} />}
      </div>
      {ends.length > 0 && (
        <div className={CARD}>
          <h3 className={`${CARD_TITLE} mb-2`}>{t('models.launchLanding')}</h3>
          <FigureBands rows={ends} {...bands} />
        </div>
      )}
    </section>
  );
}
