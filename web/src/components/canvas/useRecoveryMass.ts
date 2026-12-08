import { useMemo } from 'react';
import { useWorkspaceStore, selectActive, selectConfig, selectOutdated } from '../../state/store';
import { descentMass } from '../../services/flight/recoverySizing';
import { sustainerDescentMass } from '../../services/flight/recoveryFlown';
import { flownMotorCopies } from '../../services/flight/powerClass';
import { stageDescent } from '../../services/flight/stageDescent';

/** kg, each stage's dry structure alone, as the built design weighs it; empty before a build. */
export function useStageMasses(): readonly number[] {
  const rocket = useWorkspaceStore((s) => s.rocket);
  return useMemo(() => {
    if (!rocket) return [];
    try {
      return rocket.stageFigures().map((f) => f.mass);
    } catch {
      return [];
    }
  }, [rocket]);
}

export function useRecoveryMass() {
  const tree = useWorkspaceStore((s) => s.tree);
  const info = useWorkspaceStore((s) => s.info);
  const result = useWorkspaceStore((s) => selectActive(s).result);
  const outdated = useWorkspaceStore((s) => selectOutdated(s));
  const config = useWorkspaceStore(selectConfig);
  const stageMasses = useStageMasses();
  const recovery = useMemo(() => {
    const measured = sustainerDescentMass(outdated ? null : result);
    if (measured != null) return { mass: measured, estimated: false };
    const est = descentMass(info?.mass, flownMotorCopies(tree, config));
    if (est == null) return null;
    // A booster that drops off does not come down with the sustainer.
    return { mass: stageDescent(tree, config, 0, stageMasses)?.mass ?? est, estimated: true };
  }, [info?.mass, tree, config, result, outdated, stageMasses]);
  return { recoveryWeight: recovery?.mass, recoveryEstimated: recovery?.estimated ?? true };
}
