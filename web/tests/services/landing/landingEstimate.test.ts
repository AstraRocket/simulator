import { beforeEach, describe, expect, it } from 'vitest';
import { HOUR_OFFSETS, parseForecast, resetWeatherState, ymdInZone } from '../../../src/services/weather/openMeteo';
import { estimateLanding, runLandingEstimate, windAt } from '../../../src/services/landing/landingEstimate';
import { answer } from '../../testing/openMeteoFixture';

beforeEach(() => resetWeatherState());

const start = Date.UTC(2026, 9, 5, 0) / 1000;
const variant = () => parseForecast(answer(1500, { start, hours: 24 }), [1500])[0]!;
const plan = { apogeeAglM: 600, firstRateMs: 20, main: { rateMs: 6, aglM: 150 } };
const site = { latitudeDeg: 40, longitudeDeg: -105, padElevationM: 1500, plan, flights: 124 };

describe('windAt', () => {
  it("gives the hour's profile as MSL levels blowing from their compass direction", () => {
    const w = windAt(variant(), start + 3600)!;
    expect(w[0]).toMatchObject({ altitudeM: 1510, speed: 4, fromDeg: 270 });
    expect(w.every((l, i) => i === 0 || l.altitudeM > w[i - 1]!.altitudeM)).toBe(true);
  });
  it('is null for an hour the answer does not hold', () => {
    expect(windAt(variant(), start + 99 * 3600)).toBeNull();
  });
});

describe('estimateLanding', () => {
  it('flies the chosen hour, and 135 descents for the zone', () => {
    const e = estimateLanding({ ...site, variant: variant(), validUnix: start + 6 * 3600 })!;
    expect(e.hours).toBe(HOUR_OFFSETS.length);
    expect(e.samples).toHaveLength(135);
    expect(e.nominal.landing.east).toBeGreaterThan(0);
    expect(e.ellipse!.semiMajorM).toBeGreaterThan(0);
    expect(e.samples).toContainEqual(e.nominal.landing);
    expect(e.byHour.map((h) => h.offset)).toEqual([...HOUR_OFFSETS]);
    expect(e.byHour.find((h) => h.offset === 0)!.landings).toEqual([e.nominal.landing]);
  });
  it('uses only the hours the answer holds at its edges', () => {
    const e = estimateLanding({ ...site, variant: variant(), validUnix: start })!;
    expect(e.hours).toBe(3);
    expect(e.samples).toHaveLength(81);
  });
});

describe('runLandingEstimate', () => {
  const today = ymdInZone(Date.UTC(2026, 9, 4, 18), 'America/Denver');
  const routes = (terrain: 'ok' | 'fail' | 'none') => {
    const urls: string[] = [];
    const fetchImpl = ((url: string) => {
      urls.push(url);
      const u = new URL(url);
      if (u.pathname === '/v1/elevation') {
        const n = u.searchParams.get('latitude')!.split(',').length;
        if (terrain === 'none') return Promise.resolve(new Response('{}', { status: 500 }));
        if (terrain === 'fail' && n > 1) return Promise.resolve(new Response('{}', { status: 500 }));
        // Ground rising to the east: one meter per thousandth of a degree.
        const longitudes = u.searchParams.get('longitude')!.split(',').map(Number);
        const body = { elevation: longitudes.map((lon) => 1500 + (lon + 105) * 1000) };
        return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify(answer(1500, { start, hours: 48 })), { status: 200 }));
    }) as typeof fetch;
    return { urls, fetchImpl };
  };
  const q = {
    latitudeDeg: 40,
    longitudeDeg: -105,
    padElevationM: 1500,
    date: '2026-10-05',
    hour: 6,
    today,
    plan,
    flights: 124,
  };

  it('lands on the terrain when it can be had', async () => {
    const { urls, fetchImpl } = routes('ok');
    const run = await runLandingEstimate(q, { fetchImpl, sleep: async () => {} });
    if (typeof run === 'string') throw new Error(run);
    expect(run.terrain).toBe(true);
    expect(run.estimate.nominal.groundElevationM).toBeGreaterThan(1500);
    expect(urls.some((u) => u.includes('/v1/elevation') && u.split(',').length > 50)).toBe(true);
  });

  it('falls back to flat ground, and says so, when the terrain cannot be had', async () => {
    const { fetchImpl } = routes('fail');
    const run = await runLandingEstimate(q, { fetchImpl, sleep: async () => {} });
    if (typeof run === 'string') throw new Error(run);
    expect(run.terrain).toBe(false);
    expect(run.estimate.nominal.groundElevationM).toBe(1500);
  });

  it("takes the terrain model's height for the pad when none is given", async () => {
    const { fetchImpl } = routes('ok');
    const run = await runLandingEstimate({ ...q, padElevationM: null }, { fetchImpl, sleep: async () => {} });
    if (typeof run === 'string') throw new Error(run);
    expect(run.padElevationM).toBe(1500);
  });

  it('asks for the pad height when none is given and the terrain model has none', async () => {
    const { urls, fetchImpl } = routes('none');
    const run = await runLandingEstimate({ ...q, padElevationM: null }, { fetchImpl, sleep: async () => {} });
    expect(run).toBe('noElevation');
    expect(urls.every((u) => new URL(u).pathname === '/v1/elevation')).toBe(true);
  });
});

describe('estimateLanding under an ensemble', () => {
  const wind = (speed: number) => [
    { altitudeM: 1510, speed, directionDeg: 270, stddev: 0 },
    { altitudeM: 3000, speed, directionDeg: 270, stddev: 0 },
  ];
  const ensemble = { validUnix: start, members: [wind(2), wind(4), wind(6)] };
  const at = (flights: number) =>
    estimateLanding({ ...site, flights, variant: variant(), validUnix: start, ensemble })!.samples;

  it('shares the flights out over its winds, rounding up', () => {
    expect(at(10)).toHaveLength(12);
    expect(at(15)).toHaveLength(15);
  });

  it('spreads each wind over descent rates from 10% under to 10% over, or the rate given for one', () => {
    const one = at(3).map((p) => Math.hypot(p.east, p.north));
    const many = at(30).map((p) => Math.hypot(p.east, p.north));
    // A slower descent drifts farther, so the farthest landing under a wind comes from 10% under.
    expect(Math.max(...many)).toBeGreaterThan(Math.max(...one));
    expect(Math.min(...many)).toBeLessThan(Math.min(...one));
  });
});
