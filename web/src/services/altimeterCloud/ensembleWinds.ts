import type { WindLevel } from '../design/orkTree';
import { finiteOr, isRecord } from '../app/numbers';
import type { HourSample } from '../weather/openMeteo';
import { proposalFor } from '../weather/weatherProposal';
import { altimeterCloudGet } from './altimeterCloud';

/** NOAA's GEFS ensemble: one wind profile per model run, each an equally likely version of the day. */
export interface EnsembleWinds {
  /** Seconds; the ensemble has a time every 3 hours, so this is the nearest to the hour asked for. */
  validUnix: number;
  /** One multi-level wind per member, in meters above sea level. */
  members: WindLevel[][];
}

/** Meters above ground. */
const HEIGHTS = [80, 100] as const;

const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter(isRecord) : []);
const num = (x: unknown) => finiteOr(x, null);

function windOf(x: unknown) {
  const w = isRecord(x) ? x : {};
  return { speed: num(w['speed_ms']), fromDeg: num(w['direction_deg']), gust: num(w['gust_ms']) };
}

// As an Open-Meteo hour, so an ensemble wind becomes levels and turbulence by the same rules as the forecast's.
function memberWind(m: Record<string, unknown>, unix: number, padElevationM: number): WindLevel[] | null {
  const surface = windOf(m['wind_10m']);
  const sample: HourSample = {
    unix,
    temperatureC: null,
    humidityPct: null,
    pressureHPa: null,
    windSpeed: surface.speed,
    windGust: surface.gust,
    windFromDeg: surface.fromDeg,
    heightWinds: HEIGHTS.map((heightM) => {
      const { speed, fromDeg } = windOf(m[`wind_${heightM}m`]);
      return { heightM, speed, fromDeg };
    }),
    levels: list(m['levels']).map((l) => ({
      pressureHPa: num(l['pressure_hpa']) ?? 0,
      altitudeM: num(l['height_msl_m']),
      temperatureC: null,
      humidityPct: null,
      windSpeed: num(l['wind_speed_ms']),
      windFromDeg: num(l['wind_direction_deg']),
    })),
    cloudCoverPct: null,
    cloudCoverLowPct: null,
    visibilityM: null,
  };
  const levels = proposalFor(sample, padElevationM).wind?.levels;
  return levels?.length ? levels : null;
}

export function parseEnsemble(body: unknown, unix: number, padElevationM: number): EnsembleWinds | null {
  const gefs = isRecord(body) ? body['gefs'] : null;
  if (!isRecord(gefs) || gefs['available'] !== true) return null;
  let best: EnsembleWinds | null = null;
  for (const t of list(gefs['times'])) {
    const validUnix = num(t['unixtime']);
    if (validUnix === null || t['available'] !== true) continue;
    if (best && Math.abs(validUnix - unix) >= Math.abs(best.validUnix - unix)) continue;
    const members = list(t['members']).flatMap((m) => {
      const wind = memberWind(m, validUnix, padElevationM);
      return wind ? [wind] : [];
    });
    if (members.length >= 3) best = { validUnix, members };
  }
  return best;
}

/** Null where no ensemble is held: outside Europe, North America, Australia and New Zealand, or past its dates. */
export async function fetchEnsembleWinds(
  q: {
    latitudeDeg: number;
    longitudeDeg: number;
    padElevationM: number;
    /** The site's own day and hour, with the same instant in seconds. */
    date: string;
    hour: number;
    unix: number;
  },
  signal?: AbortSignal,
): Promise<EnsembleWinds | null> {
  // Two hours either side always holds at least one of the ensemble's 3-hour times, at the day's ends too.
  const body = await altimeterCloudGet(
    'weather',
    {
      lat: q.latitudeDeg.toFixed(3),
      lon: q.longitudeDeg.toFixed(3),
      date: q.date,
      ensemble: 'members',
      hours: `${Math.max(0, q.hour - 2)}-${Math.min(23, q.hour + 2)}`,
    },
    signal,
  );
  return parseEnsemble(body, q.unix, q.padElevationM);
}
