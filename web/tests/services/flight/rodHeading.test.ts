import { describe, it, expect } from 'vitest';
import type { CompleteLaunch } from '../../../src/services/flight/requiredLaunch';
import { simConditions } from '../../../src/services/flight/simulations';
import { rodLean } from '../../../src/services/flight/bearing';
import { writeLaunchSite } from '../../../src/services/files/rasaero/launchSite';
import { createCdx1Writer, fmt, MPH } from '../../../src/services/files/rasaero/units';

const DEG = Math.PI / 180;

// MathUtil.java:210-213.
const reduce2Pi = (x: number) => x - Math.floor(x / (2 * Math.PI)) * 2 * Math.PI;

/**
 * SimulationOptions.java:158-169: into the wind, the average model's direction reduced into [0, 2π); otherwise the rod
 * direction, which setLaunchRodDirection (:171-172) stores reduced too. Single-wind launches only: with no levels the
 * app flies the average model.
 */
const javaRodDirection = (l: CompleteLaunch): number =>
  reduce2Pi((l.launchIntoWind ? l.windDirectionDeg! : l.launchRodDirectionDeg!) * DEG);

const base: CompleteLaunch = {
  launchRodLengthM: 1,
  launchRodAngleDeg: 5,
  launchRodDirectionDeg: 200,
  windAverage: 4,
  windStdDev: 0,
  windDirectionDeg: 300,
  launchAltitudeM: 0,
  latitudeDeg: 40,
  longitudeDeg: -105,
  temperatureC: 15,
  pressureHPa: 1013,
};

const rasaeroWind = (l: CompleteLaunch): string => {
  const w = createCdx1Writer();
  writeLaunchSite(w, l);
  return /<WindSpeed>([^<]*)<\/WindSpeed>/.exec(w.lines.join(''))![1]!;
};

const cases: [string, CompleteLaunch][] = [
  ['a fixed rod', { ...base, launchIntoWind: false }],
  ['a rod into the wind', { ...base, launchIntoWind: true }],
  ['a fixed rod stored past a full turn', { ...base, launchIntoWind: false, launchRodDirectionDeg: -160 }],
  ['a rod into a wind stored past a full turn', { ...base, launchIntoWind: true, windDirectionDeg: -60 }],
];

describe('the rod heading', () => {
  for (const [name, l] of cases) {
    it(`agrees with the kernel's rule for ${name} in the bridge, the drawn rod and the RASAero file`, () => {
      const java = javaRodDirection(l);
      expect(simConditions(l).launchRodDirection).toBeCloseTo(java, 12);
      expect(rodLean(l).headingDeg * DEG).toBeCloseTo(java, 12);
      expect(rasaeroWind(l)).toBe(fmt(l.windAverage * Math.cos(l.windDirectionDeg! * DEG - java) * MPH));
    });
  }
});
