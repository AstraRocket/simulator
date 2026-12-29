import { describe, expect, it } from 'vitest';
import { comparedCell } from '../../../src/components/sim/comparedCell';

describe('comparedCell', () => {
  const fmt = (v: number) => v.toFixed(1);

  it('gives the difference where the two read differently', () => {
    expect(comparedCell(5.7, 5.3, fmt)).toEqual({ value: '5.7', diff: '(+0.4)' });
    expect(comparedCell(5.3, 5.7, fmt)).toEqual({ value: '5.3', diff: '(-0.4)' });
  });

  it('gives none where they read the same, or the difference reads as zero', () => {
    expect(comparedCell(5.31, 5.34, fmt).diff).toBeNull();
    expect(comparedCell(-0.26, -0.24, fmt)).toEqual({ value: '-0.3', diff: null });
  });

  it('gives none without a figure to compare with', () => {
    expect(comparedCell(5.3, null, fmt)).toEqual({ value: '5.3', diff: null });
    expect(comparedCell(null, 5.3, fmt).diff).toBeNull();
  });
});
