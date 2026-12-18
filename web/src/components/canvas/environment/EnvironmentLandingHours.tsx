import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { configOf } from '../../../state/store';
import {
  dropBusyLandingHours,
  setLandingHours,
  useLandingFlights,
  useLandingHoursBusy,
  useLandingHoursFor,
  type LandingHoursRun,
} from '../../../state/landingZoneStore';
import { useReportFlying } from '../../../state/flightLock';
import { astraFlightOf, effectivePrefs, type ResultFlight } from '../../../services/flight/simulations';
import { aeroTablesOf } from '../../../services/flight/aeroTables';
import { isComplete } from '../../../services/flight/requiredLaunch';
import { flyForecastHours } from '../../../services/flight/forecastHours';
import { configPowerClass } from '../../../services/flight/powerClass';
import { configDryMass } from '../../../services/design/buildRocket';
import type { WeatherSource } from '../../../services/design/orkTree';
import { readWeatherKey } from '../../../services/weather/weatherKey';
import { weatherErrorText } from '../../../services/weather/weatherErrorText';
import { useFlightHeld } from '../../common/useFlightHeld';
import { useLatest } from '../../common/useLatest';
import { useOnline } from '../../common/useOnline';
import { StatusLine } from '../../common/StatusLine';
import { smallButton } from '../../common/smallButton';
import { useFlownDesign } from './useFlownDesign';

/** The design flown under the forecast for the hours around its own. */
export function EnvironmentLandingHours({
  flight,
  source,
  outdated,
}: {
  flight: ResultFlight;
  source: WeatherSource;
  outdated: boolean;
}) {
  const { t } = useTranslation();
  const otherFlight = useFlightHeld('forecast');
  const online = useOnline();
  const { simPrefs, tree, configs, rocket, sim } = useFlownDesign(flight);
  const run = useLandingHoursFor(flight.result);
  const flights = useLandingFlights();
  // Whatever result they are for: flights keep going when the result on screen changes under them.
  const busy = useLandingHoursBusy();
  useEffect(() => dropBusyLandingHours, []);
  useReportFlying('forecast', busy);
  const request = useLatest();

  const fly = async () => {
    if (!sim || outdated || !isComplete(sim.launch)) return;
    const signal = request.claimSignal();
    const forResult = flight.result;
    const set = (next: LandingHoursRun) => {
      if (!signal.aborted) setLandingHours(forResult, next);
    };
    const progress = (done: number, total: number) =>
      set({ kind: 'busy', text: t('env.landing.flying', { done, total }) });
    progress(0, 0);
    try {
      const config = configOf(configs, sim);
      const hours = await flyForecastHours(
        {
          tree,
          config,
          powerClass: configPowerClass(tree, config, configDryMass(rocket, tree, config)),
          launch: sim.launch,
          source,
          prefs: effectivePrefs(simPrefs, sim.prefs),
          aeroTables: aeroTablesOf(sim.xmlExtra),
          astra: astraFlightOf(sim),
          flights,
          apiKey: readWeatherKey(),
          onProgress: progress,
        },
        { signal },
      );
      set({ kind: 'done', hours, timezone: source.timezone });
    } catch (err) {
      set({ kind: 'error', message: weatherErrorText(err, t, 'env.landing.failed') });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          className={smallButton('sm', 'accent')}
          disabled={busy || !sim || outdated || !online || !!otherFlight}
          title={online ? (otherFlight ?? undefined) : t('common.needsConnection')}
          onClick={() => void fly()}
        >
          {run.kind === 'busy' ? run.text : t('env.landing.flyHours')}
        </button>
        <p className="text-xs text-ink-muted">{outdated ? t('env.landing.outdated') : t('env.landing.flyHoursNote')}</p>
      </div>
      <StatusLine tone="warn">{run.kind === 'error' ? run.message : ''}</StatusLine>
    </div>
  );
}
