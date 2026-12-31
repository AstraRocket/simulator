import { fmtCalibers, fmtNum, stageLabel, withFixedUnit } from '../../i18n/format';
import { NO_VALUE } from '../../i18n/noValue';
import type { FlightResult } from '../../engine/api';
import {
  EVENT_EXTRAS,
  EVENT_NAME,
  eventRows,
  flownDelay,
  landingSplit,
  highestRecordedOnly,
  landingVerdict,
  seriesAtEvent,
  type EventRow,
  type ExtraKey,
} from '../../services/flight/flightEvents';
import { stabilityTone, stabilityVerdictKey, type StabilityBands } from '../../services/flight/simReport';
import { WEATHERCOCK_LIMIT_DEG, maxWindMs } from '../../services/flight/weathercock';
import { componentName } from '../../services/app/warningText';
import { degToRad, unitScope } from '../../prefs/units';
import { fmtDegrees, qAlphaUnit, type Units } from '../../prefs/useUnits';
import { deploymentVerdict, lastDeployment } from './speedWarnings';
import { flightFigures } from './simColumns';
import type { FlightSheet, SheetEvent, SheetStat } from '../../services/report/flightSummaryPdf';

// The summary cards and the events table as text, in the units the screen shows them in.

const LANDING_VERDICT = {
  landed: 'sim.landed',
  noRecovery: 'sim.noRecovery',
  notLanded: 'flight.notLanded',
} as const;

type T = (key: string, opts?: Record<string, unknown>) => string;

/** A landing faster than the user's limit, m/s. A flight that never landed has no landing speed to judge. */
export const landsTooFast = (sim: FlightResult, landingSpeedMax: number): boolean =>
  landingVerdict(sim) !== 'notLanded' && sim.summary.groundHitVelocity > landingSpeedMax;

/** "Landed", and "Too fast" after it when the landing is over the user's limit. */
export function landingStatus(sim: FlightResult, t: T, landingSpeedMax: number): string {
  const verdict = t(LANDING_VERDICT[landingVerdict(sim)]);
  return landsTooFast(sim, landingSpeedMax) ? `${verdict} · ${t('limits.tooFast')}` : verdict;
}

export interface SheetContext {
  /** m/s. */
  railExitVelocityMin: number;
  /** Thrust over weight at launcher exit. */
  railExitTwrMin: number;
  /** m/s. */
  landingSpeedMax: number;
  stabilityBands: StabilityBands;
  /** m, or null when the shown simulation is not this flight. */
  rodLengthM: number | null;
  /** m/s: the simulation's effective value. */
  deploymentSpeedWarn: number;
  sharedNames: ReadonlySet<string>;
}

/** The figures under an event's name: rail exit margin, TWR and AoA, Max-Q's q and Mach. */
export function eventExtras(row: EventRow, t: T, u: Units): string[] {
  const q = u.at(unitScope('sim', 'maxQ'), 'pressure');
  return (EVENT_EXTRAS[row.type] ?? []).flatMap((k: ExtraKey) => {
    const v = row[k];
    if (v == null || !Number.isFinite(v)) return [];
    switch (k) {
      case 'stability':
        return [fmtCalibers(v, t)];
      case 'twr':
        return [`${t('flight.twr')} ${fmtNum(v, 1)}`];
      case 'aoa':
        return [`${t('flight.aoa')} ${u.fmtSym('angle', v, 1)}`];
      case 'mach':
        return [`${t('flight.mach')} ${fmtNum(v, 2)}`];
      case 'q':
        return [q.fmtSym(v)];
      case 'delay':
        return [`${t('flight.delay')} ${withFixedUnit(v, t('units.second'))}`];
    }
  });
}

const sec = (t: T, v: number, digits: number): string => withFixedUnit(v, t('units.second'), digits);

function railStats(sim: FlightResult, t: T, u: Units, ctx: SheetContext): SheetStat[] {
  const s = sim.summary;
  const rodExit = u.at(unitScope('sim', 'rodExit'), 'velocity');
  const railCpUnit = u.at(unitScope('sim', 'railCp'), 'length');
  const railNeededUnit = u.at(unitScope('sim', 'railNeeded'), 'length');
  const maxWindUnit = u.at(unitScope('sim', 'maxWind'), 'windspeed');
  const { exitTime, exitMargin, exitTwr, exitAoa } = flightFigures(sim);
  const railCp = seriesAtEvent(sim, 'LAUNCHROD', 'cpLocation');
  const out: SheetStat[] = [
    {
      label: t('sim.rodExit'),
      value: rodExit.fmtSym(s.launchRodVelocity),
      status: s.launchRodVelocity >= ctx.railExitVelocityMin ? undefined : t('limits.belowMin'),
    },
  ];
  if (exitMargin != null) {
    const cal = `${fmtNum(exitMargin, 2)} ${t('stability.caliber')}`;
    out.push({
      label: t('sim.railMargin'),
      detail: railCp != null ? `${t('flight.cp')} ${railCpUnit.fmtSym(railCp)}` : undefined,
      tone: stabilityTone(exitMargin, ctx.stabilityBands),
      value: railCp != null ? `${cal} · ${t('flight.cp')} ${railCpUnit.fmtSym(railCp)}` : cal,
      status: t(stabilityVerdictKey(exitMargin, ctx.stabilityBands)),
    });
  }
  if (exitTime != null) out.push({ label: t('sim.exitTime'), value: sec(t, exitTime, 2) });
  if (exitTwr != null) {
    out.push({
      label: t('sim.exitTwr'),
      value: fmtNum(exitTwr, 1),
      status: exitTwr >= ctx.railExitTwrMin ? undefined : t('limits.belowMin'),
    });
  }
  if (exitAoa != null) {
    out.push({
      label: t('sim.exitAoa'),
      value: u.fmtSym('angle', exitAoa),
      status: exitAoa > degToRad(WEATHERCOCK_LIMIT_DEG) ? t('limits.aboveMax') : undefined,
    });
  }
  out.push({
    label: t('sim.maxWindEstimated', { angle: fmtDegrees(u, WEATHERCOCK_LIMIT_DEG) }),
    value: maxWindUnit.fmtSym(maxWindMs(s.launchRodVelocity)),
  });
  // Undefined when not reported; null when no rod is long enough.
  if (s.railLengthNeeded !== undefined) {
    const needed = s.railLengthNeeded;
    const forSpeed = t('sim.railNeededFor', { speed: rodExit.fmtSym(ctx.railExitVelocityMin) });
    out.push({
      label: t('sim.railNeeded'),
      detail: forSpeed,
      value: needed == null ? NO_VALUE : `${railNeededUnit.fmtSym(needed)} · ${forSpeed}`,
      status:
        needed == null
          ? t('sim.railNeverReaches')
          : ctx.rodLengthM != null && needed > ctx.rodLengthM
            ? t('sim.railLonger')
            : undefined,
    });
  }
  return out;
}

function flightStats(sim: FlightResult, t: T, u: Units, ctx: SheetContext): SheetStat[] {
  const s = sim.summary;
  const out: SheetStat[] = [];
  if (s.optimumDelay != null) {
    const delay = flownDelay(sim);
    const detail = delay != null ? t('sim.delayUsed', { delay: sec(t, delay, 1) }) : undefined;
    const value = sec(t, s.optimumDelay, 1);
    out.push({ label: t('sim.optDelay'), value: detail ? `${value} · ${detail}` : value, detail });
  }
  // A flight cut off on the way up has a highest recorded point, not an apogee.
  const cutOff = highestRecordedOnly(sim);
  out.push({ label: t('sim.toApogee'), value: cutOff ? NO_VALUE : sec(t, s.timeToApogee, 1) });
  out.push({
    label: t(cutOff ? 'sim.highestRecorded' : 'sim.apogee'),
    value: u.at(unitScope('sim', 'apogee'), 'distance').fmtSym(s.maxAltitude),
  });
  if (s.deploymentVelocity != null) {
    const verdict = deploymentVerdict(
      s.deploymentVelocity,
      sim.warnings,
      ctx.deploymentSpeedWarn,
      lastDeployment(sim.events),
      ctx.sharedNames,
    );
    out.push({
      label: t('sim.deployVelocity'),
      value: u.at(unitScope('sim', 'deployVelocity'), 'velocity').fmtSym(s.deploymentVelocity),
      status: verdict === 'tooSlow' ? t('limits.tooSlow') : verdict === 'tooFast' ? t('limits.tooFast') : undefined,
    });
  }
  const landingVel = u.at(unitScope('sim', 'landing'), 'velocity');
  const split = landingSplit(sim);
  out.push({
    label: t('sim.landing'),
    value: Number.isFinite(s.groundHitVelocity) ? landingVel.fmtSym(s.groundHitVelocity) : NO_VALUE,
    status: landingStatus(sim, t, ctx.landingSpeedMax),
    detail:
      split &&
      t('sim.landingSplit', {
        vertical: landingVel.fmtSym(split.vertical),
        horizontal: landingVel.fmtSym(split.horizontal),
      }),
    tone: landingVerdict(sim) === 'landed' && !landsTooFast(sim, ctx.landingSpeedMax) ? 'text-ink-soft' : undefined,
  });
  // The card's second line, as two figures that share a line in the PDF and the CSV.
  if (split) {
    out.push({ label: t('sim.landingVert'), value: landingVel.fmtSym(split.vertical), newRow: true });
    out.push({ label: t('sim.landingHoriz'), value: landingVel.fmtSym(split.horizontal) });
  }
  out.push({ label: t('sim.flightTime'), value: sec(t, s.flightTime, 1) });
  const { downrange } = flightFigures(sim);
  if (downrange != null) {
    out.push({ label: t('sim.downrange'), value: u.at(unitScope('sim', 'downrange'), 'distance').fmtSym(downrange) });
  }
  return out;
}

function peakStats(sim: FlightResult, t: T, u: Units): SheetStat[] {
  const s = sim.summary;
  const maxQUnit = u.at(unitScope('sim', 'maxQ'), 'pressure');
  const { maxQ, maxQAlpha, maxRoll, cdAtMaxQ, minMargin, maxMargin } = flightFigures(sim);
  const qAlpha = qAlphaUnit(maxQUnit, u);
  const out: SheetStat[] = [
    { label: t('sim.maxAccel'), value: u.at(unitScope('sim', 'maxAccel'), 'acceleration').fmtSym(s.maxAcceleration) },
    { label: t('sim.maxSpeed'), value: u.at(unitScope('sim', 'maxSpeed'), 'velocity').fmtSym(s.maxVelocity) },
    { label: t('sim.maxMach'), value: fmtNum(s.maxMachNumber, 2) },
  ];
  if (maxQ != null) out.push({ label: t('sim.maxQ'), value: maxQUnit.fmtSym(maxQ) });
  if (maxQAlpha != null) {
    out.push({ label: t('sim.maxQAlpha'), value: `${fmtNum(qAlpha.toUi(maxQAlpha), 1)} ${qAlpha.sym}` });
  }
  if (maxRoll != null) {
    out.push({ label: t('sim.maxRollRate'), value: u.at(unitScope('sim', 'maxRoll'), 'rollRate').fmtSym(maxRoll) });
  }
  if (cdAtMaxQ != null) out.push({ label: t('sim.cdAtMaxQ'), value: fmtNum(cdAtMaxQ, 3) });
  const cal = (v: number) => `${fmtNum(v, 2)} ${t('stability.caliber')}`;
  if (minMargin != null) out.push({ label: t('sim.minMargin'), value: cal(minMargin) });
  if (maxMargin != null) out.push({ label: t('sim.maxMargin'), value: cal(maxMargin) });
  return out;
}

/** The events table's units. */
export const eventUnits = (u: Units) => ({
  alt: u.at(unitScope('events', 'altitude'), 'distance'),
  spd: u.at(unitScope('events', 'velocity'), 'velocity'),
  rng: u.at(unitScope('events', 'range'), 'distance'),
});

export function flightSheet(sim: FlightResult, t: T, u: Units, ctx: SheetContext): FlightSheet {
  const { alt, spd, rng } = eventUnits(u);
  const staged = (sim.branches?.length ?? 0) > 1;
  const events = eventRows(sim).map((r): SheetEvent => ({
    event: r.source
      ? `${t(EVENT_NAME[r.type] ?? r.type)} ${componentName(r.source, t)}`
      : t(EVENT_NAME[r.type] ?? r.type),
    stage: staged ? stageLabel(t, r.branch, r.branchName) : '',
    time: fmtNum(r.time, 2),
    altitude: r.altitude != null ? alt.fmt(r.altitude) : NO_VALUE,
    velocity: r.velocity != null ? spd.fmt(r.velocity, 1) : NO_VALUE,
    vertical: r.vertical != null ? spd.fmt(r.vertical, 1) : NO_VALUE,
    horizontal: r.horizontal != null ? spd.fmt(r.horizontal, 1) : NO_VALUE,
    range: r.range != null ? rng.fmt(r.range) : NO_VALUE,
    details: eventExtras(r, t, u).join(' · '),
  }));
  return {
    stats: sim.summary ? [...railStats(sim, t, u, ctx), ...flightStats(sim, t, u, ctx), ...peakStats(sim, t, u)] : [],
    staged,
    altitudeUnit: alt.sym,
    velocityUnit: spd.sym,
    rangeUnit: rng.sym,
    events,
  };
}
