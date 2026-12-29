import { useMemo } from 'react';
import type { FlightResult } from '../../engine/types';
import { useUnits } from '../../prefs/useUnits';
import { effectivePrefs } from '../../services/flight/simulations';
import { sharedDeviceNames } from '../../services/flight/recoveryFlown';
import type { FlightSheet } from '../../services/report/flightSummaryPdf';
import { selectShownSimOf, useWorkspaceStore } from '../../state/store';
import { useSettings } from '../../state/useSettings';
import { useStabilityBands } from '../../state/useStabilityBands';
import { useLauncherT } from '../common/useLauncher';
import { flightSheet } from './flightSheet';

/** Writes out a flight's figures and events, judged by the limits of the simulation `shown` belongs to. */
export function useFlightSheet(shown: FlightResult | null): (flight: FlightResult) => FlightSheet {
  const t = useLauncherT('shown');
  const u = useUnits();
  const { settings } = useSettings();
  const stabilityBands = useStabilityBands();
  const sim = useWorkspaceStore((st) => (shown ? selectShownSimOf(st, shown) : null));
  const tree = useWorkspaceStore((st) => st.tree);
  const sharedNames = useMemo(() => sharedDeviceNames(tree.components), [tree]);
  const { railExitVelocityMin, railExitTwrMin, landingSpeedMax } = settings.simulation;
  return (flight) =>
    flightSheet(flight, t, u, {
      railExitVelocityMin,
      railExitTwrMin,
      landingSpeedMax,
      stabilityBands,
      rodLengthM: sim?.launch.launchRodLengthM ?? null,
      deploymentSpeedWarn: effectivePrefs(settings.simulation, sim?.prefs).deploymentSpeedWarn,
      sharedNames,
    });
}
