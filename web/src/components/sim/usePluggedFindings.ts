import { useMemo } from 'react';
import { useWorkspaceStore, selectOutdated, configOf } from '../../state/store';
import type { Simulation } from '../../services/flight/simulations';
import { pluggedFindings, type PluggedDependent } from '../../services/flight/pluggedCharges';
import { partLabel } from '../../i18n/format';

const NONE: PluggedDependent[] = [];

export function usePluggedFindings(sim: Simulation | null | undefined): PluggedDependent[] {
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const outdated = useWorkspaceStore((s) => (sim ? selectOutdated(s, sim) : true));
  return useMemo(() => {
    if (!sim?.result || outdated) return NONE;
    const found = pluggedFindings(tree, configOf(configs, sim), sim.result);
    return found.length ? found : NONE;
  }, [sim, tree, configs, outdated]);
}

type T = (key: string, opts?: Record<string, unknown>) => string;

export const pluggedValues = (f: PluggedDependent, t: T) => ({
  part: partLabel(t, f.part),
  mounts: f.plugged.map((m) => partLabel(t, m)).join(', '),
});

export const pluggedWarningText = (f: PluggedDependent, t: T): string =>
  t(f.kind === 'device' ? 'sim.pluggedDevice' : 'sim.pluggedIgnition', pluggedValues(f, t));
