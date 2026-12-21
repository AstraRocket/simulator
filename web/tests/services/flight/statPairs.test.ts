import { describe, expect, it } from 'vitest';
import { statPairs } from '../../../src/services/flight/statPairs';

const s = (label: string, newRow = false) => ({ label, newRow });

describe('statPairs', () => {
  it('pairs figures two to a line, leaving an odd last one alone', () => {
    expect(statPairs([s('a'), s('b'), s('c')]).map(([a, b]) => [a.label, b?.label ?? null])).toEqual([
      ['a', 'b'],
      ['c', null],
    ]);
  });

  it('starts a marked figure on a new line, so it and the next share one', () => {
    const pairs = statPairs([s('a'), s('b'), s('c'), s('vert', true), s('horiz'), s('d')]);
    expect(pairs.map(([a, b]) => [a.label, b?.label ?? null])).toEqual([
      ['a', 'b'],
      ['c', null],
      ['vert', 'horiz'],
      ['d', null],
    ]);
  });

  it('adds no gap when a marked figure already starts a line', () => {
    const pairs = statPairs([s('a'), s('b'), s('vert', true), s('horiz')]);
    expect(pairs.map(([a, b]) => [a.label, b?.label ?? null])).toEqual([
      ['a', 'b'],
      ['vert', 'horiz'],
    ]);
  });
});
