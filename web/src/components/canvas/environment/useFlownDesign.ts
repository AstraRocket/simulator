import { useMemo } from 'react';
import { useWorkspaceStore } from '../../../state/store';
import type { ResultFlight } from '../../../services/flight/simulations';

/** The design as it is now, and the simulation `flight` came from, for flying it again under other weather, with
 * the aerodynamic model `flight` flew. */
export function useFlownDesign(flight: ResultFlight) {
  const simPrefs = useWorkspaceStore((s) => s.simPrefs);
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const rocket = useWorkspaceStore((s) => s.rocket);
  const own = useWorkspaceStore((s) => s.sims.find((x) => x.id === flight.id));
  const model = useWorkspaceStore((s) => s.modelComparison?.flights.find((f) => f.result === flight.result)?.model);
  // Another model's flight, shown while the simulation's own is hidden.
  const other = own?.result === flight.result ? undefined : model;
  const sim = useMemo(() => own && (other ? { ...own, prefs: { ...own.prefs, aeroModel: other } } : own), [own, other]);
  return { simPrefs, tree, configs, rocket, sim };
}
