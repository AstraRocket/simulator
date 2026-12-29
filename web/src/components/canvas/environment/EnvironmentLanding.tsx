import { useTranslation } from 'react-i18next';
import { selectOutdated, useWorkspaceStore } from '../../../state/store';
import type { ResultFlight } from '../../../services/flight/simulations';
import { trackPoints } from '../../../services/flight/groundTrack';
import { flightBranches } from '../../../services/flight/flightColumns';
import { CardGroup } from '../../common/CardGroup';
import { EnvironmentLandingHours } from './EnvironmentLandingHours';
import { LandingFlightsField } from '../../common/LandingFlightsField';
import { LANDING_FLIGHTS } from '../../../services/landing/landingFlights';
import { useLandingHoursBusy, useLandingZoneBusy } from '../../../state/landingZoneStore';
import { EnvironmentLandingZone } from './EnvironmentLandingZone';
import { useModelFlights } from '../useModelFlights';
import { LandingList } from './LandingList';
import { LandingResults } from './LandingResults';

export function EnvironmentLanding({ flight, paneHeight }: { flight: ResultFlight; paneHeight?: number | undefined }) {
  const { t } = useTranslation();
  // The hours fly the current design, so an outdated result waits for a re-run.
  const outdated = useWorkspaceStore((s) => {
    const row = s.sims.find((x) => x.id === flight.id);
    return row ? selectOutdated(s, row) : false;
  });
  const branches = flightBranches(flight.result);
  const models = useModelFlights(flight.id, flight.result);
  const path = trackPoints(branches[0]!.series);
  const { latitudeDeg: lat, longitudeDeg: lon } = flight.launch;
  const source = flight.launch.weatherSource;
  const forecast = source?.endpoint === 'forecast' ? source : null;
  // Changing it mid-run would make the count shown disagree with the flights flown.
  const hoursBusy = useLandingHoursBusy();
  const zoneBusy = useLandingZoneBusy();
  if (!path.length || lat == null || lon == null) {
    const why = path.length ? t('env.landing.noSite') : t('flight.groundTrackEmpty');
    return <p className="p-2 text-sm text-ink-muted">{why}</p>;
  }

  const card = (
    <CardGroup title={t('env.landing.title')}>
      <LandingList flight={flight} />

      {forecast ? (
        <>
          <LandingFlightsField
            note={t('env.landing.flightsNote', { max: LANDING_FLIGHTS.max })}
            disabled={hoursBusy || zoneBusy}
          />
          <EnvironmentLandingHours flight={flight} source={forecast} outdated={outdated} />
          <EnvironmentLandingZone flight={flight} source={forecast} outdated={outdated} />
        </>
      ) : (
        <p className="text-xs text-ink-muted">{t('env.landing.noForecast')}</p>
      )}
    </CardGroup>
  );
  if (!forecast && !models) return card;
  return (
    <LandingResults
      flight={flight}
      latitudeDeg={lat}
      longitudeDeg={lon}
      timezone={forecast?.timezone}
      paneHeight={paneHeight}
      controls={card}
    />
  );
}
