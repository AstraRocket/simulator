// astra's formula reader (engine-astra/ts/expressions/formula.ts) on its own: precedence, signs, brackets, functions
// and what does not build or compute, read through the postfix order it gives. The calculation runs in the kernel
// (kernel/src/sim/expressions.rs, with its own tests); astraExpressions.kernel.test.ts holds the whole of
// checkExpressions and the flown series to OpenRocket's.
import { describe, expect, it } from 'vitest';
import { buildFormula, computes, FormulaError, type Token } from '../../../engine-astra/ts/expressions/formula';

const VARS = ['h', 't', 'r', 'u'];

/** The postfix order as text: numbers, names, functions in lower case, `#` for a sign. */
function postfix(formula: string): string {
  const word = (t: Token): string => {
    switch (t.kind) {
      case 'number':
        return String(t.value);
      case 'variable':
        return t.name;
      case 'function':
        return t.fn.toLowerCase();
      case 'custom':
        return `${t.name}/${t.argc}`;
      case 'operator':
        return t.op;
      case 'bracket':
        return t.open ? '(' : ')';
      default:
        return ',';
    }
  };
  return buildFormula(formula, VARS).map(word).join(' ');
}

describe('a formula', () => {
  it.each([
    ['1+2*3', '1 2 3 * +'],
    ['(1+2)*3', '1 2 + 3 *'],
    ['2^3^2', '2 3 2 ^ ^'],
    // The sign binds before ^: (-2)^2.
    ['-2^2', '2 # 2 ^'],
    ['2^-2', '2 2 # ^'],
    ['-h', 'h #'],
    ['+h', 'h'],
    ['1--1', '1 1 # -'],
    ['1-+1', '1 1 -'],
    ['h/t/2', 'h t / 2 /'],
    ['1 2', '12'],
    ['1.', '1'],
    ['.5', '0.5'],
    ['(1)(2)', '1 2'],
    ['([1)]', '1'],
    ['[h]', 'h'],
    ['sin(0)+COS(0)', '0 sin 0 cos +'],
    ['lclip(h,5)+1', 'h 5 1 + lclip/2'],
    ['(lclip(h,5))+1', 'h 5 lclip/2 1 +'],
    ['mean(r)', 'r mean/1'],
    ['binf(r,1,4)', 'r 1 4 binf/3'],
    ['mean(1,2)', '1 2 mean/1'],
  ])('%s reads as %s', (formula, order) => {
    expect(postfix(formula)).toBe(order);
    expect(computes(buildFormula(formula, VARS))).toBe(true);
  });

  it.each(['1-', '*1', '()', '1)', ')(', ',1', 'sin()', 'lclip(h)', '(1'])('%s does not compute', (formula) => {
    let tokens: Token[] | null = null;
    try {
      tokens = buildFormula(formula, VARS);
    } catch (e) {
      expect(e).toBeInstanceOf(FormulaError);
    }
    expect(computes(tokens)).toBe(false);
  });

  it.each(['1.2.3', '.', 'x', 'h t', '1&2'])('%s does not build', (formula) => {
    expect(() => buildFormula(formula, VARS)).toThrow(FormulaError);
  });

  it('names no variable as a function', () => {
    expect(() => buildFormula('1', ['Sin'])).toThrow(FormulaError);
    expect(() => buildFormula('1', ['MEAN'])).toThrow(FormulaError);
    expect(buildFormula('1', ['round', 'log10'])).toEqual([{ kind: 'number', value: 1 }]);
  });
});
