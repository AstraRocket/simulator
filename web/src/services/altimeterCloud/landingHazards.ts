import { degToRad, radToDeg } from '../../prefs/units';
import { finiteOr, isRecord } from '../app/numbers';
import { distanceFromPad, type GroundPoint } from '../flight/groundTrack';
import { offsetToLatLon, reduceLonDeg } from '../map/geodesy';
import { altimeterCloudGet } from './altimeterCloud';

export const HAZARD_KINDS = ['water', 'roads', 'railways', 'power', 'trees', 'turbines', 'steep'] as const;
export type HazardKind = (typeof HAZARD_KINDS)[number];

/** Degrees. */
const STEEP_SLOPE_DEG = 20;

type Hit = (latDeg: number, lonDeg: number) => boolean;

/** What the service knows of the ground around a landing zone. A kind it could not answer for is missing. */
export interface HazardMap {
  /** Null outside the square the grids cover. */
  at: (p: GroundPoint) => HazardKind[] | null;
  kinds: HazardKind[];
  /** The square it covers: its middle, from the pad, and half its side. */
  center: GroundPoint;
  halfM: number;
}

export interface HazardShares {
  /** Fractions, 0..1, of the landings inside the square the grids cover. */
  any: number;
  byKind: Partial<Record<HazardKind, number>>;
  /** The fraction of the landings inside that square. */
  covered: number;
}

/** The service's largest square in a text answer, which is all the anonymous frame carries. */
const MAX_SIZE_KM = 10;
const MARGIN_KM = 0.5;

const FULL_COVERAGE_PCT = 99;

function bytesOf(b64: unknown): Uint8Array | null {
  if (typeof b64 !== 'string') return null;
  try {
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/** The class at a place, 0 for none or past the grid's edge. */
export function classGrid(body: unknown): ((latDeg: number, lonDeg: number) => number) | null {
  if (!isRecord(body)) return null;
  const field = (k: string) => finiteOr(body[k], NaN);
  const bits = field('bits');
  const perDeg = field('cells_per_degree');
  const north = field('north_edge_cell');
  const west = field('west_edge_cell');
  const rows = field('rows');
  const cols = field('cols');
  const rowBytes = field('row_bytes');
  const data = bytesOf(body['data_b64']);
  if (!data || [bits, perDeg, north, west, rows, cols, rowBytes].some(Number.isNaN)) return null;
  if (data.length < rows * rowBytes) return null;
  // A gap in the data reads as "nothing here", which would understate the hazard.
  if (finiteOr(body['coverage_pct'], 0) < FULL_COVERAGE_PCT) return null;
  const turn = 360 * perDeg;
  return (lat, lon) => {
    const row = Math.floor(north - lat * perDeg);
    const col = Math.floor((((lon * perDeg - west) % turn) + turn) % turn);
    if (row < 0 || row >= rows || col >= cols) return 0;
    let value = 0;
    for (let bit = col * bits; bit < (col + 1) * bits; bit++) {
      value = (value << 1) | ((data[row * rowBytes + (bit >> 3)]! >> (7 - (bit & 7))) & 1);
    }
    return value;
  };
}

/** Meters: past Everest. The service's terrain is corrupt in places, with false peaks of tens of kilometers. */
const HIGHEST_GROUND_M = 9000;

/** Whether the ground slopes more than {@link STEEP_SLOPE_DEG}, across one grid point either side. */
export function steepGround(body: unknown): Hit | null {
  if (!isRecord(body) || !isRecord(body['pack']) || body['pack']['type'] !== 'uint16') return null;
  const field = (k: string) => finiteOr(body[k], NaN);
  // One impossible height condemns the grid: the false peaks around it can be any height.
  if (finiteOr(body['max_m'], Infinity) > HIGHEST_GROUND_M) return null;
  const scale = finiteOr(body['pack']['scale'], NaN);
  const north = field('north');
  const west = field('west');
  const latStep = field('lat_step');
  const lonStep = field('lon_step');
  const spacing = field('spacing_m');
  const rows = field('rows');
  const cols = field('cols');
  const data = bytesOf(body['heights_b64']);
  if (!data || [scale, north, west, latStep, lonStep, spacing, rows, cols].some(Number.isNaN)) return null;
  if (data.length < rows * cols * 2 || rows < 3 || cols < 3) return null;
  const view = new DataView(data.buffer);
  const height = (r: number, c: number) => view.getUint16((r * cols + c) * 2, true) * scale;
  const limit = Math.tan(degToRad(STEEP_SLOPE_DEG)) * 2 * spacing;
  return (lat, lon) => {
    const r = Math.round((north - lat) / latStep);
    const c = Math.round(reduceLonDeg(lon - west) / lonStep);
    if (r < 1 || r > rows - 2 || c < 1 || c > cols - 2) return false;
    return Math.hypot(height(r, c + 1) - height(r, c - 1), height(r + 1, c) - height(r - 1, c)) > limit;
  };
}

/** Meters; used where no source records the rotor. */
const TYPICAL_ROTOR_RADIUS_M = 50;

/** Landings within a turbine's own blade sweep. */
export function underTurbine(body: unknown): Hit | null {
  if (!isRecord(body) || body['built'] !== true || !Array.isArray(body['turbines'])) return null;
  const turbines = body['turbines'].filter(isRecord).flatMap((t) => {
    const lat = finiteOr(t['lat'], null);
    const lon = finiteOr(t['lon'], null);
    const rotor = finiteOr(t['rotor_m'], 0);
    return lat === null || lon === null ? [] : [{ lat, lon, radius: rotor > 0 ? rotor / 2 : TYPICAL_ROTOR_RADIUS_M }];
  });
  return (lat, lon) =>
    turbines.some((t) => {
      const north = (lat - t.lat) * M_PER_DEG;
      const east = reduceLonDeg(lon - t.lon) * M_PER_DEG * Math.cos(degToRad(lat));
      return Math.hypot(east, north) <= t.radius;
    });
}

const M_PER_DEG = 111_195;

/** The square to ask for: whole kilometers on a coarse grid, so a small change of wind reuses the last answer. */
export function hazardSquare(site: { latitudeDeg: number; longitudeDeg: number }, landings: readonly GroundPoint[]) {
  const sorted = (k: keyof GroundPoint) => landings.map((p) => p[k]).sort((a, b) => a - b);
  // The outer hundredth each side is left out, so one stray landing does not move the square.
  const span = (v: number[]) => [v[Math.floor(v.length * 0.01)]!, v[Math.ceil(v.length * 0.99) - 1]!] as const;
  const [e0, e1] = span(sorted('east'));
  const [n0, n1] = span(sorted('north'));
  const middle = offsetToLatLon(site.latitudeDeg, site.longitudeDeg, { east: (e0 + e1) / 2, north: (n0 + n1) / 2 });
  return {
    lat: Number(middle.lat.toFixed(2)),
    lon: Number(middle.lon.toFixed(2)),
    // The rounding above moves the middle by up to 0.56 km.
    sizeKm: Math.min(MAX_SIZE_KM, Math.ceil(Math.max(e1 - e0, n1 - n0) / 1000 + 2 * (MARGIN_KM + 0.56))),
  };
}

/** Null when the service answered for nothing. */
export async function fetchHazards(
  site: { latitudeDeg: number; longitudeDeg: number },
  landings: readonly GroundPoint[],
  signal?: AbortSignal,
): Promise<HazardMap | null> {
  if (!landings.length) return null;
  const { lat, lon, sizeKm } = hazardSquare(site, landings);
  const square = { lat, lon, size_km: sizeKm };
  const get = (endpoint: string, extra = {}) => altimeterCloudGet(endpoint, { ...square, ...extra }, signal);
  const [water, roads, power, trees, turbines, terrain] = await Promise.all([
    get('water'),
    get('roads'),
    get('power'),
    get('trees', { bits: 1 }),
    get('turbines'),
    get('terrain_grid', { spacing_m: 30 }),
  ]);

  const hits = new Map<HazardKind, Hit>();
  const grid = (kind: HazardKind, body: unknown, is: (cls: number) => boolean) => {
    const cls = classGrid(body);
    if (cls) hits.set(kind, (a, b) => is(cls(a, b)));
  };
  const points = (kind: HazardKind, hit: Hit | null) => {
    if (hit) hits.set(kind, hit);
  };
  grid('water', water, (c) => c > 0);
  grid('roads', roads, (c) => c >= 1 && c <= 4);
  grid('railways', roads, (c) => c >= 5);
  grid('power', power, (c) => c === 1 || c === 2);
  grid('trees', trees, (c) => c > 0);
  points('turbines', underTurbine(turbines));
  points('steep', steepGround(terrain));
  if (!hits.size) return null;

  const halfLat = radToDeg((sizeKm * 500) / 6_371_000);
  const halfLon = halfLat / Math.cos(degToRad(lat));
  return {
    center: {
      east: reduceLonDeg(lon - site.longitudeDeg) * M_PER_DEG * Math.cos(degToRad(lat)),
      north: (lat - site.latitudeDeg) * M_PER_DEG,
    },
    halfM: sizeKm * 500,
    kinds: HAZARD_KINDS.filter((k) => hits.has(k)),
    at: (p) => {
      const at = offsetToLatLon(site.latitudeDeg, site.longitudeDeg, p);
      if (Math.abs(at.lat - lat) > halfLat || Math.abs(reduceLonDeg(at.lon - lon)) > halfLon) return null;
      return HAZARD_KINDS.filter((k) => hits.get(k)?.(at.lat, at.lon));
    },
  };
}

/** Null when no landing is inside the square. */
export function hazardShares(map: HazardMap, landings: readonly GroundPoint[]): HazardShares | null {
  const counts = new Map<HazardKind, number>(map.kinds.map((k) => [k, 0]));
  let inside = 0;
  let any = 0;
  for (const p of landings) {
    const kinds = map.at(p);
    if (!kinds) continue;
    inside++;
    if (kinds.length) any++;
    for (const k of kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  if (!inside) return null;
  return {
    any: any / inside,
    byKind: Object.fromEntries([...counts].map(([k, n]) => [k, n / inside])),
    covered: inside / landings.length,
  };
}

/** The distance from `center` that holds `share` of the landings. */
export function radiusHolding(landings: readonly GroundPoint[], center: GroundPoint, share: number): number {
  const d = landings
    .map((p) => distanceFromPad({ east: p.east - center.east, north: p.north - center.north }))
    .sort((a, b) => a - b);
  return d[Math.max(0, Math.ceil(d.length * share) - 1)] ?? 0;
}
