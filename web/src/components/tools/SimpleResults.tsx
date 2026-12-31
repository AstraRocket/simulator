import { useStabilityBands } from '../../state/useStabilityBands';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../state/useSettings';
import { unitScope } from '../../prefs/units';
import { NO_VALUE } from '../../i18n/noValue';
import { fmtCalibers, fmtNum, withUnit } from '../../i18n/format';
import { Notice } from '../common/Notice';
import { ToolResultCard } from './ToolLayout';
import {
  SIMPLE_MACH_CAUTION,
  SIMPLE_NOSE_CALIBERS,
  simpleBodyLength,
  simpleFins,
  simpleIssues,
  type SimpleIssue,
} from '../../services/flight/simpleRocket';
import { stabilityTone } from '../../services/flight/simReport';
import type { SimpleRocket } from './useSimpleRocket';

export function SimpleProblem({ rocket }: { rocket: SimpleRocket }) {
  const { t } = useTranslation();
  const { u, lengthUnit, problem, inputs } = rocket;
  // One element, always mounted, swapping its text: a live region created with its text is not announced,
  // and a different element for the empty state would be a new region each time a problem appears.
  const shown = !!problem && !!inputs;
  return (
    <Notice tone="warn" role="status" className={shown ? '' : 'sr-only'}>
      {!problem || !inputs
        ? null
        : problem === 'tooShort'
          ? t('simpleTool.tooShort', {
              nose: SIMPLE_NOSE_CALIBERS,
              length: lengthUnit('simpleLength').fmtSym(inputs.diameterM * SIMPLE_NOSE_CALIBERS),
            })
          : problem === 'finsTooLong'
            ? t('simpleTool.finsTooLong', {
                fin: lengthUnit('simpleFinRoot').fmtSym(simpleFins(inputs).rootChordM),
                body: lengthUnit('simpleLength').fmtSym(simpleBodyLength(inputs)),
              })
            : problem === 'cgOutside'
              ? t('simpleTool.cgOutside', { length: lengthUnit('simpleLength').fmtSym(inputs.lengthM) })
              : t('simpleTool.mountTooWide', {
                  mount: u.at(unitScope('launch', 'simpleMount'), 'motorDimensions').fmtSym(inputs.mountDiameterM),
                  body: u.at(unitScope('launch', 'simpleDiameter'), 'length').fmtSym(inputs.diameterM),
                })}
    </Notice>
  );
}

export function SimpleResultCard({ rocket }: { rocket: SimpleRocket }) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const bands = useStabilityBands();
  const { u, err, flown, key } = rocket;
  const seconds = (v: number | null) => (v == null ? null : withUnit(fmtNum(v, 1), t('units.second')));
  const fig = flown?.figures;
  const issues = fig
    ? simpleIssues(fig, {
        railExitMin: settings.simulation.railExitVelocityMin,
        deployWarn: settings.simulation.deploymentSpeedWarn,
        landingMax: settings.simulation.landingSpeedMax,
        stabilityBands: bands,
      })
    : new Set<SimpleIssue>();
  return (
    <ToolResultCard label={t('simpleTool.result')}>
      {err && (
        <Notice tone="danger" role="alert" className="mb-3">
          {err}
        </Notice>
      )}
      {!fig ? (
        <p className="text-xs text-ink-muted">{t('simpleTool.empty')}</p>
      ) : (
        <div className="space-y-4">
          {flown.key !== key && <p className="text-xs text-warn-400">{t('simpleTool.stale')}</p>}
          <Figures title={t('simpleTool.solid')}>
            <Figure
              label={t('simpleTool.railExit')}
              value={u.fmtSym('velocity', fig.railExit)}
              warn={
                issues.has('slowExit')
                  ? t('simpleTool.slowExit', {
                      speed: u.fmtSym('velocity', settings.simulation.railExitVelocityMin),
                    })
                  : null
              }
            />
            <Figure label={t('simpleTool.railTwr')} value={fig.railTwr == null ? null : fmtNum(fig.railTwr, 1)} />
            <Figure label={t('sim.maxAccel')} value={u.fmtSym('acceleration', fig.maxAcceleration)} />
            <Figure label={t('simpleTool.burnout')} value={seconds(fig.burnoutTime)} />
          </Figures>
          <Figures title={t('simpleTool.estimate')} note={t('simpleTool.estimateNote')}>
            <Figure
              label={t(fig.highestRecorded ? 'sim.highestRecorded' : 'sim.apogee')}
              value={u.fmtSym('distance', fig.apogee)}
            />
            <Figure
              label={t('simpleTool.burnoutAltitude')}
              value={fig.burnoutAltitude == null ? null : u.fmtSym('distance', fig.burnoutAltitude)}
            />
            <Figure label={t('sim.maxSpeed')} value={u.fmtSym('velocity', fig.maxVelocity)} />
            <Figure
              label={t('sim.maxMach')}
              value={fmtNum(fig.maxMach, 2)}
              warn={issues.has('mach') ? t('simpleTool.machNote', { mach: SIMPLE_MACH_CAUTION }) : null}
            />
            <Figure label={t('simpleTool.toApogee')} value={seconds(fig.timeToApogee)} />
            <Figure label={t('simpleTool.optimumDelay')} value={seconds(fig.optimumDelay)} />
            {flown.nearest != null && <Figure label={t('simpleTool.nearestDelay')} value={seconds(flown.nearest)} />}
            {fig.railStability != null && (
              <Figure
                label={t('simpleTool.railStability')}
                value={fmtCalibers(fig.railStability, t)}
                tone={stabilityTone(fig.railStability, bands)}
                warn={
                  issues.has('unstable')
                    ? t('simpleTool.lowStability', { min: calibers(bands.marginal) })
                    : issues.has('marginal')
                      ? t('simpleTool.marginalStability', {
                          low: calibers(bands.marginal),
                          high: calibers(bands.stable),
                        })
                      : issues.has('overStable')
                        ? t('simpleTool.overStability', { max: calibers(bands.overStable) })
                        : null
                }
              />
            )}
          </Figures>
          {fig.landingVelocity != null && (
            <Figures title={t('simpleTool.underChute')}>
              <Figure
                label={t('sim.deployVelocity')}
                value={fig.deployVelocity == null ? null : u.fmtSym('velocity', fig.deployVelocity)}
                warn={
                  issues.has('deployFast')
                    ? t('simpleTool.deployFast', {
                        speed: u.fmtSym('velocity', settings.simulation.deploymentSpeedWarn),
                      })
                    : null
                }
              />
              <Figure
                label={t('simpleTool.landingSpeed')}
                value={u.fmtSym('velocity', fig.landingVelocity)}
                warn={
                  issues.has('hardLanding')
                    ? t('simpleTool.landsHard', { speed: u.fmtSym('velocity', settings.simulation.landingSpeedMax) })
                    : null
                }
              />
              <Figure label={t('sim.flightTime')} value={seconds(fig.flightTime)} />
            </Figures>
          )}
          <p className="text-xs text-ink-muted">{t('simpleTool.stabilityNote')}</p>
        </div>
      )}
    </ToolResultCard>
  );
}

// A band edge as the locale writes it: 0.8 and 1, not 0.80 and 1.00.
const calibers = (cal: number) => fmtNum(cal, Number.isInteger(cal) ? 0 : 1);

function Figures({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</h3>
      {note && <p className="mt-0.5 text-xs text-ink-muted">{note}</p>}
      <dl className="mt-2 space-y-1">{children}</dl>
    </div>
  );
}

// `tone` colors the value and its warning; without one, a warning reads in the warning tone.
function Figure({
  label,
  value,
  warn,
  tone,
}: {
  label: string;
  value: string | null;
  warn?: string | null;
  tone?: string;
}) {
  const ink = tone ?? (warn ? 'text-warn-400' : 'text-ink');
  return (
    // A dl item holds only its dt and dd, so the warning is a second dd on its own line.
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className={`text-sm tabular-nums ${ink}`}>{value ?? NO_VALUE}</dd>
      {warn && <dd className={`w-full text-xs ${tone ?? 'text-warn-400'}`}>{warn}</dd>}
    </div>
  );
}
