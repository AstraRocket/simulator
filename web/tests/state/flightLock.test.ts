// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { blockingFlight, flyingNow, useReportFlying } from '../../src/state/flightLock';

const idle = { simBusy: false, modelComparisonRun: null, motorGuideRun: null, optimizerRun: null, driftSweepRun: null };
const run = { simId: 's', done: 0, total: 1 };

describe('one flight job at a time', () => {
  it('lets anything start when nothing flies', () => {
    expect(flyingNow(idle)).toBeNull();
    expect(blockingFlight(idle, 'sweep')).toBeNull();
  });

  it('blocks every other job while one flies, but not that job itself', () => {
    for (const [flags, job] of [
      [{ ...idle, simBusy: true }, 'sims'],
      [{ ...idle, modelComparisonRun: run }, 'models'],
      [{ ...idle, motorGuideRun: run }, 'guide'],
      [{ ...idle, optimizerRun: run }, 'optimizer'],
      [{ ...idle, driftSweepRun: run }, 'sweep'],
    ] as const) {
      expect(flyingNow(flags)).toBe(job);
      expect(blockingFlight(flags, job)).toBeNull();
      for (const other of ['sims', 'models', 'guide', 'optimizer', 'sweep', 'benchtop', 'forecast'] as const) {
        if (other !== job) expect(blockingFlight(flags, other)).toBe(job);
      }
    }
  });

  it('holds the lock for a job a component flies, until it stops or unmounts', () => {
    const { rerender, unmount } = renderHook(({ busy }) => useReportFlying('forecast', busy), {
      initialProps: { busy: true },
    });
    expect(blockingFlight(idle, 'sweep')).toBe('forecast');
    rerender({ busy: false });
    expect(flyingNow(idle)).toBeNull();
    rerender({ busy: true });
    expect(flyingNow(idle)).toBe('forecast');
    unmount();
    expect(flyingNow(idle)).toBeNull();
  });
});
