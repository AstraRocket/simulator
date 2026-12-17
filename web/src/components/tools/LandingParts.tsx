import { useTranslation } from 'react-i18next';
import { fmtDegrees, fmtGroundDistance, useUnits } from '../../prefs/useUnits';
import { insideZones } from '../../services/landing/landingZones';
import type { LandingRun } from '../../services/landing/landingEstimate';
import { QNum } from '../sim/QNum';
import { useLandingIn3d } from '../../state/landingZoneStore';
import { EstimateMap } from './EstimateMap';
import { HourTable } from '../common/HourTable';
import { CardGroup } from '../common/CardGroup';
import { TermRow } from '../common/TermRow';
import { AltimeterCloudCredit, LandingHazards } from '../common/LandingHazards';
import { OpenMeteoCredit } from '../common/OpenMeteoCredit';
import { formatCoord } from '../../services/map/slippyMap';
import { fmtSiteTime } from '../../i18n/format';
import { RadioGroup } from '../common/RadioGroup';
import type { LandingForm } from './LandingEstimator';
import { minutesSeconds } from './minutesSeconds';
import { siteAltitudeUnit } from '../sim/launchSection';

export function LandingFlightCard({ form }: { form: LandingForm }) {
  const { t } = useTranslation();
  const u = useUnits();
  const { apogee, setApogee, recovery, setRecovery, dual, firstRate, setFirstRate } = form;
  const { mainRate, setMainRate, mainAgl, setMainAgl } = form;
  return (
    <CardGroup title={t('landing.flight')}>
      <QNum
        label={t('landing.apogee')}
        field="landingApogee"
        kind="distance"
        u={u}
        stepSi={10}
        minSi={1}
        maxSi={30_000}
        required
        missing={apogee == null}
        value={apogee}
        onChange={setApogee}
      />
      <RadioGroup
        legend={t('landing.recovery')}
        options={['single', 'dual'] as const}
        value={recovery}
        onChange={setRecovery}
        fmt={(r) => t(`landing.recovery_${r}`)}
      />
      <QNum
        label={t(dual ? 'landing.drogueRate' : 'landing.descentRate')}
        field="landingFirstRate"
        kind="velocity"
        u={u}
        stepSi={0.5}
        minSi={0.1}
        maxSi={150}
        required
        missing={firstRate == null}
        value={firstRate}
        onChange={setFirstRate}
      />
      {dual && (
        <>
          <QNum
            label={t('landing.mainRate')}
            field="landingMainRate"
            kind="velocity"
            u={u}
            stepSi={0.5}
            minSi={0.1}
            maxSi={150}
            required
            missing={mainRate == null}
            value={mainRate}
            onChange={setMainRate}
          />
          <QNum
            label={t('landing.mainAltitude')}
            field="landingMainAltitude"
            kind="distance"
            u={u}
            stepSi={10}
            minSi={1}
            maxSi={30_000}
            required
            missing={mainAgl == null}
            hint={mainAgl != null && apogee != null && mainAgl >= apogee ? t('landing.mainAboveApogee') : undefined}
            value={mainAgl}
            onChange={setMainAgl}
          />
        </>
      )}
    </CardGroup>
  );
}

export function LandingResult({
  run,
  estimate: e,
  latitudeDeg,
  longitudeDeg,
  outdated,
  paneHeight,
}: {
  run: LandingRun;
  estimate: NonNullable<LandingRun['estimate']>;
  latitudeDeg: number;
  longitudeDeg: number;
  outdated: boolean;
  paneHeight?: number | undefined;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const dist = u.plain('distance');
  const fmtM = (m: number) => fmtGroundDistance(dist, m);
  const outlook = run.outlooks.bodies[0];
  const in3d = useLandingIn3d();
  const validTime = fmtSiteTime(run.validUnix * 1000, run.answer.timezone);
  return (
    <>
      {outdated && <p className="text-xs text-warn-400">{t('landing.outdated')}</p>}
      <EstimateMap run={run} latitudeDeg={latitudeDeg} longitudeDeg={longitudeDeg} paneHeight={paneHeight} />
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-4 gap-y-2 rounded-xl bg-surface p-3 text-xs ring-1 ring-line/10">
        <TermRow label={t('landing.lands')}>{formatCoord(e.nominal.landingLatDeg, e.nominal.landingLonDeg, 5)}</TermRow>
        <TermRow label={t('landing.distance')}>{fmtM(e.nominal.distanceM)}</TermRow>
        <TermRow label={t('landing.bearing')}>{fmtDegrees(u, e.nominal.bearingDeg)}</TermRow>
        <TermRow label={t('landing.descentTime')}>{minutesSeconds(e.nominal.timeS)}</TermRow>
        {e.ensemble && outlook ? (
          <TermRow label={t('outlook.radius90')}>{fmtM(outlook.radius90M)}</TermRow>
        ) : (
          <TermRow label={t('landing.zone')}>
            {e.ellipse ? `${fmtM(2 * e.ellipse.semiMajorM)} × ${fmtM(2 * e.ellipse.semiMinorM)}` : t('landing.noZone')}
          </TermRow>
        )}
        <TermRow label={t('landing.groundAtLanding')}>
          {/* An elevation, in the unit the site's own elevation field shows. */}
          {fmtGroundDistance(siteAltitudeUnit(u), e.nominal.groundElevationM)}
        </TermRow>
        <TermRow label={t('env.when')}>{validTime}</TermRow>
      </dl>
      <p className="text-xs text-ink-muted">
        {e.ensemble
          ? t('landing.ensembleNote', {
              descents: e.samples.length,
              winds: e.ensemble.winds,
              time: fmtSiteTime(e.ensemble.validUnix * 1000, run.answer.timezone),
            })
          : t('landing.estimateNote', { descents: e.samples.length, hours: e.hours })}
      </p>
      {e.ensemble && outlook && !insideZones(e.nominal.landing, outlook.zones) && (
        <p className="text-xs text-warn-400">{t(in3d ? 'outlook.outsidePinned' : 'outlook.outside')}</p>
      )}
      {!run.terrain && <p className="text-xs text-warn-400">{t('landing.flatGround')}</p>}
      {run.answer.endpoint === 'archive' && <p className="text-xs text-warn-400">{t('landing.surfaceWindOnly')}</p>}
      <div className="space-y-2 rounded-xl bg-surface p-3 ring-1 ring-line/10">
        <HourTable hours={e.byHour} stage={0} timezone={run.answer.timezone} chosen={t('landing.chosenHour')} />
      </div>
      <div className="rounded-xl bg-surface p-3 ring-1 ring-line/10">
        <LandingHazards hazards={outlook?.hazards ?? null} />
      </div>
      <OpenMeteoCredit />
      <AltimeterCloudCredit />
    </>
  );
}
