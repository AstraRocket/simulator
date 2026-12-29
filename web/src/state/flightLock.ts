import { useEffect } from 'react';
import { create } from 'zustand';
import i18n from '../i18n';
import type { WorkspaceState } from './store';

// One flight job at a time: while anything flies, nothing else starts. Every job shares the sim worker pool, and a
// second job's flights would queue behind the first's (a drift sweep is up to 200), or slow it down.
// Monte Carlo joins as one more job here.

export type FlightJob =
  'sims' | 'models' | 'guide' | 'optimizer' | 'sweep' | 'benchtop' | 'benchtopGuide' | 'forecast' | 'landingZone';

/** Jobs the page runs outside the workspace store, each reported by the component that flies it. */
type LocalFlightJob = Extract<FlightJob, 'benchtop' | 'benchtopGuide' | 'forecast' | 'landingZone'>;

const useLocalFlight = create<{ job: LocalFlightJob | null }>(() => ({ job: null }));

type StoreFlags = Pick<
  WorkspaceState,
  'simBusy' | 'modelComparisonRun' | 'motorGuideRun' | 'optimizerRun' | 'driftSweepRun'
>;

/** The workspace store's own job in flight, if any. */
export function storeFlight(s: StoreFlags): FlightJob | null {
  if (s.simBusy) return 'sims';
  if (s.modelComparisonRun) return 'models';
  if (s.motorGuideRun) return 'guide';
  if (s.optimizerRun) return 'optimizer';
  if (s.driftSweepRun) return 'sweep';
  return null;
}

/** The job in flight, if any. */
export function flyingNow(s: StoreFlags): FlightJob | null {
  return storeFlight(s) ?? useLocalFlight.getState().job;
}

/** The job that keeps `own` from starting: any other one in flight. */
export function blockingFlight(s: StoreFlags, own: FlightJob): FlightJob | null {
  const job = flyingNow(s);
  return job && job !== own ? job : null;
}

const JOB_NAME: Record<FlightJob, string> = {
  sims: 'flying.sims',
  models: 'flying.models',
  guide: 'flying.guide',
  optimizer: 'flying.optimizer',
  sweep: 'flying.sweep',
  benchtop: 'flying.benchtop',
  benchtopGuide: 'flying.benchtop',
  forecast: 'flying.forecast',
  landingZone: 'flying.landingZone',
};

export function flightHeldText(job: FlightJob, t: (key: string, values?: Record<string, unknown>) => string): string {
  return t('flying.held', { job: t(JOB_NAME[job]) });
}

/** True, with the reason shown, when another job is in flight and `own` may not start. */
export function heldByFlight(
  s: WorkspaceState,
  set: (patch: Partial<WorkspaceState>) => void,
  own: FlightJob,
): boolean {
  const job = blockingFlight(s, own);
  if (job) set({ err: flightHeldText(job, i18n.t) });
  return job !== null;
}

/** Holds the lock for a job a component flies itself, while `busy`; released when it stops or unmounts. */
export function useReportFlying(job: LocalFlightJob, busy: boolean): void {
  useEffect(() => {
    if (!busy) return;
    useLocalFlight.setState({ job });
    return () => {
      if (useLocalFlight.getState().job === job) useLocalFlight.setState({ job: null });
    };
  }, [job, busy]);
}

/** The local job in flight, for the hook that disables a Run button. */
export const useLocalFlightJob = (): LocalFlightJob | null => useLocalFlight((s) => s.job);
