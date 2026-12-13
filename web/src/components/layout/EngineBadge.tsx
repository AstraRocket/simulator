import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useEngineStore } from '../../state/engineStore';
import { useSettings } from '../../state/useSettings';
import { useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import { fmtSig, withUnit } from '../../i18n/format';
import { AERO_MODEL_LABELS, flownAeroModel } from '../../services/flight/aeroModel';
import { STEPPER_LABELS } from '../sim/simOptionFields';

const ENGINE_NAME = {
  astra: 'settings.engineOption.astra',
  'or-wasm': 'settings.engineOption.orWasm',
  'or-js': 'settings.engineOption.orJs',
} as const;

/** The engine in the header, with the simulator options a new run flies on hover or focus. */
export function EngineBadge() {
  const { t } = useTranslation();
  const backend = useEngineStore((s) => s.backend);
  const { settings } = useSettings();
  const u = useUnits();
  const tipId = useId();

  if (!backend) return null;
  const astra = backend === 'astra';
  const label = astra ? 'astra' : backend === 'or-wasm' ? 'wasm' : 'js';
  const sim = settings.simulation;
  const model = flownAeroModel(sim.aeroModel, astra);
  const mmrocket = model === 'mmrocket';
  // As typed in settings: no padded zeros.
  const seconds = (s: number) => withUnit(fmtSig(s, 6), t('units.second'));
  const angle = u.at(unitScope('settings', 'maxAngleStep'), 'angle');
  const rows: [string, string, boolean?][] = [
    [t('settings.engine'), t(ENGINE_NAME[backend]), astra],
    ...(astra ? [[t('settings.aeroModel'), t(AERO_MODEL_LABELS[model]), mmrocket] as [string, string, boolean]] : []),
    [t('settings.calcMethod'), t(mmrocket ? 'settings.calcMethodMmrocket' : 'settings.calcMethodValue'), mmrocket],
    [t('settings.simMethod'), t(STEPPER_LABELS[sim.stepper])],
    [t('settings.timeStep'), seconds(sim.timeStep)],
    [t('settings.maxTime'), seconds(sim.maxTime)],
    [t('settings.maxAngleStep'), withUnit(fmtSig(angle.toUi(sim.maxAngleStep), 4), angle.sym)],
  ];

  return (
    <span className="group relative inline-flex">
      {/* A button so a keyboard can reach the details, which show on focus as on hover. */}
      <button
        type="button"
        aria-describedby={tipId}
        // astra in its own lower case: one letter longer than wasm, and the header's row has no room for it in capitals.
        className={`inline-flex items-center gap-0.5 rounded text-[9px] font-semibold tracking-wide outline-none focus-visible:ring-1 focus-visible:ring-accent-400 ${astra ? 'text-accent-300' : `uppercase ${backend === 'or-js' ? 'text-ink-muted' : 'text-ok-300'}`}`}
      >
        {astra && (
          <span aria-hidden="true" className="text-warn-300">
            ⚠
          </span>
        )}
        {label}
      </button>
      <div
        id={tipId}
        role="tooltip"
        className="invisible absolute left-0 top-full z-50 mt-1.5 w-80 rounded-lg bg-raised p-3 text-xs font-normal normal-case tracking-normal text-ink-soft opacity-0 shadow-xl ring-1 ring-line/10 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        <p className="mb-1.5 font-semibold text-ink">{t('settings.simOptions')}</p>
        <dl className="space-y-0.5">
          {rows.map(([name, value, accent]) => (
            <div key={name} className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-muted">{name}</dt>
              <dd className={`text-right ${accent ? 'font-medium text-accent-300' : ''}`}>{value}</dd>
            </div>
          ))}
        </dl>
        {astra && <Warning text={t('engine.betaWarn')} />}
        {mmrocket && <Warning text={t('settings.aeroModelConfirm')} />}
      </div>
    </span>
  );
}

function Warning({ text }: { text: string }) {
  return (
    <p className="mt-2 flex gap-1.5 border-t border-line/10 pt-2 leading-snug text-warn-300">
      <span aria-hidden="true">⚠</span>
      <span>{text}</span>
    </p>
  );
}
