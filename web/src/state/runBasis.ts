import i18n from '../i18n';
import { sharedLauncher, withLauncher } from '../services/design/launcher';
import type { RocketTree } from '../engine/types';
import { primaryMotor, type FlightConfig } from '../services/flight/flightConfigs';
import { configPowerClass } from '../services/flight/powerClass';
import { configDryMass } from '../services/design/buildRocket';
import { isComplete } from '../services/flight/requiredLaunch';
import {
  effectivePrefs,
  freshSeed,
  resultKey,
  sameSimInputs,
  simInputs,
  type SimInputs,
  type Simulation,
} from '../services/flight/simulations';
import { designBlocker, designBlockerText, unflyable, unflyableText } from '../services/flight/runnability';
import type { WorkspaceState } from './store';
import { configOf, displayUnits } from './workspaceSelectors';

// A leaf module: the slices load while store.ts does.

/** Worded for the launcher these simulations fly from; with none given, the design's. */
export const launcherT = (tree: RocketTree, sims: readonly Pick<Simulation, 'launch'>[] = []) =>
  withLauncher(
    i18n.t as unknown as (key: string, options?: Record<string, unknown>) => string,
    sharedLauncher(
      sims.map((x) => x.launch),
      tree,
    ),
  );

export function refusedDesign(s: WorkspaceState, set: (patch: Partial<WorkspaceState>) => void): boolean {
  const blocker = designBlocker(s.tree);
  if (blocker) set({ err: designBlockerText(blocker, i18n.t) });
  return blocker !== null;
}

/**
 * The simulation a batch job flies, with its configuration and complete launch. Null when it cannot fly, with the
 * reason shown when there is one.
 */
export function flyableSim(s: WorkspaceState, set: (patch: Partial<WorkspaceState>) => void, simId: string) {
  if (refusedDesign(s, set)) return null;
  const sim = s.sims.find((x) => x.id === simId);
  if (!sim) return null;
  const config = configOf(s.configs, sim);
  const reason = unflyable(
    sim,
    primaryMotor(s.tree, config),
    configPowerClass(s.tree, config, configDryMass(s.rocket, s.tree, config)),
  );
  if (reason) {
    set({ err: unflyableText({ id: sim.id, name: sim.name, reason }, launcherT(s.tree, [sim]), displayUnits()) });
    return null;
  }
  // Captured: the `isComplete` narrowing would be lost on `sim.launch` inside a caller's closures.
  const launch = sim.launch;
  if (!isComplete(launch)) return null;
  return { sim, config, launch };
}

export function flownStill(
  s: WorkspaceState,
  simId: string,
  from: { tree: RocketTree; inputs: SimInputs; key?: string },
): boolean {
  if (s.tree !== from.tree) return false;
  const sim = s.sims.find((x) => x.id === simId);
  if (!sim) return false;
  const config = configOf(s.configs, sim);
  if (!sameSimInputs(from.inputs, simInputs(sim, config))) return false;
  return from.key === undefined || resultKey(s.tree, config, sim, s.simPrefs) === from.key;
}

type JobRun = 'driftSweepRun' | 'modelComparisonRun' | 'motorGuideRun' | 'optimizerRun';
type SetState = (patch: Partial<WorkspaceState> | ((s: WorkspaceState) => Partial<WorkspaceState>)) => void;

/** One batch job at a time in `run`: a new claim aborts the last, and only the current job moves or clears the counter. */
export function jobSlot(run: JobRun) {
  let current: AbortController | null = null;
  const patch = (v: WorkspaceState[JobRun]) => ({ [run]: v }) as Partial<WorkspaceState>;
  return {
    abort(): void {
      current?.abort();
      current = null;
    },
    /** Stops the job; its own `release` clears the counter. */
    cancel(): void {
      current?.abort();
    },
    claim(set: SetState, simId: string, total: number, reset: Partial<WorkspaceState>) {
      current?.abort();
      const abort = new AbortController();
      current = abort;
      set({ ...reset, ...patch({ simId, done: 0, total }), err: null });
      const mine = () => current === abort;
      return {
        signal: abort.signal,
        mine,
        // A replacing job's counter must not be ticked by this one's stragglers.
        tick(): void {
          if (mine()) set((st) => (st[run] ? patch({ ...st[run], done: st[run].done + 1 }) : {}));
        },
        release(): void {
          if (!mine()) return;
          current = null;
          set(patch(null));
        },
      };
    },
  };
}

// Capture before any await: the state can change underneath it.
export function batchBasis(s: WorkspaceState, sim: Simulation, config: FlightConfig) {
  const runPrefs = effectivePrefs(s.simPrefs, sim.prefs);
  return {
    ranOn: s.tree,
    flownFrom: simInputs(sim, config),
    flownKey: resultKey(s.tree, config, sim, s.simPrefs),
    runPrefs,
    seed: runPrefs.randomSeed ?? freshSeed(),
  };
}
