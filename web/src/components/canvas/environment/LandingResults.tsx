import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fmtDegrees, fmtGroundDistance, useUnits } from '../../../prefs/useUnits';
import { unitScope } from '../../../prefs/units';
import {
  setLandingIn3d,
  useLandingHoursFor,
  useLandingIn3d,
  useLandingZoneFor,
  type LandingZoneRun,
} from '../../../state/landingZoneStore';
import type { ResultFlight } from '../../../services/flight/simulations';
import { flightBranches } from '../../../services/flight/flightColumns';
import { refusalKeys, type HourLanding } from '../../../services/flight/forecastHours';
import { bearingFromPad, distanceFromPad, landedPoint, trackPoints } from '../../../services/flight/groundTrack';
import { insideZones } from '../../../services/landing/landingZones';
import { rememberLandscape } from '../../../services/map/tileLayer';
import { fmtSiteTime, stageLabel } from '../../../i18n/format';
import { RadioGroup } from '../../common/RadioGroup';
import { TermRow } from '../../common/TermRow';
import { AltimeterCloudCredit, LandingHazards } from '../../common/LandingHazards';
import { LandingMap } from '../../common/map/LandingMap';
import { hourLabel, hourMarks } from '../../common/map/hourMarks';
import { mapButtonClass } from '../../common/map/mapButton';
import { Landing3D } from './Landing3D';

const card = 'space-y-2 rounded-xl bg-surface p-3 ring-1 ring-line/10';

type Zone = Extract<LandingZoneRun, { kind: 'done' }>;

/** The hours and the landing zone on one map, then what each says. */
export function LandingResults({
  flight,
  latitudeDeg,
  longitudeDeg,
  timezone,
  paneHeight,
}: {
  flight: ResultFlight;
  latitudeDeg: number;
  longitudeDeg: number;
  timezone: string | undefined;
  paneHeight?: number | undefined;
}) {
  const { t } = useTranslation();
  const dist = useUnits().at(unitScope('sim', 'downrange'), 'distance');
  const hoursRun = useLandingHoursFor(flight.result);
  const zoneRun = useLandingZoneFor(flight.result);
  const in3d = useLandingIn3d();
  const [stage, setStage] = useState(0);

  const branches = flightBranches(flight.result);
  const picked = stage < branches.length ? stage : 0;
  const hours = hoursRun.kind === 'done' ? hoursRun.hours : null;
  const zone = zoneRun.kind === 'done' ? zoneRun : null;
  const marks = useMemo(() => hourMarks(hours ?? [], picked, timezone), [hours, picked, timezone]);
  if (!hours && !zone) return null;

  const outlook = zone?.outlooks.bodies[picked];
  const landing = landedPoint(branches[picked]);
  return (
    <div className="space-y-2">
      {branches.length > 1 && (
        <RadioGroup
          legend={t('env.landing.zone.stage')}
          options={branches.map((_, i) => String(i))}
          value={String(picked)}
          onChange={(i) => setStage(Number(i))}
          fmt={(i) => stageLabel(t, Number(i), branches[Number(i)]?.name)}
        />
      )}
      {landing || marks.length > 0 || outlook ? (
        <>
          <MapOr3d in3d={in3d} />
          {in3d ? (
            <Landing3D flight={flight} stage={picked} onStage={setStage} paneHeight={paneHeight} />
          ) : (
            <LandingMap
              latitudeDeg={latitudeDeg}
              longitudeDeg={longitudeDeg}
              path={trackPoints(branches[picked]?.series)}
              landing={landing}
              samples={(outlook && zone?.flights.landings[picked]) ?? []}
              ellipse={null}
              zones={outlook?.zones}
              hours={marks}
              hazards={zone?.outlooks.hazardMap}
              distanceUnit={dist}
              paneHeight={paneHeight}
            />
          )}
        </>
      ) : (
        <p className="text-xs text-ink-muted">{t('flight.notLanded')}</p>
      )}
      {hours && (
        <div className={card}>
          <HourTable hours={hours} stage={picked} timezone={timezone} />
        </div>
      )}
      {zone && (
        <div className={card}>
          {outlook && (
            <>
              {landing && !insideZones(landing, outlook.zones) && (
                <p className="text-xs text-warn-400">{t(in3d ? 'outlook.outsidePinned' : 'outlook.outside')}</p>
              )}
              <dl className="text-xs">
                <TermRow label={t('outlook.radius90')}>{fmtGroundDistance(dist, outlook.radius90M)}</TermRow>
              </dl>
              <LandingHazards hazards={outlook.hazards} />
            </>
          )}
          <ZoneSource zone={zone} timezone={timezone} />
        </div>
      )}
    </div>
  );
}

function MapOr3d({ in3d }: { in3d: boolean }) {
  const { t } = useTranslation();
  const show = (next: boolean) => {
    if (next && !in3d) rememberLandscape();
    setLandingIn3d(next);
  };
  return (
    <div className="flex justify-center">
      <div className="flex overflow-hidden rounded-md ring-1 ring-shade/40">
        <button onClick={() => show(false)} aria-pressed={!in3d} className={mapButtonClass(!in3d)}>
          {t('view.2d')}
        </button>
        <button onClick={() => show(true)} aria-pressed={in3d} className={mapButtonClass(in3d)}>
          {t('view.3d')}
        </button>
      </div>
    </div>
  );
}

function ZoneSource({ zone, timezone }: { zone: Zone; timezone: string | undefined }) {
  const { t } = useTranslation();
  const { flights, winds, refused } = zone.flights;
  return (
    <>
      <p className="text-xs text-ink-muted">
        {t('env.landing.zone.result', { flights, winds, time: fmtSiteTime(zone.validUnix * 1000, timezone) })}
      </p>
      {refused > 0 && <p className="text-xs text-warn-400">{t('env.landing.zone.refused', { winds: refused })}</p>}
      <AltimeterCloudCredit />
    </>
  );
}

function HourTable({
  hours,
  stage,
  timezone,
}: {
  hours: readonly HourLanding[];
  stage: number;
  timezone: string | undefined;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const dist = u.at(unitScope('sim', 'downrange'), 'distance');
  return (
    <>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-ink-muted">
            <th className="font-normal">{t('env.landing.hour')}</th>
            <th className="font-normal">{t('landing.distance')}</th>
            <th className="font-normal">{t('landing.bearing')}</th>
          </tr>
        </thead>
        <tbody className="tabular-nums text-ink-strong">
          {hours.map((h) => {
            const p = h.landings[stage];
            const refused = refusalKeys(h).map((k) => t(k));
            return (
              <tr key={h.offset} className={h.offset === 0 ? 'text-accent-300' : ''}>
                <td>
                  {hourLabel(h.validMs, timezone)}
                  {h.offset === 0 && <span className="ml-1 text-ink-muted">{t('env.landing.flownHour')}</span>}
                </td>
                {refused.length ? (
                  // One line per reason, so no locale's list separator is spliced in.
                  <td colSpan={2} className="text-ink-muted">
                    {refused.map((r) => (
                      <span key={r} className="block">
                        {r}
                      </span>
                    ))}
                  </td>
                ) : p ? (
                  <>
                    <td>{fmtGroundDistance(dist, distanceFromPad(p))}</td>
                    <td>{fmtDegrees(u, bearingFromPad(p))}</td>
                  </>
                ) : (
                  <td colSpan={2} className="text-ink-muted">
                    {t('flight.notLanded')}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-xs text-ink-muted">{t('env.landing.hoursNote')}</p>
    </>
  );
}
