import { useMemo } from 'react';
import type { RocketTree } from '../../engine/types';
import { configOf, selectMotorDims, selectShownSim, useWorkspaceStore } from '../../state/store';
import { useMountExhausts } from './useMountExhausts';

/** The shown flight's own: the picker may show one flown on another configuration than the one being edited. */
export function useFlownMotors(design: RocketTree, enabled: boolean) {
  const config = useWorkspaceStore((s) => configOf(s.configs, selectShownSim(s)));
  const motors = useMemo(() => selectMotorDims(design, config), [design, config]);
  const exhausts = useMountExhausts(design, config, enabled);
  return { motors, exhausts };
}
