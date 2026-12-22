import { useStabilityBands } from '../../state/useStabilityBands';
import { useMemo, useState } from 'react';
import { useLauncherT } from '../common/useLauncher';
import { fmtDateTime } from '../../i18n/format';
import { errorText } from '../../i18n/keyedError';
import type { FlightResult } from '../../engine/api';
import { useUnits } from '../../prefs/useUnits';
import { useSettings } from '../../state/useSettings';
import { selectShownSim, useWorkspaceStore } from '../../state/store';
import { effectivePrefs, type SimPrefs } from '../../services/flight/simulations';
import { sharedDeviceNames } from '../../services/flight/recoveryFlown';
import { smallButton } from '../common/smallButton';
import { flightSheet } from './flightSheet';
import { stageLabel } from '../../i18n/format';
import { EVENT_NAME, eventRows } from '../../services/flight/flightEvents';
import { CSV_MIME, flightEventsCsv } from '../../services/exports/csvExport';
import { download, exportFilename } from '../../services/files/saveFile';

/** The summary cards and the flight events as one CSV or one PDF, in the units the screen shows. */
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
  const bands = useStabilityBands();
  const [busy, setBusy] = useState(false);
  const rodLengthM = useWorkspaceStore((st): number | null => {
    const s = selectShownSim(st);
    return s.result === sim ? s.launch.launchRodLengthM : null;
  });
  const ownPrefs = useWorkspaceStore((st): Partial<SimPrefs> | undefined => {
    const s = selectShownSim(st);
    return s.result === sim ? s.prefs : undefined;
  });
  const tree = useWorkspaceStore((st) => st.tree);
  const sharedNames = useMemo(() => sharedDeviceNames(tree.components), [tree]);

  const sheet = () =>
    flightSheet(sim, t, u, {
      railExitVelocityMin: settings.simulation.railExitVelocityMin,
      railExitTwrMin: settings.simulation.railExitTwrMin,
      landingSpeedMax: settings.simulation.landingSpeedMax,
      stabilityBands: bands,
      rodLengthM,
      deploymentSpeedWarn: effectivePrefs(settings.simulation, ownPrefs).deploymentSpeedWarn,
      sharedNames,
    });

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
      ),
      CSV_MIME,
    );
  };

  const savePdf = async () => {
    setBusy(true);
    try {
      const { downloadFlightSummaryPdf } = await import('../../services/report/flightSummaryPdf');
      const { report } = settings;
      await downloadFlightSummaryPdf(
        sheet(),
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
