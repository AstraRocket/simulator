import type { StateCreator } from 'zustand';
import type { FlightResult } from '../engine/types';
import i18n from '../i18n';
import { astraFlightOf, simConditions, type Simulation } from '../services/flight/simulations';
import { AERO_MODELS, AERO_MODEL_LABELS, type AeroModel } from '../services/flight/aeroModel';
import { aeroTablesOf } from '../services/flight/aeroTables';
import { customExpressionsOf } from '../services/flight/customExpressions';
import { shownModels, type ModelComparison } from '../services/flight/modelComparison';
import { simulateInWorker, SimTimeoutError } from '../engine/simClient';
import { errorText } from '../i18n/keyedError';
import { loadSettings } from '../services/storage/settings';
import { withKey } from '../services/app/objectKeys';
import type { WorkspaceState } from './store';
import { batchBasis, flownStill, flyableSim, jobSlot } from './runBasis';
import { heldByFlight } from './flightLock';
import { replaceById } from './sliceShared';
import { selectShownSim } from './workspaceSelectors';

export interface ModelComparisonSlice {
  modelComparison: ModelComparison | null;
  modelComparisonRun: { simId: string; done: number; total: number } | null;
  /** The models the Results views leave out; a new comparison shows them all. */
  hiddenModels: readonly AeroModel[];
  setHiddenModels: (hidden: readonly AeroModel[]) => void;

  /** Flies one simulation with every aerodynamic model; its own model's flight becomes its result. */
  runAllModels: (simId: string) => Promise<void>;
  cancelAllModels: () => void;
}

export const selectModelComparisonFor = (s: WorkspaceState, simId: string): ModelComparison | null =>
  s.modelComparison?.simId === simId ? s.modelComparison : null;

/** The simulation's flights under every model, while its result is still the one flown with them. */
export const selectSimModels = (s: WorkspaceState, sim: Simulation): ModelComparison | null => {
  const c = selectModelComparisonFor(s, sim.id);
  const own = c?.flights.find((f) => f.model === c.own);
  return c && c.flights.length > 1 && own?.result === sim.result ? c : null;
};

// The last one built: a selector must return the same object until something changes.
let swapped: Simulation | null = null;
let swappedFrom: Simulation | null = null;

/** The shown simulation, with the first picked model's flight as its result when its own model is hidden. */
export const selectShownFlight = (s: WorkspaceState): Simulation => {
  const sim = selectShownSim(s);
  const comparison = s.hiddenModels.length ? selectSimModels(s, sim) : null;
  const result = comparison && shownModels(comparison, s.hiddenModels)?.[0]?.result;
  if (!result || result === sim.result) return sim;
  if (swapped?.result !== result || swappedFrom !== sim) {
    swapped = { ...sim, result };
    swappedFrom = sim;
  }
  return swapped;
};

/** The shown simulation, when `result` is its flight or its flight under another model. */
export const selectShownSimOf = (s: WorkspaceState, result: FlightResult): Simulation | null => {
  const shown = selectShownSim(s);
  const flown =
    shown.result === result || selectModelComparisonFor(s, shown.id)?.flights.some((f) => f.result === result);
  return flown ? shown : null;
};

export const isModelComparisonStale = (s: WorkspaceState, c: ModelComparison): boolean =>
  !flownStill(s, c.simId, { tree: c.tree, inputs: c.inputs, key: c.key });

const modelJob = jobSlot('modelComparisonRun');

export function abortModelComparison(): void {
  modelJob.abort();
}

export const createModelComparisonSlice: StateCreator<WorkspaceState, [], [], ModelComparisonSlice> = (set, get) => ({
  modelComparison: null,
  modelComparisonRun: null,
  hiddenModels: [],
  setHiddenModels: (hiddenModels) => set({ hiddenModels }),

  runAllModels: async (simId) => {
    const s = get();
    // Only astra flies a model other than OpenRocket's.
    if (s.modelComparisonRun || s.simPrefs.engine !== 'astra' || heldByFlight(s, set, 'models')) return;
    const flyable = flyableSim(s, set, simId);
    if (!flyable) return;
    const { sim, launch } = flyable;
    // One seed for every model, so turbulence does not mix with the models' differences.
    const { ranOn, flownFrom, flownKey, runPrefs, seed } = batchBasis(s, sim, flyable.config);
    const expressions = customExpressionsOf(ranOn);

    const job = modelJob.claim(set, simId, AERO_MODELS.length, { modelComparison: null });
    const problems: string[] = [];
    try {
      const flown = await Promise.all(
        AERO_MODELS.map(async (model) => {
          try {
            const result = await simulateInWorker(
              {
                tree: ranOn,
                config: flyable.config,
                options: {
                  ...simConditions(
                    launch,
                    { ...runPrefs, aeroModel: model, randomSeed: seed },
                    aeroTablesOf(sim.xmlExtra),
                    astraFlightOf(sim),
                  ),
                  ...(expressions.length ? { expressions } : {}),
                },
                lengthUnit: runPrefs.lengthUnit,
              },
              { signal: job.signal },
            );
            return [{ model, result }];
          } catch (e) {
            const message = e instanceof SimTimeoutError ? i18n.t('sim.timeout') : errorText(e, i18n.t);
            problems.push(i18n.t('sim.failedNamed', { name: i18n.t(AERO_MODEL_LABELS[model] as never), message }));
            return [];
          } finally {
            job.tick();
          }
        }),
      );
      if (job.signal.aborted) return;
      if (problems.length) set({ err: problems.join(' ') });
      const flights = flown.flat();
      if (!flights.length || !flownStill(get(), simId, { tree: ranOn, inputs: flownFrom })) return;

      const own = flights.find((f) => f.model === runPrefs.aeroModel);
      set((st) => ({
        modelComparison: { simId, tree: ranOn, inputs: flownFrom, key: flownKey, own: runPrefs.aeroModel, flights },
        hiddenModels: [],
        ...(own
          ? {
              sims: replaceById(st.sims, simId, (x) => ({
                ...x,
                result: own.result,
                resultKey: flownKey,
                resultLaunch: launch,
                fileSummary: undefined,
              })),
              simRuns: withKey(st.simRuns, simId, null),
            }
          : {}),
        lastRunIds: [simId],
        resultSimId: simId,
        view: loadSettings().simulation.viewAfterRun,
        tab: 'results',
      }));
    } finally {
      job.release();
    }
  },

  cancelAllModels: () => modelJob.cancel(),
});
