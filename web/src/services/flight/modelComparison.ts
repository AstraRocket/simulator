import type { FlightResult, RocketTree } from '../../engine/types';
import type { AeroModel } from './aeroModel';
import type { SimInputs } from './simulations';

/** One simulation flown once with each aerodynamic model, everything else the same. */
export interface ModelComparison {
  simId: string;
  tree: RocketTree;
  // Compared by reference (`sameSimInputs`).
  inputs: SimInputs;
  key: string;
  /** The simulation's own model, which the others are compared with. */
  own: AeroModel;
  /** In the models' order; a model whose flight failed is left out. */
  flights: { model: AeroModel; result: FlightResult }[];
}

/**
 * The flights of the models not hidden, the simulation's own first, each with its place among them all; null when fewer
 * than two flew. Hiding every one shows them all.
 */
export function shownModels(
  { own, flights }: Pick<ModelComparison, 'own' | 'flights'>,
  hidden: readonly AeroModel[],
): { model: AeroModel; result: FlightResult; slot: number }[] | null {
  const first = flights.find((f) => f.model === own);
  if (!first || flights.length < 2) return null;
  const all = [first, ...flights.filter((f) => f !== first)].map((f, slot) => ({ ...f, slot }));
  const shown = all.filter((f) => !hidden.includes(f.model));
  return shown.length ? shown : all;
}
