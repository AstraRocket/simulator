import { useMemo } from 'react';
import type { RocketTree } from '../../engine/openRocketEngine';
import type { FlightConfig } from '../../services/flight/flightConfigs';
import { configOf, useWorkspaceStore } from '../../state/store';

/** The design, a simulation and the flight configuration it flies; null for a simulation that is gone. */
function useSimConfig(simId: string) {
  const tree = useWorkspaceStore((s) => s.tree);
  const sim = useWorkspaceStore((s) => s.sims.find((x) => x.id === simId));
  const configs = useWorkspaceStore((s) => s.configs);
  return { tree, sim, config: sim ? configOf(configs, sim) : null };
}

/** {@link useSimConfig} with what `pick` reads from the design under that configuration; empty without one. */
export function useSimPick<T>(simId: string, pick: (tree: RocketTree, config: FlightConfig) => T[]) {
  const { tree, sim, config } = useSimConfig(simId);
  const picked = useMemo(() => (config ? pick(tree, config) : []), [tree, config, pick]);
  return { tree, sim, config, picked };
}
