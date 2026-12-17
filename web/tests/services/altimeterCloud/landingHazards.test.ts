import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gridAnswer, terrainAnswer } from '../../testing/altimeterCloudFixture';

const asked: string[] = [];
let reply: (endpoint: string) => unknown;
vi.mock('../../../src/services/weather/anonymousFetch', () => ({
  anonymousGet: vi.fn(async (url: string) => {
    asked.push(url);
    return { status: 200, text: JSON.stringify(reply(new URL(url).pathname.split('/')[2]!)) };
  }),
}));

const { classGrid, fetchHazards, hazardShares, hazardSquare, steepGround, underTurbine } =
  await import('../../../src/services/altimeterCloud/landingHazards');
const { resetAltimeterCloud } = await import('../../../src/services/altimeterCloud/altimeterCloud');

const site = { latitudeDeg: 40, longitudeDeg: -105 };
const refusal = { success: false, error: { code: '429' } };
// The east half of the square holds class 1, the west half nothing.
const eastHalf = (bits: number, perDeg: number, cells: number) =>
  gridAnswer({ lat: 40, lon: -105, bits, perDeg, cells }, (_, c) => (c >= cells / 2 ? 1 : 0));

beforeEach(() => {
  asked.length = 0;
  resetAltimeterCloud();
});

describe('classGrid', () => {
  it.each([1, 2, 3])('reads %i-bit cells, the first in the highest bits, rows from the north', (bits) => {
    const top = 2 ** bits - 1;
    const at = classGrid(
      gridAnswer({ lat: 40, lon: -105, bits, perDeg: 12000, cells: 20 }, (r, c) => (r === 0 && c === 5 ? top : 0)),
    )!;
    const lat = (row: number) => 40 + (10 - row - 0.5) / 12000;
    const lon = (col: number) => -105 + (col - 10 + 0.5) / 12000;
    expect(at(lat(0), lon(5))).toBe(top);
    expect(at(lat(0), lon(4))).toBe(0);
    expect(at(lat(0), lon(6))).toBe(0);
    expect(at(lat(1), lon(5))).toBe(0);
    expect(at(lat(-1), lon(5))).toBe(0);
  });

  it('reads across the date line', () => {
    const at = classGrid(gridAnswer({ lat: 0, lon: 180, bits: 2, perDeg: 12000, cells: 20 }, () => 1))!;
    expect(at(0.0001, 179.9999)).toBe(1);
    expect(at(0.0001, -179.9999)).toBe(1);
  });

  it('refuses a grid with gaps in its data, which would read as no hazard', () => {
    expect(
      classGrid(gridAnswer({ lat: 0, lon: 0, bits: 2, perDeg: 12000, cells: 8, coverage: 80 }, () => 0)),
    ).toBeNull();
  });
});

describe('steepGround', () => {
  // Rising east: 30 m points 15 m apart in height is 26.6 degrees, 9 m is 16.7.
  it.each([
    [15, true],
    [9, false],
  ])('a rise of %i m every 30 m', (rise, steep) => {
    expect(steepGround(terrainAnswer(0, 0, (_, c) => c * rise))!(0, 0)).toBe(steep);
  });
});

it('has no answer from terrain with impossible heights', () => {
  expect(steepGround({ ...terrainAnswer(0, 0, () => 2), max_m: 29_673.8 })).toBeNull();
});

describe('underTurbine', () => {
  it('counts landings inside the rotor', () => {
    const hit = underTurbine({ built: true, turbines: [{ lat: 40, lon: -105, rotor_m: 100 }] })!;
    expect(hit(40 + 45 / 111_195, -105)).toBe(true);
    expect(hit(40 + 55 / 111_195, -105)).toBe(false);
  });

  it('has no answer while the service has no turbine database', () => {
    expect(underTurbine({ built: false, turbines: [] })).toBeNull();
  });
});

describe('hazardSquare', () => {
  it('holds the landings and stays within the largest the service gives as text', () => {
    const near = hazardSquare(site, [
      { east: 0, north: 0 },
      { east: 900, north: 0 },
    ]);
    expect(near.sizeKm).toBe(4);
    expect(
      hazardSquare(site, [
        { east: 0, north: 0 },
        { east: 50_000, north: 0 },
      ]).sizeKm,
    ).toBe(10);
  });
});

describe('fetchHazards', () => {
  const landings = [-300, -100, 100, 300].map((east) => ({ east, north: 0 }));

  it('gives the share of landings on each hazard, and on any', async () => {
    reply = (endpoint) =>
      ({
        water: eastHalf(2, 12000, 200),
        roads: gridAnswer({ lat: 40, lon: -105, bits: 3, perDeg: 12000, cells: 200 }, () => 5),
        trees: eastHalf(1, 24000, 400),
        power: refusal,
        turbines: { success: true, built: true, turbines: [] },
        terrain_grid: terrainAnswer(40, -105, () => 0),
      })[endpoint];
    const map = (await fetchHazards(site, landings))!;
    const shares = hazardShares(map, landings)!;
    expect(shares).toEqual({
      any: 1,
      byKind: { water: 0.5, roads: 0, railways: 1, trees: 0.5, turbines: 0, steep: 0 },
      covered: 1,
    });
    expect(map.kinds).not.toContain('power');
    expect(map.halfM).toBeGreaterThan(300);
    const inside = (east: number) => map.at({ east: map.center.east + east, north: map.center.north });
    expect(inside(map.halfM * 0.99)).not.toBeNull();
    expect(inside(map.halfM * 1.01)).toBeNull();
    expect(asked).toHaveLength(6);
  });

  it('reuses the last answers for the same ground', async () => {
    reply = () => eastHalf(2, 12000, 200);
    await fetchHazards(site, landings);
    const first = asked.length;
    await fetchHazards(site, landings);
    expect(asked).toHaveLength(first);
  });

  it('leaves landings past the square out of the shares, and says how many', async () => {
    reply = (endpoint) => (endpoint === 'water' ? eastHalf(2, 12000, 200) : refusal);
    const map = (await fetchHazards(site, landings))!;
    const shares = hazardShares(map, [...landings, { east: 60_000, north: 0 }])!;
    expect(shares.covered).toBe(0.8);
    expect(shares.any).toBe(0.5);
  });

  it('is null when the service answers for nothing', async () => {
    reply = () => refusal;
    expect(await fetchHazards(site, landings)).toBeNull();
  });

  it('throws when canceled', async () => {
    reply = () => refusal;
    const ctl = new AbortController();
    ctl.abort();
    await expect(fetchHazards(site, landings, ctl.signal)).rejects.toThrow();
  });
});
