import { useTranslation } from 'react-i18next';
import { fmtDegrees, fmtGroundDistance, useUnits } from '../../../prefs/useUnits';
import { selectOutdated, useWorkspaceStore } from '../../../state/store';
import type { ResultFlight } from '../../../services/flight/simulations';
import {
  type GroundPoint,
  bearingFromPad,
  distanceFromPad,
  landedPoint,
  landingLatLon,
  trackPoints,
} from '../../../services/flight/groundTrack';
import { formatCoord } from '../../../services/map/slippyMap';
import { unitScope } from '../../../prefs/units';
import { stageLabel } from '../../../i18n/format';
import { NO_VALUE } from '../../../i18n/noValue';
import type { FlightSeries } from '../../../engine/types';
import { TermRow } from '../../common/TermRow';
import { flightBranches } from '../../../services/flight/flightColumns';
import { CardGroup } from '../../common/CardGroup';
import { EnvironmentLandingHours } from './EnvironmentLandingHours';
import { LandingFlightsField } from '../../common/LandingFlightsField';
import { LANDING_FLIGHTS } from '../../../services/landing/landingFlights';
import { useLandingHoursBusy, useLandingZoneBusy } from '../../../state/landingZoneStore';
import { EnvironmentLandingZone } from './EnvironmentLandingZone';
import { LandingResults } from './LandingResults';

export function EnvironmentLanding({ flight, paneHeight }: { flight: ResultFlight; paneHeight?: number | undefined }) {
  const { t } = useTranslation();
  const u = useUnits();
  const dist = u.at(unitScope('sim', 'downrange'), 'distance');
  // The hours fly the current design, so an outdated result waits for a re-run.
  const outdated = useWorkspaceStore((s) => {
    const row = s.sims.find((x) => x.id === flight.id);
    return row ? selectOutdated(s, row) : false;
  });
  const branches = flightBranches(flight.result);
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

  const fmtM = (m: number) => fmtGroundDistance(dist, m);
  const bearing = (p: GroundPoint) => fmtDegrees(u, bearingFromPad(p));
  // The kernel's own coordinate only: a locally projected one would disagree with the kernel and the export.
  const where = (series: FlightSeries | undefined) => {
    const ll = landingLatLon(series);
    return ll ? formatCoord(ll.lat, ll.lon, 5) : NO_VALUE;
  };

  const card = (
    <CardGroup title={t('env.landing.title')}>
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-1 text-xs">
        {branches.map((b, i) => {
          if (!trackPoints(b.series).length) return null;
          const p = landedPoint(b);
          return (
            <TermRow
              key={i}
              label={
                branches.length > 1
                  ? t('env.landing.stageLands', { stage: stageLabel(t, i, b.name) })
                  : t('landing.lands')
              }
              detail={p ? `${fmtM(distanceFromPad(p))}, ${bearing(p)}` : undefined}
            >
              {p ? where(b.series) : t('flight.notLanded')}
            </TermRow>
          );
        })}
      </dl>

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
  if (!forecast) return card;
  return (
    <LandingResults
      flight={flight}
      latitudeDeg={lat}
      longitudeDeg={lon}
      timezone={forecast.timezone}
      paneHeight={paneHeight}
      controls={card}
    />
  );
}
