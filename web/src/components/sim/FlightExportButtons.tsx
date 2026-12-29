import { useState } from 'react';
import { useLauncherT } from '../common/useLauncher';
import { fmtDateTime } from '../../i18n/format';
import { errorText } from '../../i18n/keyedError';
import type { FlightResult } from '../../engine/api';
import { useUnits } from '../../prefs/useUnits';
import { useSettings } from '../../state/useSettings';
import { selectShownSim, useWorkspaceStore } from '../../state/store';
import { smallButton } from '../common/smallButton';
import { useModelFlights } from '../canvas/useModelFlights';
import { eventComparison } from './eventComparison';
import { useFlightSheet } from './useFlightSheet';
import { modelComparisonRows } from './modelComparisonRows';
import { stageLabel } from '../../i18n/format';
import { EVENT_NAME, eventRows } from '../../services/flight/flightEvents';
import { CSV_MIME, flightEventsCsv } from '../../services/exports/csvExport';
import { download, exportFilename } from '../../services/files/saveFile';

/** The summary cards and the flight events as one CSV or one PDF, in the units the screen shows; every model's, where several flew. */
export function FlightExportButtons({
  sim,
  simName,
  designName,
}: {
  sim: FlightResult;
  simName?: string;
  designName?: string;
}) {
  const t = useLauncherT('shown');
  const u = useUnits();
  const { settings } = useSettings();
  const [busy, setBusy] = useState(false);
  const simId = useWorkspaceStore((st) => selectShownSim(st).id);
  const models = useModelFlights(simId, sim);
  const tree = useWorkspaceStore((st) => st.tree);

  const sheetOf = useFlightSheet(sim);
  const sheet = (flight = sim) => sheetOf(flight);

  const saveCsv = () => {
    const staged = (sim.branches?.length ?? 0) > 1;
    download(
      exportFilename([designName, simName, 'flight-events'], 'csv'),
      flightEventsCsv(
        eventRows(sim),
        u.all,
        t,
        (r) => t(EVENT_NAME[r.type]!),
        (r) => (staged ? stageLabel(t, r.branch, r.branchName) : ''),
        simName,
        sheet().stats,
        models && {
          own: models.own,
          others: models.others.map((m) => ({
            name: m.name,
            rows: eventRows(m.result),
            stats: sheet(m.result).stats,
          })),
        },
      ),
      CSV_MIME,
    );
  };

  // With several aerodynamic models flown, those shown.
  const pdfSheets = () => {
    if (!models) return sheet();
    const flights = [{ name: models.own, result: sim }, ...models.others];
    const { figures, events } = eventComparison(flights, 0, t, u);
    return {
      names: flights.map((f) => f.name),
      ownFirst: models.ownSlot === 0,
      comparison: (flights.length > 1 ? modelComparisonRows(flights, 0, t, u) : [])
        .filter((r) => !settings.hiddenFigures.includes(r.id))
        .map((r) => ({
          label: r.label,
          values: r.cells.map((c) => [c.value, c.diff].filter(Boolean).join(' ')),
        })),
      eventFigures: figures.map((f) => `${f.label} (${f.unit})`),
      events: (flights.length > 1 ? events : []).map((e) => ({
        event: [e.event, e.source, e.stage && `(${e.stage})`].filter(Boolean).join(' '),
        values: flights.map((_, i) =>
          e.cells.map((byFlight) => [byFlight[i]?.value, byFlight[i]?.diff].filter(Boolean).join(' ')),
        ),
      })),
      sheets: flights.map((f) => sheet(f.result)),
    };
  };

  const savePdf = async () => {
    setBusy(true);
    try {
      const { downloadFlightSummaryPdf } = await import('../../services/report/flightSummaryPdf');
      const { report } = settings;
      await downloadFlightSummaryPdf(
        pdfSheets(),
        { designName, simName, author: tree.designer, date: fmtDateTime(Date.now()) },
        t,
        {
          designReport: false,
          includeMotors: false,
          showByStage: false,
          noseTemplates: false,
          transitionTemplates: false,
          finMarkingGuide: false,
          stages: [],
          paper: report.paper,
          orientation: report.orientation,
          templateFill: report.templateFill,
          templateStroke: report.templateStroke,
        },
        u.all,
        { notice: (message) => useWorkspaceStore.getState().setErr(message) },
      );
    } catch (e) {
      useWorkspaceStore.getState().setErr(t('export.pdfFailed', { message: errorText(e, t) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex gap-1">
      <button onClick={saveCsv} title={t('flight.summaryCsv')} className={smallButton('chip', 'ink', 'shrink-0')}>
        <span aria-hidden>⬇</span> <span aria-hidden>CSV</span>
        <span className="sr-only">{t('flight.summaryCsv')}</span>
      </button>
      <button
        onClick={() => void savePdf()}
        disabled={busy}
        title={t('flight.summaryPdf')}
        className={smallButton('chip', 'ink', 'shrink-0')}
      >
        <span aria-hidden>⬇</span> <span aria-hidden>PDF</span>
        <span className="sr-only">{t('flight.summaryPdf')}</span>
      </button>
    </div>
  );
}
