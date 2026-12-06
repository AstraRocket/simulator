import { ASTRA_ONLY_OPTIONS, type AstraOnlyReduction, type SimulationOptions } from './types';

/** A batch asked a backend for a figure only astra computes. */
export class AstraOnlyReductionError extends Error {
  constructor(readonly reduction: AstraOnlyReduction) {
    super(`The reduction '${reduction}' is computed only by the Astra engine.`);
    this.name = 'AstraOnlyReductionError';
  }
}

/** A flight asked a backend for an option only astra flies. */
export class AstraOnlyOptionError extends Error {
  constructor(readonly option: (typeof ASTRA_ONLY_OPTIONS)[number] | 'aeroModel') {
    super(`The option '${option}' is flown only by the Astra engine.`);
    this.name = 'AstraOnlyOptionError';
  }
}

/**
 * Refuses options that set anything only astra flies, an aerodynamic model other than OpenRocket's included: a
 * backend that is not astra calls this before flying.
 */
export function refuseAstraOnlyOptions(options: SimulationOptions): void {
  const set = ASTRA_ONLY_OPTIONS.find((k) => options[k] !== undefined);
  if (set !== undefined) throw new AstraOnlyOptionError(set);
  if (options.aeroModel !== undefined && options.aeroModel !== 'openrocket')
    throw new AstraOnlyOptionError('aeroModel');
}
