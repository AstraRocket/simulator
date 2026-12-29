import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { fmtGroundDistance, useUnits } from '../../../prefs/useUnits';
import { unitScope } from '../../../prefs/units';
import {
  useLandingHoursFor,
  useLandingIn3d,
  useLandingZoneFor,
  type LandingZoneRun,
} from '../../../state/landingZoneStore';
import type { ResultFlight } from '../../../services/flight/simulations';
import { flightBranches } from '../../../services/flight/flightColumns';
import { landedPoint, trackPoints } from '../../../services/flight/groundTrack';
import { insideZones } from '../../../services/landing/landingZones';
import { fmtSiteTime, stageLabel } from '../../../i18n/format';
import { RadioGroup } from '../../common/RadioGroup';
import { TermRow } from '../../common/TermRow';
import { AltimeterCloudCredit, LandingHazards } from '../../common/LandingHazards';
import { HourTable } from '../../common/HourTable';
import { LandingColumns } from '../../common/map/LandingColumns';
import { LandingMap } from '../../common/map/LandingMap';
import { hourMarks } from '../../common/map/hourMarks';
import { modelColor } from '../charts/flightChartTraces';
import { useModelFlights } from '../useModelFlights';
import { Landing3D } from './Landing3D';

const card = 'space-y-2 rounded-xl bg-surface p-3 ring-1 ring-line/10';

const CONTROLS_WIDTH = '19rem';

type Zone = Extract<LandingZoneRun, { kind: 'done' }>;

/** The controls, the hours and the landing zone on one map, and what each says. */
export function LandingResults({
  flight,
  latitudeDeg,
  longitudeDeg,
  timezone,
  paneHeight,
  controls,
}: {
  flight: ResultFlight;
  latitudeDeg: number;
  longitudeDeg: number;
  timezone: string | undefined;
  paneHeight?: number | undefined;
  controls: ReactNode;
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
  const models = useModelFlights(flight.id, flight.result);
  const modelPaths = useMemo(
    () =>
      (models?.others ?? []).map((m) => {
        const branch = flightBranches(m.result)[picked];
        return {
          name: m.name,
          color: modelColor(m.slot),
          path: trackPoints(branch?.series),
          landing: landedPoint(branch),
        };
      }),
    [models, picked],
  );
  // In its column from the start, so the first result does not move it.
  if (!hours && !zone && !models) return <LandingColumns controlsWidth={CONTROLS_WIDTH} controls={controls} />;

  const outlook = zone?.outlooks.bodies[picked];
  const landing = landedPoint(branches[picked]);
  const drawable = landing !== null || models !== null || marks.length > 0 || outlook !== undefined;
  return (
    <LandingColumns
      controlsWidth={CONTROLS_WIDTH}
      controls={
        <>
          {controls}
          {branches.length > 1 && (
            <RadioGroup
              legend={t('env.landing.zone.stage')}
              options={branches.map((_, i) => String(i))}
              value={String(picked)}
              onChange={(i) => setStage(Number(i))}
              fmt={(i) => stageLabel(t, Number(i), branches[Number(i)]?.name)}
            />
          )}
        </>
      }
      map={
        drawable ? (
          in3d ? (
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
              models={modelPaths}
              ownModel={models?.own}
              ownColor={models?.ownSlot ? modelColor(models.ownSlot) : undefined}
              distanceUnit={dist}
              paneHeight={paneHeight}
            />
          )
        ) : (
          <p className="text-xs text-ink-muted">{t('flight.notLanded')}</p>
        )
      }
      results={
        <>
          {hours && (
            <div className={card}>
              <HourTable hours={hours} stage={picked} timezone={timezone} chosen={t('env.landing.flownHour')} />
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
        </>
      }
    />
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
