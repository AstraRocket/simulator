import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ensembleAnswer } from '../../testing/altimeterCloudFixture';

let url = '';
let body: unknown;
vi.mock('../../../src/services/weather/anonymousFetch', () => ({
  anonymousGet: vi.fn(async (asked: string) => {
    url = asked;
    return { status: 200, text: JSON.stringify(body) };
  }),
}));

const { fetchEnsembleWinds, parseEnsemble } = await import('../../../src/services/altimeterCloud/ensembleWinds');
const { resetAltimeterCloud } = await import('../../../src/services/altimeterCloud/altimeterCloud');

const T = 1_797_600_000;
const H = 3600;

beforeEach(() => resetAltimeterCloud());

describe('parseEnsemble', () => {
  it('takes the time nearest the hour asked for, with one wind per member in height order', () => {
    const e = parseEnsemble(ensembleAnswer([T, T + 3 * H], [2, 4, 6]), T + 2 * H, 1500)!;
    expect(e.validUnix).toBe(T + 3 * H);
    expect(e.members.map((m) => m[0]!.speed)).toEqual([2, 4, 6]);
    expect(e.members[0]!.map((l) => l.altitudeM)).toEqual([1510, 1580, 1600, 3000, 5500]);
    expect(e.members[0]!.every((l) => l.directionDeg === 270)).toBe(true);
  });

  it('is null where no ensemble is held', () => {
    expect(parseEnsemble({ success: true, gefs: { available: false, reason: 'x' } }, T, 0)).toBeNull();
    expect(parseEnsemble(null, T, 0)).toBeNull();
  });
});

describe('fetchEnsembleWinds', () => {
  const q = { latitudeDeg: 40, longitudeDeg: -105, padElevationM: 0, date: '2026-12-18', unix: T };
  it.each([
    [0, '0-2'],
    [12, '10-14'],
    [23, '21-23'],
  ])('asks for hour %i as %s, inside the day', async (hour, hours) => {
    body = ensembleAnswer([T], [1, 2, 3]);
    await fetchEnsembleWinds({ ...q, hour });
    expect(new URL(url).searchParams.get('hours')).toBe(hours);
    expect(new URL(url).searchParams.get('date')).toBe('2026-12-18');
  });

  it('is null when the date is refused, which the service sends with status 200', async () => {
    body = { success: false, error: { code: '416' } };
    expect(await fetchEnsembleWinds({ ...q, hour: 12 })).toBeNull();
  });
});
