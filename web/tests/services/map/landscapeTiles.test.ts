import { describe, expect, it } from 'vitest';
import { landscapeTiles } from '../../../src/services/map/landscapeTiles';

describe('landscapeTiles', () => {
  const half = 6000;
  const tiles = landscapeTiles(54.35, -2.95, half, 19);
  const holding = (east: number, north: number) =>
    tiles.filter((t) => Math.abs(east - t.east) < t.sizeM / 2 && Math.abs(north - t.north) < t.sizeM / 2);

  it('covers every place once', () => {
    for (let east = -half + 7; east < half; east += 397) {
      for (let north = -half + 7; north < half; north += 397) expect(holding(east, north)).toHaveLength(1);
    }
  });

  it('is finer at the pad than at the edge, and stays within a couple of hundred tiles', () => {
    expect(holding(0.5, 0.5)[0]!.z).toBeGreaterThanOrEqual(holding(half - 5, half - 5)[0]!.z + 3);
    expect(tiles.length).toBeLessThan(220);
  });

  it('asks for no zoom past what the layer has', () => {
    expect(Math.max(...landscapeTiles(54.35, -2.95, half, 15).map((t) => t.z))).toBe(15);
  });

  it('places northern tiles north, which count down', () => {
    const z = tiles[0]!.z;
    const same = tiles.filter((t) => t.z === z).sort((a, b) => a.y - b.y);
    expect(same[0]!.north).toBeGreaterThan(same.at(-1)!.north);
  });
});
