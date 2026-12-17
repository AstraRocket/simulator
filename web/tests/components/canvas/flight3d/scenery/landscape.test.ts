import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { landscapeGeometry } from '../../../../../src/components/canvas/flight3d/scenery/landscapeMesh';
import { decalPlace, zoneSpans } from '../../../../../src/components/canvas/flight3d/scenery/landscapeOverlay';
import { arrowGeometry, windArrows } from '../../../../../src/components/canvas/flight3d/scenery/windArrows';
import type { LandingZone } from '../../../../../src/services/landing/landingZones';
import type { TerrainField } from '../../../../../src/services/map/terrainTiles';

const N = 5;
/** Rising 1 m for each meter north. */
const rising: TerrainField = {
  halfWidthM: 200,
  n: N,
  heights: Float32Array.from({ length: N * N }, (_, i) => Math.floor(i / N) * 100 - 200),
};
const tile = { key: 't', z: 1, x: 0, y: 0, east: 50, north: 100, sizeM: 100 };
const points = (g: THREE.BufferGeometry) => {
  const at = g.getAttribute('position');
  return Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i));
};

describe('landscapeGeometry', () => {
  it('lays the ground at its height, north away from the viewer', () => {
    const at = points(landscapeGeometry(tile, rising, 0.5));
    const north = at.filter((p) => Math.abs(p.z + 75) < 1e-4);
    const south = at.filter((p) => Math.abs(p.z + 25) < 1e-4);
    expect(Math.max(...north.map((p) => p.y))).toBeCloseTo(75);
    expect(Math.max(...south.map((p) => p.y))).toBeCloseTo(25);
  });

  it('hangs a skirt below its edge, so no gap shows beside a coarser tile', () => {
    const flat = { ...rising, heights: new Float32Array(N * N) };
    const at = points(landscapeGeometry(tile, flat, 1));
    expect(Math.max(...at.map((p) => p.y))).toBe(0);
    expect(Math.min(...at.map((p) => p.y))).toBeLessThan(0);
  });

  it('hangs none on level ground, whose tiles meet and are drawn without depth', () => {
    expect(points(landscapeGeometry(tile, null, 1)).every((p) => p.y === 0)).toBe(true);
  });

  it('keeps the map’s own colors on level ground and darkens a slope turned from the light', () => {
    const shade = (f: TerrainField | null) => landscapeGeometry(tile, f, 1).getAttribute('color').getX(0);
    expect(shade(null)).toBeCloseTo(1);
    expect(shade({ ...rising, heights: rising.heights.map((h) => -h) })).toBeLessThan(1);
  });
});

describe('decalPlace', () => {
  it('puts north at negative z, and draws nothing for no picture', () => {
    const d = { texture: new THREE.Texture(), center: { east: 100, north: 200 }, halfM: 50 };
    expect(decalPlace(d, 0.5, 1).toArray()).toEqual([50, -100, 25, 1]);
    expect(decalPlace(null, 0.5, 1).w).toBe(0);
  });
});

describe('zoneSpans', () => {
  const square = (west: number, east: number): LandingZone['lines'] => {
    const p = (e: number, n: number) => ({ east: e, north: n });
    const [a, b, c, d] = [p(west, 0), p(east, 0), p(east, 10), p(west, 10)];
    return [
      [c, d],
      [a, b],
      [d, a],
      [b, c],
    ];
  };

  it('fills each piece of a zone and not the gap between them', () => {
    const zone = { share: 0.5, lines: [...square(30, 40), ...square(0, 10)] };
    expect(zoneSpans(zone, 5)).toEqual([
      [0, 10],
      [30, 40],
    ]);
    expect(zoneSpans(zone, 11)).toEqual([]);
  });
});

describe('windArrows', () => {
  const level = () => 0;

  it('puts arrows over the ground and at heights up to apogee, each with the wind at its height', () => {
    const { ground, aloft } = windArrows(
      (h) => ({ east: h, north: 0 }),
      6000,
      900,
      (e) => e / 10,
    );
    for (const a of ground) {
      expect(a.up).toBeGreaterThan(a.east / 10);
      expect(a.toward).toEqual(ground[0]!.toward);
    }
    expect([...new Set(aloft.map((a) => a.up))]).toEqual([300, 600, 900]);
    for (const a of aloft) expect(a.toward.east).toBe(a.up);
  });

  it('draws none in calm air, nor inside a hill', () => {
    const calm = windArrows(() => ({ east: 0, north: 0 }), 6000, 900, level);
    expect([...calm.ground, ...calm.aloft]).toEqual([]);
    const high = windArrows(
      () => ({ east: 5, north: 0 }),
      6000,
      900,
      () => 500,
    );
    expect([...new Set(high.aloft.map((a) => a.up))]).toEqual([600, 900]);
  });

  it('points along the wind, a stronger one longer', () => {
    const arrow = (north: number) => ({ east: 0, north: 0, up: 0, toward: { east: 0, north } });
    const reach = (north: number) => points(arrowGeometry([arrow(north)], 100, 10, 1)).map((p) => p.z);
    // The tip is at the end with the head, north: negative z.
    expect(Math.min(...reach(10))).toBeCloseTo(-50);
    expect(Math.min(...reach(5))).toBeGreaterThan(-50);
    const tip = points(arrowGeometry([arrow(10)], 100, 10, 1)).find((p) => p.z < -49)!;
    expect(tip.x).toBeCloseTo(0);
  });
});
