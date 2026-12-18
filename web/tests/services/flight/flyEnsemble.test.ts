import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SimPayload } from '../../../src/engine/simProtocol';
import { MAX_WIND_SPEED_MS } from '../../../src/services/flight/safetyLimits';

const flown: SimPayload[] = [];
vi.mock('../../../src/engine/simClient', () => ({
  simulateInWorker: vi.fn(async (payload: SimPayload) => {
    flown.push(payload);
    const speed = payload.options.windLevels?.[0]?.speed ?? 0;
    const body = (east: number) => ({
      events: [{ type: 'GROUND_HIT', time: 1 }],
      series: { Px: [0, east], Py: [0, 0] },
    });
    return { ...body(speed * 10), branches: [body(speed * 10), body(speed * 5)] };
  }),
}));

const { flyEnsemble } = await import('../../../src/services/flight/flyEnsemble');

const wind = (speed: number) => [
  { altitudeM: 10, speed, directionDeg: 270, stddev: 0 },
  { altitudeM: 1000, speed, directionDeg: 270, stddev: 0 },
];
const launch = {
  launchRodLengthM: 1,
  launchRodAngleDeg: 0,
  windAverage: 1,
  windStdDev: 0,
  launchAltitudeM: 0,
  latitudeDeg: 40,
  longitudeDeg: -105,
  temperatureC: 20,
  pressureHPa: 1000,
};
const fly = (speeds: number[], onProgress?: (done: number, total: number) => void, flights = 12) =>
  flyEnsemble(
    {
      tree: { components: [] } as never,
      config: { id: 'c', name: null, motors: {} } as never,
      launch: launch as never,
      prefs: { randomSeed: 42 } as never,
      powerClass: 'model',
      ensemble: { validUnix: 0, members: speeds.map(wind) },
      flights,
      onProgress,
    },
    new AbortController().signal,
  );

beforeEach(() => {
  flown.length = 0;
});

describe('flyEnsemble', () => {
  it('shares the flights out over the winds, with the same turbulence seeds under each', async () => {
    const seen: number[] = [];
    const r = await fly([1, 2, 3], (done) => seen.push(done));
    expect(r).toMatchObject({ winds: 3, refused: 0, flights: 12 });
    expect(new Set(flown.map((p) => p.options.randomSeed))).toEqual(new Set([42, 43, 44, 45]));
    expect(new Set(flown.map((p) => p.options.windLevels?.[0]?.speed))).toEqual(new Set([1, 2, 3]));
    expect(seen.at(-1)).toBe(12);
  });

  it('keeps each falling body its own landings', async () => {
    const r = await fly([1, 2, 3]);
    expect(r.landings.map((l) => Math.max(...l.map((p) => p.east)))).toEqual([30, 15]);
  });

  it('does not fly a wind over the safety limit, and counts it', async () => {
    const r = await fly([1, MAX_WIND_SPEED_MS + 5]);
    expect(r).toMatchObject({ winds: 1, refused: 1, flights: 12 });
  });

  it('rounds up where the flights do not share out evenly', async () => {
    const r = await fly([1, 2, 3], undefined, 10);
    expect(r).toMatchObject({ winds: 3, flights: 12 });
  });
});
