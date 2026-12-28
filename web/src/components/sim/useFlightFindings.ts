import { useMemo } from 'react';
import { useWorkspaceStore, selectOutdated, configOf } from '../../state/store';
import type { Simulation } from '../../services/flight/simulations';
import type { FlightConfig } from '../../services/flight/flightConfigs';
import type { FlightResult, RocketTree } from '../../engine/types';

/**
 * What `find` reads from a simulation's flight against the design and its configuration, or nothing for a
 * simulation not flown or out of date. `find` must be a module-level function, so the memo holds.
 */
export function useFlightFindings<F>(
  sim: Simulation | null | undefined,
  find: (tree: RocketTree, config: FlightConfig, result: FlightResult) => F[],
  none: F[],
): F[] {
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const outdated = useWorkspaceStore((s) => (sim ? selectOutdated(s, sim) : true));
  return useMemo(() => {
    if (!sim?.result || outdated) return none;
    const found = find(tree, configOf(configs, sim), sim.result);
    return found.length ? found : none;
  }, [sim, tree, configs, outdated, find, none]);
}
