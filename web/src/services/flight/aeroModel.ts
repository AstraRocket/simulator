import type { SimulationOptions } from '../../engine/types';

/**
 * Which aerodynamics a flight uses: OpenRocket's own Extended Barrowman, or MMRocket, mmrocket-sim's model built on
 * RASAero II's methods (supersonic corrections, fin interference and the stubby-nose floor) as one choice. The
 * engines keep the three switches apart; the app offers them only together.
 */
export type AeroModel = 'openrocket' | 'mmrocket';

export const AERO_MODELS: readonly AeroModel[] = ['openrocket', 'mmrocket'];

/** Each model's name. */
export const AERO_MODEL_LABELS: Record<AeroModel, string> = {
  openrocket: 'settings.aeroModelOption.openrocket',
  mmrocket: 'settings.aeroModelOption.mmrocket',
};

/** The model a run on this engine flies: MMRocket only on astra; OpenRocket always flies its own. */
export const flownAeroModel = (model: AeroModel, onAstra: boolean): AeroModel => (onAstra ? model : 'openrocket');

export const aeroModelOf = (v: unknown, fallback: AeroModel = 'openrocket'): AeroModel =>
  v === 'openrocket' || v === 'mmrocket' ? v : fallback;

/** The engines' switches for a model; none at all when there is no model, so the backend default applies. */
export function aeroModelOptions(
  model: AeroModel | undefined,
): Pick<SimulationOptions, 'rogersKbf' | 'supersonicAero' | 'stubbyNoseFloor'> {
  if (model === undefined) return {};
  const on = model === 'mmrocket';
  return { rogersKbf: on, supersonicAero: on, stubbyNoseFloor: on };
}

/**
 * The model a settings object saved before the choice existed meant: MMRocket when either of the two switches it
 * had (Rogers Kbf, supersonic aero) was on. The old keys are dropped.
 */
export function migrateAeroModel(o: Record<string, unknown>, fallback?: AeroModel): void {
  const old = o['rogersKbf'] === true || o['supersonicAero'] === true;
  const had = 'rogersKbf' in o || 'supersonicAero' in o;
  delete o['rogersKbf'];
  delete o['supersonicAero'];
  if (o['aeroModel'] !== undefined) o['aeroModel'] = aeroModelOf(o['aeroModel'], fallback);
  else if (had) o['aeroModel'] = old ? 'mmrocket' : 'openrocket';
  else if (fallback !== undefined) o['aeroModel'] = fallback;
}

/** A copy of saved simulation settings with the model migrated (`migrateAeroModel`), OpenRocket's when none is set. */
export function withAeroModel<T extends object>(saved: T | undefined, fallback: AeroModel = 'openrocket'): Partial<T> {
  const raw: Record<string, unknown> = { ...(saved ?? {}) };
  migrateAeroModel(raw, fallback);
  return raw as Partial<T>;
}
