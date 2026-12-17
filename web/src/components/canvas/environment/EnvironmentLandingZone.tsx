import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { configOf } from '../../../state/store';
import {
  clearLandingZone,
  dropBusyLandingZone,
  setLandingZone,
  useLandingZoneBusy,
  useLandingZoneFor,
  type LandingZoneRun,
} from '../../../state/landingZoneStore';
import { confirm } from '../../../state/confirmStore';
import { useReportFlying } from '../../../state/flightLock';
import { astraFlightOf, effectivePrefs, type ResultFlight } from '../../../services/flight/simulations';
import { aeroTablesOf } from '../../../services/flight/aeroTables';
import { configPowerClass } from '../../../services/flight/powerClass';
import { configDryMass } from '../../../services/design/buildRocket';
import { isComplete } from '../../../services/flight/requiredLaunch';
import { flyEnsemble } from '../../../services/flight/flyEnsemble';
import { fetchEnsembleWinds } from '../../../services/altimeterCloud/ensembleWinds';
import {
  altimeterCloudTrouble,
  predictionsAllowed,
  usableAltimeterCloudKey,
} from '../../../services/altimeterCloud/altimeterCloudKey';
import { landingOutlooks } from '../../../services/landing/landingOutlook';
import type { WeatherSource } from '../../../services/design/orkTree';
import { useFlightHeld } from '../../common/useFlightHeld';
import { useLatest } from '../../common/useLatest';
import { useOnline } from '../../common/useOnline';
import { AltimeterCloudKeyNote } from '../../common/AltimeterCloudKeyNote';
import { StatusLine } from '../../common/StatusLine';
import { smallButton } from '../../common/smallButton';
import { useFlownDesign } from './useFlownDesign';

const btn = smallButton('sm', 'accent');

/** The design flown under every wind of the ensemble forecast, for the flight whose weather came from a forecast. */
export function EnvironmentLandingZone({
  flight,
  source,
  outdated,
}: {
  flight: ResultFlight;
  source: WeatherSource;
  outdated: boolean;
}) {
  const { t } = useTranslation();
  const otherFlight = useFlightHeld('landingZone');
  const online = useOnline();
  const { simPrefs, tree, configs, rocket, sim } = useFlownDesign(flight);
  const run = useLandingZoneFor(flight.result);
  const busy = useLandingZoneBusy();
  useEffect(() => dropBusyLandingZone, []);
  useReportFlying('landingZone', busy);
  const request = useLatest();

  const predict = async () => {
    if (!sim || outdated || !isComplete(sim.launch)) return;
    const launch = sim.launch;
    const withKey = usableAltimeterCloudKey() !== undefined;
    const agreed = await confirm({
      title: t('env.landing.zone.predict'),
      message: t(withKey ? 'altimeterCloud.askWithKey' : 'altimeterCloud.ask', predictionsAllowed(withKey)),
      confirmLabel: t('altimeterCloud.go'),
    });
    if (!agreed) return;
    const site = { latitudeDeg: source.latitudeDeg, longitudeDeg: source.longitudeDeg };
    const signal = request.claimSignal();
    const forResult = flight.result;
    const set = (next: LandingZoneRun) => {
      if (!signal.aborted) setLandingZone(forResult, next);
    };
    set({ kind: 'busy', text: t('env.landing.zone.fetching') });
    try {
      const ensemble = await fetchEnsembleWinds(
        {
          ...site,
          padElevationM: launch.launchAltitudeM,
          date: source.date,
          hour: source.hour,
          unix: Date.parse(source.validAt) / 1000,
        },
        signal,
      );
      if (!ensemble) {
        // The note under the button says when it is the limit, and none being held here would be untrue.
        if (altimeterCloudTrouble().overLimit) return set({ kind: 'idle' });
        return set({ kind: 'error', message: t('env.landing.zone.noEnsemble') });
      }
      const config = configOf(configs, sim);
      const flights = await flyEnsemble(
        {
          tree,
          config,
          launch,
          prefs: effectivePrefs(simPrefs, sim.prefs),
          aeroTables: aeroTablesOf(sim.xmlExtra),
          astra: astraFlightOf(sim),
          powerClass: configPowerClass(tree, config, configDryMass(rocket, tree, config)),
          ensemble,
          onProgress: (done, total) => set({ kind: 'busy', text: t('env.landing.flying', { done, total }) }),
        },
        signal,
      );
      if (!flights.winds) return set({ kind: 'error', message: t('env.landing.overWind') });
      set({ kind: 'busy', text: t('env.landing.zone.checking') });
      const outlooks = await landingOutlooks(site, flights.landings, flights.winds, signal);
      set({ kind: 'done', flights, outlooks, validUnix: ensemble.validUnix });
    } catch {
      set({ kind: 'error', message: t('env.landing.failed') });
    }
  };

  const cancel = () => {
    request.cancel();
    clearLandingZone();
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          className={btn}
          disabled={busy || !sim || outdated || !online || !!otherFlight}
          title={online ? (otherFlight ?? undefined) : t('common.needsConnection')}
          onClick={() => void predict()}
        >
          {run.kind === 'busy' ? run.text : t('env.landing.zone.predict')}
        </button>
        {busy && (
          <button className={smallButton('sm', 'muted')} onClick={cancel}>
            {t('common.cancel')}
          </button>
        )}
        <p className="text-xs text-ink-muted">{t('env.landing.zone.predictNote')}</p>
      </div>
      <AltimeterCloudKeyNote />
      <StatusLine tone="warn">{run.kind === 'error' ? run.message : ''}</StatusLine>
    </div>
  );
}
