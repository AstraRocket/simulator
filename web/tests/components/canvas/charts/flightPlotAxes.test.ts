import { describe, expect, it } from 'vitest';
import {
  assignSides,
  axisTicks,
  fitAxes,
  type Extent,
  type Side,
} from '../../../../src/components/canvas/charts/flightPlotAxes';

const ext = (pairs: [number, number][]): Extent[] => pairs.map(([min, max]) => ({ min, max }));

// Answers from desktop OpenRocket's own `PlotConfiguration.fillAutoAxes`, run on a branch with these extents.
const DESKTOP: [string, (Side | null)[], [number, number][], string, [number, number], [number, number]][] = [
  [
    'vertical motion',
    [0, null, null],
    [
      [0, 300],
      [-12, 110],
      [-25, 160],
    ],
    '010',
    [-34.75, 309.75],
    [-15.66, 139.58805755395682],
  ],
  [
    'a high flight',
    [0, null, null],
    [
      [0, 9000],
      [-90, 620],
      [-60, 190],
    ],
    '011',
    [-270, 9270],
    [-111.3, 3821.3],
  ],
  [
    'all automatic',
    [null, null, null, null],
    [
      [0, 300],
      [-12, 110],
      [-25, 160],
      [0.3, 0.4],
    ],
    '0001',
    [-34.75, 309.75],
    [0.297, 0.403],
  ],
  [
    'two alike',
    [null, null],
    [
      [0, 100],
      [0, 95],
    ],
    '00',
    [-3, 103],
    [NaN, NaN],
  ],
  [
    'far from zero',
    [null, null, null],
    [
      [5, 6],
      [100, 101],
      [-3, 2],
    ],
    '010',
    [-3.27, 6.27],
    [99.97, 101.03],
  ],
  [
    'some chosen',
    [1, null, 0],
    [
      [-10, 50],
      [-200, 30],
      [0, 7],
    ],
    '100',
    [-206.9, 36.9],
    [-290.44498644986453, 51.8],
  ],
  [
    'a flat line',
    [null, null],
    [
      [4, 4],
      [0, 80],
    ],
    '00',
    [-2.4, 82.4],
    [NaN, NaN],
  ],
  [
    'six',
    [null, null, null, null, null, null],
    [
      [0, 2500],
      [-30, 280],
      [-40, 150],
      [1.2, 1.9],
      [-1, 3],
      [0.7, 0.9],
    ],
    '111000',
    [-1.12, 3.12],
    [-924.7897435897434, 2576.2],
  ],
  [
    'zeros that cannot be leveled',
    [0, null],
    [
      [5, 100],
      [-10, 10],
    ],
    '00',
    [-13.3, 103.3],
    [NaN, NaN],
  ],
];

describe('automatic axes', () => {
  it.each(DESKTOP)('land where desktop puts them: %s', (_name, wanted, pairs, sides, left, right) => {
    const extents = ext(pairs);
    const got = assignSides(extents, wanted);
    expect(got.join('')).toBe(sides);
    const [l, r] = fitAxes(extents, got);
    [l.min, l.max, r.min, r.max].forEach((v, i) => {
      const want = [...left, ...right][i]!;
      if (Number.isNaN(want)) expect(v).toBeNaN();
      else expect(v).toBeCloseTo(want, 9);
    });
  });

  it('ignores a variable with no values', () => {
    expect(
      assignSides(
        ext([
          [NaN, NaN],
          [0, 5],
        ]),
        [null, null],
      ),
    ).toHaveLength(2);
  });

  it('never makes an endless axis', () => {
    const [, right] = fitAxes(
      ext([
        [10, 100],
        [-10, 10],
      ]),
      [0, 1],
    );
    expect(Number.isFinite(right.max - right.min)).toBe(true);
  });
});

describe('axisTicks', () => {
  it('gives round values inside the range, with the decimals they need', () => {
    expect(axisTicks(-34.75, 309.75, 7)).toEqual({ values: [0, 50, 100, 150, 200, 250, 300], digits: 0 });
    const fine = axisTicks(0.297, 0.403, 5);
    expect(fine.digits).toBe(2);
    expect(fine.values[0]).toBeCloseTo(0.3);
  });

  it('gives none for an empty axis', () => {
    expect(axisTicks(NaN, NaN, 5).values).toEqual([]);
  });
});
