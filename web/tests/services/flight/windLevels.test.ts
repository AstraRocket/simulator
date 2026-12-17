import { describe, it, expect } from 'vitest';
import {
  airVelocityAt,
  duplicateAltitudeRows,
  isUsableLevel,
  padLevelWind,
  rodHeadingDeg,
  usableWindLevels,
  windFrom,
} from '../../../src/services/flight/windLevels';
import type { LaunchConditions, WindLevel } from '../../../src/services/design/orkTree';

const lvl = (altitudeM: number, speed = 4): WindLevel => ({ altitudeM, speed, directionDeg: 90, stddev: 0 });

describe('airVelocityAt', () => {
  const launch = (over: object) => over as LaunchConditions;

  it('blows away from where the wind comes from, by height above the pad', () => {
    const at = airVelocityAt(launch({ windLevels: [lvl(1200, 8), lvl(200, 4)], launchAltitudeM: 200 }));
    expect(at(0).east).toBeCloseTo(-4);
    expect(at(500).east).toBeCloseTo(-6);
    expect(at(9000).east).toBeCloseTo(-8);
    expect(at(0).north).toBeCloseTo(0);
  });

  it('reads a profile given above the ground from the pad, wherever the pad is', () => {
    const levels = { windLevels: [lvl(0, 4), lvl(1000, 8)], windAltitudeReference: 'agl', launchAltitudeM: 1000 };
    expect(airVelocityAt(launch(levels))(0).east).toBeCloseTo(-4);
  });

  it('is the one wind at every height without a profile', () => {
    const at = airVelocityAt(launch({ windAverage: 3, windDirectionDeg: 0 }));
    expect(at(0).north).toBeCloseTo(-3);
    expect(at(5000)).toEqual(at(0));
  });
});

describe('duplicateAltitudeRows', () => {
  it('finds nothing in a profile with one level per altitude', () => {
    expect(duplicateAltitudeRows([lvl(0), lvl(300), lvl(600)])).toEqual([]);
  });

  it('reports the LATER row of a collision, which is the one to flag or drop', () => {
    expect(duplicateAltitudeRows([lvl(0), lvl(300), lvl(0)])).toEqual([2]);
  });

  it('does not need the profile sorted: it reads the rows in the order they are typed', () => {
    expect(duplicateAltitudeRows([lvl(600), lvl(0), lvl(600), lvl(600)])).toEqual([2, 3]);
  });

  // Exact equality, as MultiLevelPinkNoiseWindModel's binary search compares.
  it('treats altitudes a hair apart as two levels', () => {
    expect(duplicateAltitudeRows([lvl(0), lvl(1e-9)])).toEqual([]);
  });
});

describe('isUsableLevel', () => {
  it('needs all four numbers to be real', () => {
    expect(isUsableLevel(lvl(0))).toBe(true);
    expect(isUsableLevel({ ...lvl(0), altitudeM: Infinity })).toBe(false);
    expect(isUsableLevel({ ...lvl(0), stddev: NaN })).toBe(false);
    expect(isUsableLevel({ altitudeM: '300', speed: 4, directionDeg: 90, stddev: 0 })).toBe(false);
    expect(isUsableLevel({ speed: 4, directionDeg: 90, stddev: 0 })).toBe(false);
    expect(isUsableLevel(null)).toBe(false);
  });
});

describe('usableWindLevels', () => {
  it('drops the unusable and the repeated, keeping the first row at each altitude', () => {
    const kept = usableWindLevels([
      lvl(0, 4),
      { altitudeM: NaN, speed: 9, directionDeg: 90, stddev: 0 },
      lvl(0, 9),
      lvl(600, 9),
    ]);
    expect(kept).toEqual([lvl(0, 4), lvl(600, 9)]);
  });

  it('leaves a clean profile exactly as it was, order included', () => {
    const profile = [lvl(600), lvl(0), lvl(300)];
    expect(usableWindLevels(profile)).toEqual(profile);
  });
});

describe('padLevelWind', () => {
  const at = (altitudeM: number, speed: number, directionDeg: number): WindLevel => ({
    altitudeM,
    speed,
    directionDeg,
    stddev: 0,
  });

  it('is undefined without a profile', () => {
    expect(padLevelWind({ launchAltitudeM: 0 })).toBeUndefined();
    expect(padLevelWind({ launchAltitudeM: 0, windLevels: [] })).toBeUndefined();
  });

  it('blends two levels as vectors at the pad altitude', () => {
    const w = padLevelWind({ launchAltitudeM: 500, windLevels: [at(1000, 10, 90), at(0, 10, 0)] })!;
    expect(w.speedMs).toBeCloseTo(Math.SQRT2 * 5, 10);
    expect(w.headingDeg).toBeCloseTo(45, 10);
  });

  it('reads an MSL profile at the launch altitude and an AGL one at the ground', () => {
    const levels = [at(0, 2, 90), at(3000, 10, 270)];
    // (2, 0) and (-10, 0) halfway: (-4, 0), so 4 m/s from 270.
    const msl = padLevelWind({ launchAltitudeM: 1500, windLevels: levels })!;
    expect(msl.speedMs).toBeCloseTo(4, 10);
    expect(msl.headingDeg).toBeCloseTo(270, 10);
    expect(padLevelWind({ launchAltitudeM: 1500, windLevels: levels, windAltitudeReference: 'agl' })).toEqual({
      speedMs: 2,
      headingDeg: 90,
    });
  });

  it('holds the nearest level outside the profile', () => {
    expect(padLevelWind({ launchAltitudeM: 5000, windLevels: [at(0, 2, 90), at(3000, 10, 270)] })).toEqual({
      speedMs: 10,
      headingDeg: 270,
    });
    expect(padLevelWind({ launchAltitudeM: 100, windLevels: [at(500, 3, 45), at(900, 9, 60)] })).toEqual({
      speedMs: 3,
      headingDeg: 45,
    });
  });

  it('flies a negative speed as its magnitude from the opposite heading', () => {
    expect(padLevelWind({ launchAltitudeM: 0, windLevels: [at(0, -6, 90)] })).toEqual({ speedMs: 6, headingDeg: 270 });
  });
});

describe('windFrom', () => {
  it('turns a negative speed into wind from the opposite heading', () => {
    expect(windFrom(-3, 10)).toEqual({ speed: 3, directionDeg: 190 });
  });

  it('reduces any heading to [0, 360), as PinkNoiseWindModel.setDirection does', () => {
    expect(windFrom(3, 401)).toEqual({ speed: 3, directionDeg: 41 });
    expect(windFrom(3, -90)).toEqual({ speed: 3, directionDeg: 270 });
  });
});

// Differs from desktop on purpose (docs/CODE_QUALITY.md): desktop reads an AGL profile at the site elevation.
describe('launching into the wind with a profile above ground', () => {
  const launch = (windAltitudeReference: 'agl' | 'msl') =>
    ({
      launchIntoWind: true,
      launchAltitudeM: 1400,
      windAltitudeReference,
      windLevels: [
        { altitudeM: 0, speed: 5, directionDeg: 0, stddev: 0 },
        { altitudeM: 1400, speed: 5, directionDeg: 90, stddev: 0 },
      ],
    }) as unknown as LaunchConditions;

  it('aims into the wind at the pad, not at the site elevation up the profile', () => {
    expect(rodHeadingDeg(launch('agl'))).toBeCloseTo(0, 9);
  });

  it('reads a sea-level profile at the site elevation, which is the pad', () => {
    expect(rodHeadingDeg(launch('msl'))).toBeCloseTo(90, 9);
  });
});
