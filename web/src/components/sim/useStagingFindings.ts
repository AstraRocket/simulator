import { useMemo } from 'react';
import { useWorkspaceStore, selectOutdated, configOf } from '../../state/store';
import type { Simulation } from '../../services/flight/simulations';
import {
  stagingFlightFindings,
  type SeparationWait,
  type StagingFinding,
  type UnlitWait,
} from '../../services/flight/stagingTriggers';
import { partLabel } from '../../i18n/format';

const NONE: StagingFinding[] = [];

/** The staging the flight shows did not happen, though the configuration asked for it. */
export function useStagingFindings(sim: Simulation | null | undefined): StagingFinding[] {
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const outdated = useWorkspaceStore((s) => (sim ? selectOutdated(s, sim) : true));
  return useMemo(() => {
    if (!sim?.result || outdated) return NONE;
    const found = stagingFlightFindings(tree, configOf(configs, sim), sim.result);
    return found.length ? found : NONE;
  }, [sim, tree, configs, outdated]);
}

type T = (key: string, opts?: Record<string, unknown>) => string;

const UNLIT: Record<UnlitWait, string> = {
  burnout: 'staging.unlitBurnout',
  ejection: 'staging.unlitEjection',
};

const NO_SEPARATION: Record<SeparationWait, string> = {
  ignition: 'staging.noSeparationIgnition',
  burnout: 'staging.noSeparationBurnout',
  ejection: 'staging.noSeparationEjection',
  ejectionPlugged: 'staging.noSeparationEjectionPlugged',
  upperIgnition: 'staging.noSeparationUpperIgnition',
};

/** One sentence, in the present tense, so it reads the same before a flight and after it. */
export const stagingText = (f: StagingFinding, t: T): string =>
  t(f.kind === 'ignition' ? UNLIT[f.waits] : NO_SEPARATION[f.waits], { part: partLabel(t, f.part) });

export const stagingHelp = (f: StagingFinding, t: T): string =>
  t(f.kind === 'ignition' ? 'staging.unlitHelp' : 'staging.noSeparationHelp');
