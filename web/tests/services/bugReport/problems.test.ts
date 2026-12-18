// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type * as ProblemsModule from '../../../src/services/bugReport/problems';

// A fresh module for each test, so none starts with another's problems.
let noteProblem: typeof ProblemsModule.noteProblem;
let plainUrl: typeof ProblemsModule.plainUrl;
let problemText: typeof ProblemsModule.problemText;
let problems: typeof ProblemsModule.problems;
let withoutQueries: typeof ProblemsModule.withoutQueries;

beforeEach(async () => {
  vi.resetModules();
  ({ noteProblem, plainUrl, problemText, problems, withoutQueries } =
    await import('../../../src/services/bugReport/problems'));
});

describe('problems', () => {
  it('counts a repeat instead of keeping it twice', () => {
    noteProblem('error', 'boom');
    noteProblem('error', 'boom');
    noteProblem('warning', 'boom');
    expect(problems().map(({ kind, text, times }) => ({ kind, text, times }))).toEqual([
      { kind: 'error', text: 'boom', times: 2 },
      { kind: 'warning', text: 'boom', times: 1 },
    ]);
  });

  it('keeps only the newest hundred', () => {
    for (let i = 0; i < 130; i++) noteProblem('error', `e${i}`);
    const kept = problems();
    expect(kept).toHaveLength(100);
    expect(kept[0]!.text).toBe('e30');
  });

  it('cuts a long message short', () => {
    noteProblem('error', 'x'.repeat(10_000));
    expect(problems()[0]!.text).toHaveLength(4000);
  });

  it('hands out copies, so a report cannot change what is kept', () => {
    noteProblem('error', 'boom');
    problems()[0]!.text = 'changed';
    expect(problems()[0]!.text).toBe('boom');
  });
});

describe('what a problem keeps of a web address', () => {
  it('drops the query, which names the launch site, and the fragment', () => {
    expect(plainUrl('https://api.open-meteo.com/v1/forecast?latitude=42.66&longitude=-88.14#x')).toBe(
      'https://api.open-meteo.com/v1/forecast',
    );
  });

  it('drops the query of an address inside a message, and a key with it', () => {
    noteProblem('warning', 'fetch failed https://example.com/tiles/3/2/1?apikey=SECRET&lat=42.66 (403)');
    expect(problems()[0]!.text).toBe('fetch failed https://example.com/tiles/3/2/1 (403)');
    expect(withoutQueries('see "https://a.example/b?c=d" now')).toBe('see "https://a.example/b" now');
  });
});

describe('problemText', () => {
  it('gives an error with its stack, naming it when the stack does not', () => {
    const e = new Error('bad');
    e.stack = '    at f (app.js:1:2)';
    expect(problemText(e)).toBe('Error: bad\n    at f (app.js:1:2)');
  });

  it('writes out anything else', () => {
    expect(problemText({ a: 1 })).toBe('{"a":1}');
    expect(problemText('plain')).toBe('plain');
  });
});
