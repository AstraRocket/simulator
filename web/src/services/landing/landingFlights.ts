import { readLocalJson, writeLocalJson } from '../storage/localPref';
import { nsKey } from '../storage/storageKeys';

/** How many flights each landing button runs, kept in this browser. At the start, 4 under each of GEFS's 31 winds. */
export const LANDING_FLIGHTS = { min: 1, max: 300, start: 124 } as const;

const KEY = nsKey('landingFlights');

const fit = (n: number) => Math.min(LANDING_FLIGHTS.max, Math.max(LANDING_FLIGHTS.min, Math.round(n)));
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

let held: number | null = null;

export function landingFlights(): number {
  return (held ??= fit(readLocalJson(KEY, isCount, LANDING_FLIGHTS.start)));
}

/** Held as well as written, so it still lasts for the session where storage is blocked or full. Returns what was kept. */
export function rememberLandingFlights(n: number): number {
  held = fit(n);
  writeLocalJson(KEY, held);
  return held;
}

/** Flights for each of `ways` hours or winds: `flights` shared out evenly, rounded up so none gets fewer. */
export const flightsEach = (flights: number, ways: number): number => (ways > 0 ? Math.ceil(flights / ways) : 0);
