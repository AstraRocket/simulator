import type { RocketTree } from '../../engine/types';
import { simulateInWorker } from '../../engine/simClient';
import type { EnsembleWinds } from '../altimeterCloud/ensembleWinds';
import type { AeroTables } from './aeroTables';
import type { FlightConfig } from './flightConfigs';
import { flightBranches } from './flightColumns';
import { landedPoint, type GroundPoint } from './groundTrack';
import type { PowerClass } from './powerClass';
import type { CompleteLaunch } from './requiredLaunch';
import { launchLimitViolations } from './safetyLimits';
import { flightsEach } from '../landing/landingFlights';
import { freshSeed, simConditions, type AstraFlight, type SimPrefs } from './simulations';

export interface EnsembleFlights {
  /** Landings per branch, in the flight's own branch order. */
  landings: GroundPoint[][];
  /** Winds flown: separate draws of the weather, where repeats under one wind are not. */
  winds: number;
  /** Winds left out, over the launch safety limits. */
  refused: number;
  flights: number;
}

/** The whole flight in the engine under every ensemble wind. Only the wind and its turbulence vary. */
export async function flyEnsemble(
  q: {
    tree: RocketTree;
    config: FlightConfig;
    launch: CompleteLaunch;
    prefs: SimPrefs;
    aeroTables?: AeroTables;
    /** What only astra flies (`astraFlightOf`). */
    astra?: AstraFlight;
    powerClass: PowerClass;
    ensemble: EnsembleWinds;
    /** Flights in all (`landingFlights`), shared out over the winds flown and rounded up; each has its own turbulence. */
    flights: number;
    onProgress?: (done: number, total: number) => void;
  },
  signal: AbortSignal,
): Promise<EnsembleFlights> {
  const launches = q.ensemble.members
    .map((windLevels): CompleteLaunch => {
      const pad = windLevels[0]!;
      return {
        ...q.launch,
        windLevels,
        windAltitudeReference: 'msl',
        windAverage: pad.speed,
        windStdDev: pad.stddev,
        windDirectionDeg: pad.directionDeg,
      };
    })
    .filter((launch) => !launchLimitViolations(launch, q.powerClass).length);
  const seed = q.prefs.randomSeed ?? freshSeed();
  const repeats = flightsEach(q.flights, launches.length);
  const jobs = launches.flatMap((launch) =>
    Array.from({ length: repeats }, (_, repeat) => ({ launch, randomSeed: (seed + repeat) | 0 })),
  );
  const failed = new AbortController();
  const stop = AbortSignal.any([signal, failed.signal]);
  let done = 0;
  q.onProgress?.(0, jobs.length);
  const flown = await Promise.all(
    jobs.map(async ({ launch, randomSeed }) => {
      try {
        const result = await simulateInWorker(
          {
            tree: q.tree,
            config: q.config,
            options: {
              ...simConditions(launch, { ...q.prefs, randomSeed }, q.aeroTables, q.astra),
              series: 'summary',
              railExitMinSpeed: undefined,
            },
            lengthUnit: q.prefs.lengthUnit,
          },
          { signal: stop },
        );
        q.onProgress?.(++done, jobs.length);
        return flightBranches(result).map((b) => landedPoint(b));
      } catch (e) {
        failed.abort();
        throw e;
      }
    }),
  );
  const landings: GroundPoint[][] = [];
  for (const branches of flown) {
    branches.forEach((p, i) => {
      const at = (landings[i] ??= []);
      if (p) at.push(p);
    });
  }
  return {
    landings,
    winds: launches.length,
    refused: q.ensemble.members.length - launches.length,
    flights: jobs.length,
  };
}
