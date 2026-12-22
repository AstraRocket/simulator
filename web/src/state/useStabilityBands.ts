import { useMemo } from 'react';
import { stabilityBands, type StabilityBands } from '../services/flight/simReport';
import { useSettings } from './useSettings';

/** The user's stability bands, from Settings. */
export function useStabilityBands(): StabilityBands {
  const { stabilityMarginalMin, stabilityStableMin, stabilityOverStableMax } = useSettings().settings.simulation;
  return useMemo(
    () => stabilityBands({ stabilityMarginalMin, stabilityStableMin, stabilityOverStableMax }),
    [stabilityMarginalMin, stabilityStableMin, stabilityOverStableMax],
  );
}
