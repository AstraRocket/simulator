import { describe, it, expect } from 'vitest';
import {
  STABILITY,
  stabilityBands,
  stabilityState,
  stabilityTone,
  stabilityVerdictKey,
  stabilityToneOf,
  EVENT_LABEL,
  EVENT_PRIORITY,
  clusterEventLabels,
} from '../../../src/services/flight/simReport';

describe('stabilityState (healthy-band classifier)', () => {
  it('returns null for null/undefined/non-finite input', () => {
    expect(stabilityState(null, STABILITY)).toBeNull();
    expect(stabilityState(undefined, STABILITY)).toBeNull();
    expect(stabilityState(NaN, STABILITY)).toBeNull();
    expect(stabilityState(Infinity, STABILITY)).toBeNull();
  });

  it('classifies under / marginal / ok / over: [0.8, 1) marginal, [1, 6] ok', () => {
    expect(stabilityState(0.79, STABILITY)).toBe('under');
    expect(stabilityState(0.8, STABILITY)).toBe('marginal');
    expect(stabilityState(0.99, STABILITY)).toBe('marginal');
    expect(stabilityState(1.0, STABILITY)).toBe('ok');
    expect(stabilityState(3, STABILITY)).toBe('ok');
    expect(stabilityState(6.0, STABILITY)).toBe('ok');
    expect(stabilityState(6.01, STABILITY)).toBe('over');
  });
});

describe('stabilityTone (rail exit)', () => {
  it('is green at or above 1 cal, amber in [0.8, 1), red below 0.8', () => {
    expect(stabilityTone(1, STABILITY)).toBe('text-ok-400');
    expect(stabilityTone(2.5, STABILITY)).toBe('text-ok-400');
    expect(stabilityTone(0.8, STABILITY)).toBe('text-warn-400');
    expect(stabilityTone(0.95, STABILITY)).toBe('text-warn-400');
    expect(stabilityTone(0.79, STABILITY)).toBe('text-danger-400');
    expect(stabilityTone(-0.1, STABILITY)).toBe('text-danger-400');
  });
});

describe('stabilityVerdictKey', () => {
  it('reads the pad margin in the bands rail exit uses, and names the over-stable band', () => {
    expect(stabilityVerdictKey(1, STABILITY)).toBe('stability.stable');
    expect(stabilityVerdictKey(6, STABILITY)).toBe('stability.stable');
    expect(stabilityVerdictKey(0.9, STABILITY)).toBe('stability.marginal');
    expect(stabilityVerdictKey(0.5, STABILITY)).toBe('stability.unstable');
    expect(stabilityVerdictKey(-1, STABILITY)).toBe('stability.unstable');
    expect(stabilityVerdictKey(7, STABILITY)).toBe('stability.overStable');
  });
});

describe('stabilityToneOf', () => {
  it('colors a margin by its band, as every on-pad readout does', () => {
    expect(stabilityToneOf(stabilityState(7, STABILITY)!)).toBe('text-warn-400');
    expect(stabilityToneOf(stabilityState(0.9, STABILITY)!)).toBe('text-warn-400');
    expect(stabilityToneOf(stabilityState(0.5, STABILITY)!)).toBe('text-danger-400');
    expect(stabilityToneOf(stabilityState(3, STABILITY)!)).toBe('text-ok-400');
  });
});

describe('a margin on the pad and at rail exit', () => {
  it('reads the same tone from its state as from its figure', () => {
    for (const cal of [-1, 0, 0.5, 0.79, 0.8, 0.9, 0.99, 1, 3, 6, 6.01, 7, 12]) {
      expect(stabilityToneOf(stabilityState(cal, STABILITY)!)).toBe(stabilityTone(cal, STABILITY));
    }
  });
});

describe('flight-event tables', () => {
  it('maps every prioritized event to a label', () => {
    for (const ev of EVENT_PRIORITY) {
      expect(EVENT_LABEL[ev]).toBeTruthy();
    }
  });

  it('orders APOGEE ahead of BURNOUT (most-significant first)', () => {
    expect(EVENT_PRIORITY.indexOf('APOGEE')).toBeLessThan(EVENT_PRIORITY.indexOf('BURNOUT'));
  });
});

describe('clusterEventLabels', () => {
  const x = (t: number) => t;

  it('keeps the drogue deployment at apogee as its own label (Fireball case)', () => {
    const evts = [
      { time: 13.2, type: 'APOGEE' },
      { time: 14.7, type: 'EJECTION_CHARGE' },
      { time: 14.7, type: 'RECOVERY_DEVICE_DEPLOYMENT' },
      { time: 34.2, type: 'RECOVERY_DEVICE_DEPLOYMENT' },
    ];
    const out = clusterEventLabels(evts, x);
    // Apogee absorbs the coincident ejection charge; both deployments survive.
    expect(out.map((g) => g.type)).toEqual(['APOGEE', 'RECOVERY_DEVICE_DEPLOYMENT', 'RECOVERY_DEVICE_DEPLOYMENT']);
  });

  it('still folds a burnout+apogee pileup into the highest-priority label', () => {
    const evts = [
      { time: 10.0, type: 'BURNOUT' },
      { time: 10.1, type: 'APOGEE' },
    ];
    expect(clusterEventLabels(evts, x).map((g) => g.type)).toEqual(['APOGEE']);
  });

  it('does not merge deployments that are far apart', () => {
    const evts = [
      { time: 5, type: 'RECOVERY_DEVICE_DEPLOYMENT' },
      { time: 40, type: 'RECOVERY_DEVICE_DEPLOYMENT' },
    ];
    expect(clusterEventLabels(evts, x)).toHaveLength(2);
  });
});

describe('stabilityVerdictKey with stabilityTone', () => {
  it('names the band its tone colors', () => {
    const pairs: [number, string, string][] = [
      [1, 'stability.stable', 'text-ok-400'],
      [6, 'stability.stable', 'text-ok-400'],
      [6.01, 'stability.overStable', 'text-warn-400'],
      [7, 'stability.overStable', 'text-warn-400'],
      [0.99, 'stability.marginal', 'text-warn-400'],
      [0.8, 'stability.marginal', 'text-warn-400'],
      [0.79, 'stability.unstable', 'text-danger-400'],
      [0, 'stability.unstable', 'text-danger-400'],
      [-0.01, 'stability.unstable', 'text-danger-400'],
    ];
    for (const [cal, key, tone] of pairs) {
      expect(stabilityVerdictKey(cal, STABILITY)).toBe(key);
      expect(stabilityTone(cal, STABILITY)).toBe(tone);
    }
  });
});

describe("the user's stability bands", () => {
  const bands = stabilityBands({ stabilityMarginalMin: 1.2, stabilityStableMin: 1.5, stabilityOverStableMax: 3 });

  it('move every band edge', () => {
    expect(stabilityState(1.19, bands)).toBe('under');
    expect(stabilityState(1.2, bands)).toBe('marginal');
    expect(stabilityState(1.49, bands)).toBe('marginal');
    expect(stabilityState(1.5, bands)).toBe('ok');
    expect(stabilityState(3, bands)).toBe('ok');
    expect(stabilityState(3.01, bands)).toBe('over');
    expect(stabilityVerdictKey(1, bands)).toBe('stability.unstable');
    expect(stabilityVerdictKey(1, STABILITY)).toBe('stability.stable');
  });
});
