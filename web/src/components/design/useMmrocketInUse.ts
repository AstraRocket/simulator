import { useSettings } from '../../state/useSettings';
import { useWorkspaceStore } from '../../state/store';
import { useEngineStore } from '../../state/engineStore';

/** Whether the MMRocket model is in use: on the Astra engine, the only one that flies it, by the settings or any simulation. */
export function useMmrocketInUse(): boolean {
  const onAstra = useEngineStore((s) => s.backend) === 'astra';
  const global = useSettings().settings.simulation.aeroModel === 'mmrocket';
  const anySim = useWorkspaceStore((s) => s.sims.some((x) => x.prefs?.aeroModel === 'mmrocket'));
  return onAstra && (global || anySim);
}
