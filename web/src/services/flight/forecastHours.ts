import type { RocketTree } from '../../engine/types';
import { simulateInWorker } from '../../engine/simClient';
import type { WeatherSource } from '../design/orkTree';
import { fetchWeather, HOUR_OFFSETS, sampleAtUnix, ymdInZone, type FetchOpts } from '../weather/openMeteo';
import { proposalFor, proposalPatch } from '../weather/weatherProposal';
import type { FlightConfig } from './flightConfigs';
import { landedPoint, type GroundPoint } from './groundTrack';
import type { CompleteLaunch } from './requiredLaunch';
import { flightsEach } from '../landing/landingFlights';
import { freshSeed, simConditions, type AstraFlight, type SimPrefs } from './simulations';
import type { AeroTables } from './aeroTables';
import { flightBranches } from './flightColumns';
import { launchLimitViolations, type LimitViolation } from './safetyLimits';
import type { PowerClass } from './powerClass';

export interface HourLanding {
  offset: number;
  /** Ms since the epoch. */
  validMs: number;
  /** Per branch, the middle of the hour's landings; null for a branch none of them landed within the time limit. */
  landings: (GroundPoint | null)[];
  outsideLimits?: LimitViolation[];
}

export const refusalKeys = (h: HourLanding): string[] =>
  (h.outsideLimits ?? []).map((v) => (v.field === 'windSpeed' ? 'env.landing.overWind' : 'env.landing.overRodAngle'));

/** The middle of each branch's landings over flights of one hour. */
function middles(flights: (GroundPoint | null)[][]): (GroundPoint | null)[] {
  const n = Math.max(0, ...flights.map((f) => f.length));
  return Array.from({ length: n }, (_, i) => {
    const landed = flights.flatMap((f) => (f[i] ? [f[i]] : []));
    if (!landed.length) return null;
    const sum = landed.reduce((a, p) => ({ east: a.east + p.east, north: a.north + p.north }), { east: 0, north: 0 });
    return { east: sum.east / landed.length, north: sum.north / landed.length };
  });
}

// The same seeds for every hour, so turbulence does not pass for the wind changing.
export async function flyForecastHours(
  q: {
    tree: RocketTree;
    config: FlightConfig;
    launch: CompleteLaunch;
    source: WeatherSource;
    prefs: SimPrefs;
    aeroTables?: AeroTables;
    /** What only astra flies (`astraFlightOf`). */
    astra?: AstraFlight;
    powerClass: PowerClass;
    /** Flights in all (`landingFlights`), shared out over the hours and rounded up; each has its own turbulence. */
    flights: number;
    apiKey?: string;
    onProgress?: (done: number, total: number) => void;
  },
  o: FetchOpts = {},
): Promise<HourLanding[]> {
  const { source } = q;
  const answer = await fetchWeather(
    {
      latitudeDeg: source.latitudeDeg,
      longitudeDeg: source.longitudeDeg,
      siteM: source.elevationM,
      date: source.date,
      today: ymdInZone((o.now ?? Date.now)(), source.timezone),
      apiKey: q.apiKey,
    },
    o,
  );
  const variant = answer.variants.find((v) => Math.abs(v.elevationM - source.elevationM) < 0.5) ?? answer.variants[0]!;
  const validUnix = Date.parse(source.validAt) / 1000;
  const groups = new Set(source.groups);
  const seed = q.prefs.randomSeed ?? freshSeed();

  const hours = HOUR_OFFSETS.flatMap((offset) => {
    const sample = sampleAtUnix(variant, validUnix + offset * 3600);
    return sample ? [{ offset, sample }] : [];
  });
  const repeats = flightsEach(q.flights, hours.length);
  const total = hours.length * repeats;
  let done = 0;
  q.onProgress?.(0, total);
  const ctl = new AbortController();
  const cancel = () => ctl.abort(o.signal?.reason);
  if (o.signal?.aborted) cancel();
  else o.signal?.addEventListener('abort', cancel, { once: true });
  const flyHour = async ({ offset, sample }: (typeof hours)[number]): Promise<HourLanding> => {
    const patch = proposalPatch(
      proposalFor(sample, variant.elevationM),
      groups,
      source.elevationApplied ? { launchAltitudeM: variant.elevationM } : undefined,
    );
    const { weatherSource: _source, ...launch } = { ...q.launch, ...patch } as CompleteLaunch;
    const validMs = sample.unix * 1000;
    const outsideLimits = launchLimitViolations(launch, q.powerClass);
    if (outsideLimits.length) {
      done += repeats;
      q.onProgress?.(done, total);
      return { offset, validMs, landings: [], outsideLimits };
    }
    const flights = await Promise.all(
      Array.from({ length: repeats }, async (_, repeat) => {
        const result = await simulateInWorker(
          {
            tree: q.tree,
            config: q.config,
            options: {
              ...simConditions(launch, { ...q.prefs, randomSeed: (seed + repeat) | 0 }, q.aeroTables, q.astra),
              series: 'summary',
            },
            // The worker's unit must not depend on the main-thread build having caught up.
            lengthUnit: q.prefs.lengthUnit,
          },
          { signal: ctl.signal },
        );
        q.onProgress?.(++done, total);
        return flightBranches(result).map((b) => landedPoint(b));
      }),
    );
    return { offset, validMs, landings: middles(flights) };
  };
  try {
    const out = await Promise.all(
      hours.map((h) =>
        flyHour(h).catch((e: unknown) => {
          ctl.abort();
          throw e;
        }),
      ),
    );
    return out.sort((a, b) => a.offset - b.offset);
  } finally {
    o.signal?.removeEventListener('abort', cancel);
  }
}
