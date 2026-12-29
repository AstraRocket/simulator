import { useMemo } from 'react';
import { useWorkspaceStore, selectShownFlight } from '../../state/store';
import { toResultFlight, type ResultFlight } from '../../services/flight/simulations';

export function useResultFlight() {
  const shown = useWorkspaceStore(selectShownFlight);

  // useMemo, not a selector: a zustand selector building a fresh object re-renders forever.
  const flight = useMemo<ResultFlight | null>(() => toResultFlight(shown), [shown]);

  // The shown simulation's flight; null while it was never flown, as after Undo takes away the one just flown.
  const pathResult = flight?.result ?? null;

  return { flight, pathResult };
}
