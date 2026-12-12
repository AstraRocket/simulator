import { describe, expect, it } from 'vitest';
import { thickestHollowWall, wallLeavesNoBore } from '../../src/tree/tubeWall';
import type { ComponentNode } from '../../src/engine/types';

const node = (type: string, extra: Record<string, unknown> = {}) => ({ type, ...extra }) as unknown as ComponentNode;

describe('wallLeavesNoBore', () => {
  it.each(['bodytube', 'innertube', 'tubecoupler', 'engineblock', 'launchlug', 'tubefinset'])(
    '%s: a wall must stop 0.1 mm short of the radius',
    (type) => {
      expect(wallLeavesNoBore(node(type), 0.01, 0.0099)).toBe(false);
      expect(wallLeavesNoBore(node(type), 0.01, 0.00991)).toBe(true);
      expect(wallLeavesNoBore(node(type), 0.01, 0.01)).toBe(true);
      expect(wallLeavesNoBore(node(type), 0.01, 0.02)).toBe(true);
    },
  );

  it('lets a filled body tube be solid', () => {
    expect(wallLeavesNoBore(node('bodytube', { filled: true }), 0.01, 0.01)).toBe(false);
  });

  it('ignores parts whose wall is not cut from a tube radius', () => {
    expect(wallLeavesNoBore(node('nosecone'), 0.01, 0.02)).toBe(false);
    expect(wallLeavesNoBore(node('trapezoidfinset'), 0.01, 0.02)).toBe(false);
  });

  it('takes the 0.1 mm typed in a unit that does not land on it exactly', () => {
    expect(wallLeavesNoBore(node('bodytube'), 0.0125, 0.0124 + 1e-15)).toBe(false);
  });

  it('always allows a bare skin on a tube too thin for the bore', () => {
    expect(thickestHollowWall(0.00005)).toBe(0);
    expect(wallLeavesNoBore(node('launchlug'), 0.00005, 0)).toBe(false);
  });
});
