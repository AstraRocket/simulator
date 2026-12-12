import { useMemo } from 'react';
import { useWorkspaceStore, selectActive, selectConfig, selectOutdated } from '../../state/store';
import { descentMass } from '../../services/flight/recoverySizing';
import { sustainerDescentMass } from '../../services/flight/recoveryFlown';
import { flownMotorCopies } from '../../services/flight/powerClass';
import { stageDescent } from '../../services/flight/stageDescent';
import { keptDryMass } from '../../services/design/buildRocket';

export function useRecoveryMass() {
  const tree = useWorkspaceStore((s) => s.tree);
  const info = useWorkspaceStore((s) => s.info);
  const result = useWorkspaceStore((s) => selectActive(s).result);
  const outdated = useWorkspaceStore((s) => selectOutdated(s));
  const config = useWorkspaceStore(selectConfig);
  const rocket = useWorkspaceStore((s) => s.rocket);
  const recovery = useMemo(() => {
    const measured = sustainerDescentMass(outdated ? null : result);
    if (measured != null) return { mass: measured, estimated: false };
    const est = descentMass(info?.mass, flownMotorCopies(tree, config));
    if (est == null) return null;
    // A booster that drops off does not come down with the sustainer.
    const descent = stageDescent(tree, config, 0, (keep) => keptDryMass(rocket, tree, config, keep));
    return { mass: descent?.mass ?? est, estimated: true };
  }, [info?.mass, tree, config, result, outdated, rocket]);
  return { recoveryWeight: recovery?.mass, recoveryEstimated: recovery?.estimated ?? true };
}
