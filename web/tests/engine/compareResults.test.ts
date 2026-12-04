import { describe, expect, it } from 'vitest';
import { compareResults } from '../../src/engine/compareResults';

describe('compareResults', () => {
  it('finds nothing between equal results', () => {
    expect(compareResults({ a: [1, 2, { b: 'x' }] }, { a: [1, 2, { b: 'x' }] })).toEqual([]);
  });

  it('is exact without a band, down to the last bit', () => {
    expect(compareResults({ cp: 0.1 + 0.2 }, { cp: 0.3 })).toEqual([{ path: 'cp', golden: 0.1 + 0.2, actual: 0.3 }]);
  });

  it('reads NaN, Infinity and null alike, as JSON carries them', () => {
    expect(compareResults({ a: null, b: [null] }, { a: NaN, b: [Infinity] })).toEqual([]);
  });

  it('names a missing key, a type change and a length change by path', () => {
    expect(compareResults({ s: { m: 1, n: 2 }, t: [1, 2] }, { s: { m: '1' }, t: [1] })).toEqual([
      { path: 's.m', golden: 1, actual: '1' },
      { path: 's.n', golden: 2, actual: undefined },
      { path: 't.length', golden: 2, actual: 1 },
    ]);
  });

  it('loosens only the paths a band names, first match winning', () => {
    const golden = { flight: { summary: { maxAltitude: 100 }, samples: { altitude: [10, 20] } } };
    const actual = { flight: { summary: { maxAltitude: 100.4 }, samples: { altitude: [10.05, 20.5] } } };
    expect(
      compareResults(golden, actual, [
        ['flight.samples.*', { abs: 0.1 }],
        ['flight.summary', { rel: 0.005 }],
      ]),
    ).toEqual([{ path: 'flight.samples.altitude.1', golden: 20, actual: 20.5 }]);
  });
});
