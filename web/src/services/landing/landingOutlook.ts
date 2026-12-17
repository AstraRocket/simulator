import {
  fetchHazards,
  hazardShares,
  radiusHolding,
  type HazardMap,
  type HazardShares,
} from '../altimeterCloud/landingHazards';
import { centroid } from '../flight/driftEllipse';
import type { GroundPoint } from '../flight/groundTrack';
import { must } from '../app/must';
import { landingSpread, type LandingZone } from './landingZones';

/** One falling body's landings: how they spread and what is under them. */
export interface LandingOutlook {
  zones: LandingZone[];
  /** Meters from the middle of the landings. */
  radius90M: number;
  hazards: HazardShares | null;
}

export interface LandingOutlooks {
  /** In the order the landings were given; null for a body with too few to judge. */
  bodies: (LandingOutlook | null)[];
  hazardMap: HazardMap | null;
}

export async function landingOutlooks(
  site: { latitudeDeg: number; longitudeDeg: number },
  bodies: readonly (readonly GroundPoint[])[],
  independent: number | undefined,
  signal?: AbortSignal,
): Promise<LandingOutlooks> {
  const spreads = bodies.map((points) => landingSpread(points, independent));
  const hazardMap = await fetchHazards(
    site,
    spreads.flatMap((s) => s?.draws ?? []),
    signal,
  );
  return {
    hazardMap,
    bodies: spreads.map(
      (s) =>
        s && {
          zones: s.zones,
          radius90M: radiusHolding(s.draws, must(centroid(s.draws), 'middle of the landings'), 0.9),
          hazards: hazardMap && hazardShares(hazardMap, s.draws),
        },
    ),
  };
}
