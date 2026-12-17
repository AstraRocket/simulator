import type { GroundPoint } from '../flight/groundTrack';
import { seededRandom } from '../app/seededRandom';
import { centroid } from '../flight/driftEllipse';

const ZONE_SHARES = [0.5, 0.7, 0.9] as const;

export interface LandingZone {
  share: number;
  /** The outline as separate lines: a zone may be in several pieces. */
  lines: [GroundPoint, GroundPoint][];
}

export interface LandingSpread {
  zones: LandingZone[];
  /** Landings drawn from the smoothed spread, for shares finer than the flights alone can give. */
  draws: GroundPoint[];
}

const DRAWS = 10_000;
const CELLS = 72;

/** Meters: the least blur, so landings on one spot still make a zone that can be drawn. */
const MIN_BLUR_M = 5;

/** The blur's Cholesky factor, [[a, 0], [b, c]] in east and north. */
interface Blur {
  a: number;
  b: number;
  c: number;
}

// Scott's rule on the landings' own covariance, so the blur follows a long thin spread instead of rounding it.
function blurOf(points: readonly GroundPoint[], center: GroundPoint, independent: number): Blur {
  let ee = 0;
  let nn = 0;
  let en = 0;
  for (const p of points) {
    const e = p.east - center.east;
    const n = p.north - center.north;
    ee += e * e;
    nn += n * n;
    en += e * n;
  }
  const k = independent ** (-1 / 3) / Math.max(1, points.length - 1);
  const a = Math.sqrt(ee * k + MIN_BLUR_M ** 2);
  const b = (en * k) / a;
  return { a, b, c: Math.sqrt(Math.max(MIN_BLUR_M ** 2, nn * k + MIN_BLUR_M ** 2 - b * b)) };
}

/**
 * A Gaussian kernel density over the landings, and the smallest areas holding each share of it.
 * `independent` is how many of them are separate draws: repeats under one wind are not.
 */
export function landingSpread(points: readonly GroundPoint[], independent = points.length): LandingSpread | null {
  const center = centroid(points);
  if (!center || points.length < 3) return null;
  const blur = blurOf(points, center, Math.max(1, independent));

  // A fixed seed: the same flights always give the same shares.
  const random = seededRandom(1);
  const draws = Array.from({ length: DRAWS }, (_, i): GroundPoint => {
    const p = points[i % points.length]!;
    const r = Math.sqrt(-2 * Math.log(1 - random()));
    const th = 2 * Math.PI * random();
    const u = r * Math.cos(th);
    return { east: p.east + blur.a * u, north: p.north + blur.b * u + blur.c * r * Math.sin(th) };
  });

  const reachE = 3.5 * blur.a;
  const reachN = 3.5 * Math.hypot(blur.b, blur.c);
  const east0 = Math.min(...points.map((p) => p.east)) - reachE;
  const north0 = Math.min(...points.map((p) => p.north)) - reachN;
  const stepE = (Math.max(...points.map((p) => p.east)) + reachE - east0) / (CELLS - 1);
  const stepN = (Math.max(...points.map((p) => p.north)) + reachN - north0) / (CELLS - 1);
  const density = new Float64Array(CELLS * CELLS);
  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) {
      let sum = 0;
      for (const p of points) {
        const u = (east0 + i * stepE - p.east) / blur.a;
        const v = (north0 + j * stepN - p.north - blur.b * u) / blur.c;
        sum += Math.exp(-(u * u + v * v) / 2);
      }
      density[j * CELLS + i] = sum;
    }
  }

  const ranked = [...density].sort((x, y) => y - x);
  const total = ranked.reduce((s, d) => s + d, 0);
  const at = (i: number, j: number): GroundPoint => ({ east: east0 + i * stepE, north: north0 + j * stepN });
  const zones = ZONE_SHARES.map((share): LandingZone => {
    let held = 0;
    const level = ranked.find((d) => (held += d) >= share * total) ?? 0;
    return { share, lines: outline(density, level, at) };
  });
  return { zones, draws };
}

/** Whether `p` is inside the widest zone: a ray east from it crosses the outline an odd number of times. */
export function insideZones(p: GroundPoint, zones: readonly LandingZone[]): boolean {
  const crossings = (zones.at(-1)?.lines ?? []).filter(
    ([a, b]) =>
      a.north > p.north !== b.north > p.north &&
      p.east < a.east + ((p.north - a.north) / (b.north - a.north)) * (b.east - a.east),
  );
  return crossings.length % 2 === 1;
}

/** Marching squares, each cell split into two triangles so no cell is ambiguous. */
function outline(
  density: Float64Array,
  level: number,
  at: (i: number, j: number) => GroundPoint,
): [GroundPoint, GroundPoint][] {
  const lines: [GroundPoint, GroundPoint][] = [];
  type Corner = readonly [i: number, j: number];
  const value = ([i, j]: Corner) => density[j * CELLS + i]! - level;
  const crossing = (p: Corner, q: Corner): GroundPoint => {
    const t = value(p) / (value(p) - value(q));
    return at(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t);
  };
  const triangle = (corners: readonly [Corner, Corner, Corner]) => {
    const cut = ([0, 1, 2] as const).flatMap((k) => {
      const p = corners[k];
      const q = corners[((k + 1) % 3) as 0 | 1 | 2];
      return value(p) >= 0 !== value(q) >= 0 ? [crossing(p, q)] : [];
    });
    if (cut.length === 2) lines.push([cut[0]!, cut[1]!]);
  };
  for (let j = 0; j < CELLS - 1; j++) {
    for (let i = 0; i < CELLS - 1; i++) {
      triangle([
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
      ]);
      triangle([
        [i, j],
        [i + 1, j + 1],
        [i, j + 1],
      ]);
    }
  }
  return lines;
}
