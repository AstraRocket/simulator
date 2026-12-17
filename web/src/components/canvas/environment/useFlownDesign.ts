import { useWorkspaceStore } from '../../../state/store';
import type { ResultFlight } from '../../../services/flight/simulations';

/** The design as it is now, and the simulation `flight` came from, for flying it again under other weather. */
export function useFlownDesign(flight: ResultFlight) {
  const simPrefs = useWorkspaceStore((s) => s.simPrefs);
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const rocket = useWorkspaceStore((s) => s.rocket);
  const sim = useWorkspaceStore((s) => s.sims.find((x) => x.id === flight.id));
  return { simPrefs, tree, configs, rocket, sim };
}
