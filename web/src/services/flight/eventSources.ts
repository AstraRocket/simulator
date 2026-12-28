import type { FlightEvent, FlightResult } from '../../engine/types';
import { flightBranches } from './flightColumns';

/**
 * Every branch's events, or null when none names the part it came from: a result read from a file names its events
 * without ids, so it cannot be matched to parts.
 */
export function sourcedEvents(result: FlightResult): FlightEvent[] | null {
  const events = flightBranches(result).flatMap((b) => b.events ?? []);
  return events.some((e) => e.sourceId != null) ? events : null;
}

/** The ids of the parts that raised an event of `type`. */
export const firedIds = (events: readonly FlightEvent[], type: FlightEvent['type']): Set<string> =>
  new Set(events.flatMap((e) => (e.type === type && e.sourceId != null ? [e.sourceId] : [])));
