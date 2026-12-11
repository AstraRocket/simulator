import { useTranslation } from 'react-i18next';
import { useWorkspaceStore } from '../../state/store';
import { flightHeldText, storeFlight, useLocalFlightJob, type FlightJob } from '../../state/flightLock';

/** Why `own` may not start now (another job is flying), or null when it may. */
export function useFlightHeld(own: FlightJob): string | null {
  const { t } = useTranslation();
  const store = useWorkspaceStore(storeFlight);
  const local = useLocalFlightJob();
  const job = store ?? local;
  return job && job !== own ? flightHeldText(job, t) : null;
}
