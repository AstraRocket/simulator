import { describe, expect, it } from 'vitest';
import { insideZones, landingSpread } from '../../../src/services/landing/landingZones';
import type { GroundPoint } from '../../../src/services/flight/groundTrack';

// An even cover of a standard normal in each axis, stretched to 300 m by 100 m.
const normal = (n: number) => {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i): GroundPoint => {
    const r = Math.sqrt(-2 * Math.log(1 - (i + 0.5) / n));
    return { east: 1000 + 300 * r * Math.cos(i * golden), north: 100 * r * Math.sin(i * golden) };
  });
};

describe('landingSpread', () => {
  it('draws lines that hold the share of landings they name', () => {
    const { zones, draws } = landingSpread(normal(400))!;
    for (const z of zones) {
      const held = draws.filter((p) => insideZones(p, [z])).length / draws.length;
      expect(Math.abs(held - z.share), `${z.share}`).toBeLessThan(0.02);
    }
  });

  it('keeps a long thin spread long and thin', () => {
    const { zones } = landingSpread(normal(400))!;
    const ends = zones.at(-1)!.lines.flat();
    const span = (k: keyof GroundPoint) => Math.max(...ends.map((p) => p[k])) - Math.min(...ends.map((p) => p[k]));
    expect(span('east') / span('north')).toBeGreaterThan(2.5);
  });

  it('blurs more when fewer of the landings are separate draws', () => {
    const wide = (independent: number) => {
      const ends = landingSpread(normal(124), independent)!.zones.at(-1)!.lines.flat();
      return Math.max(...ends.map((p) => p.east));
    };
    expect(wide(31)).toBeGreaterThan(wide(124));
  });

  it('gives the same answer for the same landings', () => {
    expect(landingSpread(normal(50))).toEqual(landingSpread(normal(50)));
  });

  it('draws a zone around landings on one spot, and none for too few', () => {
    const spot = Array.from({ length: 5 }, () => ({ east: 10, north: 10 }));
    expect(landingSpread(spot)!.zones[0]!.lines.length).toBeGreaterThan(8);
    expect(landingSpread(spot.slice(0, 2))).toBeNull();
  });
});
