import { useStabilityBands } from '../../state/useStabilityBands';
import { useMemo } from 'react';
import { useLauncherT } from '../common/useLauncher';
import { fmtNum, withFixedUnit } from '../../i18n/format';
import { useScopedUnit } from '../common/useScopedUnit';
import { fmtDegrees, qAlphaUnit, useUnits } from '../../prefs/useUnits';
import { NO_VALUE } from '../../i18n/noValue';
import { degToRad, unitScope } from '../../prefs/units';
import type { FlightResult } from '../../engine/api';
import {
  flownDelay,
  highestRecordedOnly,
  landingSplit,
  landingVerdict,
  seriesAtEvent,
} from '../../services/flight/flightEvents';
import { stabilityTone, stabilityVerdictKey } from '../../services/flight/simReport';
import { useSettings } from '../../state/useSettings';
import { Stat } from '../common/Stat';
import { deploymentVerdict, lastDeployment } from './speedWarnings';
import { sharedDeviceNames } from '../../services/flight/recoveryFlown';
import { selectShownSim, selectShownSimOf, useWorkspaceStore } from '../../state/store';
import { effectivePrefs } from '../../services/flight/simulations';
import { WEATHERCOCK_LIMIT_DEG, maxWindMs } from '../../services/flight/weathercock';
import { useModelFlights } from '../canvas/useModelFlights';
import { ModelComparisonCard } from './ModelComparisonCard';
import { SafetyCard } from './SafetyCard';
import { flightFigures } from './simColumns';
import { landingStatus, landsTooFast } from './flightSheet';
import { FlightExportButtons } from './FlightExportButtons';

const goodTone = 'text-ok-400';

const warnTone = 'text-warn-400';

function RailExitStats({ sim }: { sim: FlightResult }) {
  const t = useLauncherT('shown');
  const u = useUnits();
  const rodExit = useScopedUnit(unitScope('sim', 'rodExit'), 'velocity');
  const railCpUnit = useScopedUnit(unitScope('sim', 'railCp'), 'length');
  const railNeededUnit = useScopedUnit(unitScope('sim', 'railNeeded'), 'length');
  const maxWindUnit = useScopedUnit(unitScope('sim', 'maxWind'), 'windspeed');
  const { settings } = useSettings();
  const { railExitVelocityMin, railExitTwrMin } = settings.simulation;
  const bands = useStabilityBands();
  const rodLengthM = useWorkspaceStore((st) => selectShownSimOf(st, sim)?.launch.launchRodLengthM ?? null);
  const s = sim.summary;
  // At rail exit, unlike the on-pad Stability tile (Mach 0.3, fully loaded).
  const { exitTime: rodTime, exitMargin: railMargin, exitTwr: railTwr, exitAoa: railAoa } = flightFigures(sim);
  const railCp = seriesAtEvent(sim, 'LAUNCHROD', 'cpLocation');
  return (
    <>
      <Stat
        card
        label={t('sim.rodExit')}
        value={rodExit.fmt(s.launchRodVelocity)}
        unit={rodExit.chip(t('sim.rodExit'))}
        // Compared in SI, like the stored threshold.
        tone={s.launchRodVelocity >= railExitVelocityMin ? goodTone : warnTone}
        status={s.launchRodVelocity >= railExitVelocityMin ? undefined : t('limits.belowMin')}
      />
      {railMargin != null && (
        <Stat
          card
          label={t('sim.railMargin')}
          value={fmtNum(railMargin, 2)}
          unit={t('stability.caliber')}
          sub={
            railCp != null ? (
              <>
                {t('flight.cp')} {railCpUnit.fmt(railCp)} {railCpUnit.chip(t('sim.railMargin'))}
              </>
            ) : undefined
          }
          tone={stabilityTone(railMargin, bands)}
          status={t(stabilityVerdictKey(railMargin, bands))}
        />
      )}
      {rodTime != null && <Stat card label={t('sim.exitTime')} value={fmtNum(rodTime, 2)} unit={t('units.second')} />}
      {railTwr != null && (
        <Stat
          card
          label={t('sim.exitTwr')}
          value={fmtNum(railTwr, 1)}
          unit={t('sim.exitTwrSub')}
          tone={railTwr >= railExitTwrMin ? goodTone : warnTone}
          status={railTwr >= railExitTwrMin ? undefined : t('limits.belowMin')}
        />
      )}
      {railAoa != null && (
        <Stat
          card
          label={t('sim.exitAoa')}
          value={u.fmt('angle', railAoa)}
          unit={u.sym('angle')}
          tone={railAoa > degToRad(WEATHERCOCK_LIMIT_DEG) ? warnTone : goodTone}
          status={railAoa > degToRad(WEATHERCOCK_LIMIT_DEG) ? t('limits.aboveMax') : undefined}
        />
      )}
      {/* Exit speed times tan 20°: the wind that keeps rail-exit AoA within 20°. */}
      <Stat
        card
        label={t('sim.maxWindEstimated', { angle: fmtDegrees(u, WEATHERCOCK_LIMIT_DEG) })}
        value={maxWindUnit.fmt(maxWindMs(s.launchRodVelocity))}
        unit={maxWindUnit.chip(t('sim.maxWindEstimated', { angle: fmtDegrees(u, WEATHERCOCK_LIMIT_DEG) }))}
      />
      {/* Undefined when not reported; null when no rod is long enough. */}
      {s.railLengthNeeded !== undefined && (
        <Stat
          card
          label={t('sim.railNeeded')}
          value={s.railLengthNeeded == null ? NO_VALUE : railNeededUnit.fmt(s.railLengthNeeded)}
          unit={s.railLengthNeeded != null ? railNeededUnit.chip(t('sim.railNeeded')) : undefined}
          sub={t('sim.railNeededFor', { speed: rodExit.fmtSym(railExitVelocityMin) })}
          tone={
            s.railLengthNeeded == null || (rodLengthM != null && s.railLengthNeeded > rodLengthM) ? warnTone : goodTone
          }
          status={
            s.railLengthNeeded == null
              ? t('sim.railNeverReaches')
              : rodLengthM != null && s.railLengthNeeded > rodLengthM
                ? t('sim.railLonger')
                : undefined
          }
        />
      )}
    </>
  );
}

function FlightStats({ sim }: { sim: FlightResult }) {
  const t = useLauncherT('shown');
  const apogee = useScopedUnit(unitScope('sim', 'apogee'), 'distance');
  const deployVel = useScopedUnit(unitScope('sim', 'deployVelocity'), 'velocity');
  const landingVel = useScopedUnit(unitScope('sim', 'landing'), 'velocity');
  const downrangeUnit = useScopedUnit(unitScope('sim', 'downrange'), 'distance');
  const { settings } = useSettings();
  const ownPrefs = useWorkspaceStore((st) => selectShownSimOf(st, sim)?.prefs);
  const { deploymentSpeedWarn } = effectivePrefs(settings.simulation, ownPrefs);
  const tree = useWorkspaceStore((st) => st.tree);
  const sharedNames = useMemo(() => sharedDeviceNames(tree.components), [tree]);
  const s = sim.summary;
  const deployVerdict =
    s?.deploymentVelocity != null
      ? deploymentVerdict(
          s.deploymentVelocity,
          sim.warnings,
          deploymentSpeedWarn,
          lastDeployment(sim.events),
          sharedNames,
        )
      : null;
  const { downrange } = flightFigures(sim);
  const delay = flownDelay(sim);
  const split = landingSplit(sim);
  const landed = landingVerdict(sim);
  // A flight cut off on the way up has a highest recorded point, not an apogee.
  const cutOff = highestRecordedOnly(sim);
  return (
    <>
      {s.optimumDelay != null && (
        <Stat
          card
          label={t('sim.optDelay')}
          value={fmtNum(s.optimumDelay, 1)}
          unit={t('units.second')}
          sub={delay != null ? t('sim.delayUsed', { delay: withFixedUnit(delay, t('units.second')) }) : undefined}
        />
      )}
      <Stat
        card
        label={t('sim.toApogee')}
        value={cutOff ? NO_VALUE : fmtNum(s.timeToApogee, 1)}
        unit={cutOff ? undefined : t('units.second')}
      />
      <Stat
        card
        label={t(cutOff ? 'sim.highestRecorded' : 'sim.apogee')}
        value={apogee.fmt(s.maxAltitude)}
        unit={apogee.chip(t('sim.apogee'))}
        tone="text-accent-400"
      />
      {s.deploymentVelocity != null && (
        <Stat
          card
          label={t('sim.deployVelocity')}
          value={deployVel.fmt(s.deploymentVelocity)}
          unit={deployVel.chip(t('sim.deployVelocity'))}
          tone={deployVerdict ? warnTone : goodTone}
          status={
            deployVerdict === 'tooSlow'
              ? t('limits.tooSlow')
              : deployVerdict === 'tooFast'
                ? t('limits.tooFast')
                : undefined
          }
        />
      )}
      <Stat
        card
        label={t('sim.landing')}
        value={Number.isFinite(s.groundHitVelocity) ? landingVel.fmt(s.groundHitVelocity) : NO_VALUE}
        unit={Number.isFinite(s.groundHitVelocity) ? landingVel.chip(t('sim.landing')) : undefined}
        sub={
          split
            ? t('sim.landingSplit', {
                vertical: landingVel.fmtSym(split.vertical),
                horizontal: landingVel.fmtSym(split.horizontal),
              })
            : undefined
        }
        tone={landed === 'landed' && !landsTooFast(sim, settings.simulation.landingSpeedMax) ? undefined : warnTone}
        status={landingStatus(sim, t, settings.simulation.landingSpeedMax)}
      />
      <Stat card label={t('sim.flightTime')} value={fmtNum(s.flightTime, 1)} unit={t('units.second')} />
      {downrange != null && (
        <Stat
          card
          label={t('sim.downrange')}
          value={downrangeUnit.fmt(downrange)}
          unit={downrangeUnit.chip(t('sim.downrange'))}
        />
      )}
    </>
  );
}

function PeakStats({ sim }: { sim: FlightResult }) {
  const t = useLauncherT('shown');
  const u = useUnits();
  const maxAccel = useScopedUnit(unitScope('sim', 'maxAccel'), 'acceleration');
  const maxQUnit = useScopedUnit(unitScope('sim', 'maxQ'), 'pressure');
  const maxSpeed = useScopedUnit(unitScope('sim', 'maxSpeed'), 'velocity');
  const maxRollUnit = useScopedUnit(unitScope('sim', 'maxRoll'), 'rollRate');
  const s = sim.summary;
  // The kernel does not record Max-Q, so it is derived from the flight data.
  const { maxQ: peakQ, maxQAlpha: peakQAlpha, maxRoll: peakRoll, cdAtMaxQ, minMargin, maxMargin } = flightFigures(sim);
  const qAlpha = qAlphaUnit(maxQUnit, u);
  return (
    <>
      <Stat
        card
        label={t('sim.maxAccel')}
        value={maxAccel.fmt(s.maxAcceleration)}
        unit={maxAccel.chip(t('sim.maxAccel'))}
      />
      <Stat
        card
        label={t('sim.maxSpeed')}
        value={maxSpeed.fmt(s.maxVelocity)}
        unit={maxSpeed.chip(t('sim.maxSpeed'))}
      />
      <Stat card label={t('sim.maxMach')} value={fmtNum(s.maxMachNumber, 2)} unit={t('flight.mach')} />
      {peakQ != null && (
        <Stat card label={t('sim.maxQ')} value={maxQUnit.fmt(peakQ)} unit={maxQUnit.chip(t('sim.maxQ'))} />
      )}
      {/* In Max q's pressure unit times the angle unit, so both read in the same pressure. */}
      {peakQAlpha != null && (
        <Stat card label={t('sim.maxQAlpha')} value={fmtNum(qAlpha.toUi(peakQAlpha), 1)} unit={qAlpha.sym} />
      )}
      {peakRoll != null && (
        <Stat
          card
          label={t('sim.maxRollRate')}
          value={maxRollUnit.fmt(peakRoll)}
          unit={maxRollUnit.chip(t('sim.maxRollRate'))}
        />
      )}
      {cdAtMaxQ != null && <Stat card label={t('sim.cdAtMaxQ')} value={fmtNum(cdAtMaxQ, 3)} />}
      {minMargin != null && (
        <Stat card label={t('sim.minMargin')} value={fmtNum(minMargin, 2)} unit={t('stability.caliber')} />
      )}
      {maxMargin != null && (
        <Stat card label={t('sim.maxMargin')} value={fmtNum(maxMargin, 2)} unit={t('stability.caliber')} />
      )}
    </>
  );
}

/** One flight's figures as cards. */
export function SummaryCards({ sim, wide = false, label }: { sim: FlightResult; wide?: boolean; label: string }) {
  return (
    <section
      aria-label={label}
      className={`grid gap-2 ${wide ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6' : 'grid-cols-2'}`}
    >
      <RailExitStats sim={sim} />
      <FlightStats sim={sim} />
      <PeakStats sim={sim} />
    </section>
  );
}

export function SimSummary({
  sim,
  simName,
  designName,
  wide = false,
  cards = true,
  safety = true,
}: {
  sim: FlightResult | null;
  simName?: string;
  designName?: string;
  /** More columns and the models table, for the Summary view's full width. */
  wide?: boolean;
  /** Off where the caller draws them, each model's with its events. */
  cards?: boolean;
  /** Off where the caller puts the safety card further up. */
  safety?: boolean;
}) {
  const t = useLauncherT('shown');
  const simId = useWorkspaceStore((st) => selectShownSim(st).id);
  const models = useModelFlights(simId, sim ?? undefined);
  if (!sim?.summary) return null;
  return (
    <div className="space-y-3">
      {safety && <SafetyCard />}
      {wide && <ModelComparisonCard />}
      <div className="flex justify-end">
        <FlightExportButtons sim={sim} simName={simName} designName={designName} />
      </div>
      {cards && !models && <SummaryCards sim={sim} wide={wide} label={t('sims.summary')} />}
      {cards &&
        models &&
        [{ name: models.own, result: sim }, ...models.others].map((m) => (
          <div key={m.name} className="space-y-2">
            <h3 className="text-sm font-semibold text-ink-strong">{m.name}</h3>
            <SummaryCards sim={m.result} wide={wide} label={`${t('sims.summary')} · ${m.name}`} />
          </div>
        ))}
    </div>
  );
}
