import { describe, expect, it } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { nextRemovals, removalFingerprint, REMOVED_LINE } from '../../../engine-java/extract/removals.mjs';

const fingerprint = removalFingerprint as (rel: string, lastSha: string | null) => string;
const next = nextRemovals as (
  previous: Map<string, string>,
  baseline: Map<string, string | null>,
  current: Set<string>,
) => Map<string, string>;
const line = REMOVED_LINE as RegExp;

const REL = 'info/openrocket/core/aerodynamics/barrowman/FinSetCalc.java';
const SHA = 'a'.repeat(64);

describe('the fingerprint of a patch or shim leaving its baseline', () => {
  it('is not the last hash the file had, so its earlier LEDGER entry cannot explain the removal', () => {
    expect(fingerprint(REL, SHA)).not.toBe(SHA);
    expect(fingerprint(REL, SHA)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('differs by path and by last hash', () => {
    expect(fingerprint(REL, SHA)).not.toBe(fingerprint('info/openrocket/core/util/Unit.java', SHA));
    expect(fingerprint(REL, SHA)).not.toBe(fingerprint(REL, 'b'.repeat(64)));
  });
});

describe('the removal lines a baseline holds once re-recorded', () => {
  it('adds each recorded path that is gone', () => {
    expect(next(new Map(), new Map([[REL, SHA]]), new Set())).toEqual(new Map([[REL, fingerprint(REL, SHA)]]));
  });

  it('adds nothing while every recorded path is still there', () => {
    expect(next(new Map(), new Map([[REL, SHA]]), new Set([REL]))).toEqual(new Map());
  });

  it('keeps earlier removals, so their LEDGER entries stay required', () => {
    const earlier = new Map([['info/openrocket/core/util/Unit.java', 'c'.repeat(64)]]);
    expect(next(earlier, new Map(), new Set())).toEqual(earlier);
  });

  it('drops a removal once its path is back', () => {
    expect(next(new Map([[REL, 'c'.repeat(64)]]), new Map(), new Set([REL]))).toEqual(new Map());
  });
});

describe('a removal line in a baseline file', () => {
  it('reads as the path and its fingerprint', () => {
    expect(line.exec(`removed ${REL} ${SHA}`)?.slice(1)).toEqual([REL, SHA]);
  });

  it('is not a patch or shim entry', () => {
    expect(line.exec(`${REL} 644 ${SHA} ${SHA}`)).toBeNull();
  });
});
