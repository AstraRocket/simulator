import { describe, expect, it } from 'vitest';
import { byLabel } from '../../../src/components/common/byLabel';

describe('the order of a list of choices', () => {
  it('is by the label on screen, not by the stored value', () => {
    const labels: Record<string, string> = { a: 'Zebra', b: 'apple', c: 'Mango' };
    expect(byLabel(['a', 'b', 'c'], (v) => labels[v]!)).toEqual([
      ['b', 'apple'],
      ['c', 'Mango'],
      ['a', 'Zebra'],
    ]);
  });

  it('keeps a None choice first', () => {
    expect(byLabel(['b', 'none', 'a'], (v) => (v === 'none' ? 'None' : v)).map(([v]) => v)).toEqual(['none', 'a', 'b']);
    expect(byLabel(['b', '', 'a'], (v) => v || 'Whichever').map(([v]) => v)).toEqual(['', 'a', 'b']);
  });

  it('sorts numbers in a label as numbers', () => {
    expect(byLabel(['10 ring', '2 row', '3 ring'], (v) => v).map(([v]) => v)).toEqual(['2 row', '3 ring', '10 ring']);
  });
});
