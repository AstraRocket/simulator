import { describe, expect, it } from 'vitest';
import { polesClear } from '../../../../../src/components/canvas/flight3d/scenery/polesClear';

const WIDTH = 10;
const HEIGHT = 4;

describe('polesClear', () => {
  it('keeps the shortest pole where tags are apart', () => {
    expect(
      polesClear(
        [
          { x: 0, y: 0 },
          { x: 20, y: 0 },
        ],
        WIDTH,
        HEIGHT,
        5,
      ),
    ).toEqual([5, 5]);
  });

  it('stacks the tags of hours that land in one place, the earliest lowest', () => {
    const feet = [0, 1, 2].map(() => ({ x: 0, y: 0 }));
    expect(polesClear(feet, WIDTH, HEIGHT, 5)).toEqual([5, 9, 13]);
  });

  it('lets no tag cover another on sloping ground', () => {
    const feet = [0, 1, 2, 3, 4, 5].map((i) => ({ x: i * 3, y: 8 - i * 1.7 + (i % 2) }));
    const tags = polesClear(feet, WIDTH, HEIGHT, 5).map((h, i) => ({ x: feet[i]!.x, y: feet[i]!.y + h }));
    tags.forEach((a, i) => {
      for (const b of tags.slice(i + 1)) {
        expect(Math.abs(a.x - b.x) >= WIDTH || Math.abs(a.y - b.y) >= HEIGHT - 1e-9).toBe(true);
      }
    });
  });
});
