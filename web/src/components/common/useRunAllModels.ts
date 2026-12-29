import { useTranslation } from 'react-i18next';
import { useEngineStore } from '../../state/engineStore';
import { fireAction } from '../../state/fireAction';
import { useWorkspaceStore } from '../../state/store';
import { useFlightHeld } from './useFlightHeld';

/** Flying one simulation with every aerodynamic model, or stopping that; null off Astra, which alone flies them all. */
export function useRunAllModels(simId: string) {
  const { t } = useTranslation();
  const onAstra = useEngineStore((s) => s.backend) === 'astra';
  const run = useWorkspaceStore((s) => s.modelComparisonRun);
  const runAllModels = useWorkspaceStore((s) => s.runAllModels);
  const cancelAllModels = useWorkspaceStore((s) => s.cancelAllModels);
  const held = useFlightHeld('models');
  if (!onAstra) return null;
  return {
    busy: run !== null,
    held,
    label: run ? t('models.cancel', { done: run.done, total: run.total }) : t('models.run'),
    onClick: () => (run ? cancelAllModels() : fireAction(runAllModels(simId))),
  };
}
