// astra's standard atmosphere against desktop OpenRocket's getStandardPressure (ExtendedISAModel sampled every 500 m),
// its recorded answers, from below sea level to the top of the model.
import { describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../src/engine/astra/kernel';
import { onRecordedDesktop } from '../testing/desktopEngine';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 2, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const or = onRecordedDesktop('astraEnvironment');

describe('astra standard atmosphere against desktop', () => {
  it('gives the same pressure at every altitude', async () => {
    const kernel = await loadKernel(astraKernelBytes());
    let worst = 0;
    const misses: string[] = [];
    for (let alt = -500; alt <= 90000; alt += 137.5) {
      const want = or.getStandardPressure!(alt);
      const got = kernel.standardPressure(alt);
      const rel = want === got ? 0 : Math.abs(want - got) / Math.abs(want);
      worst = Math.max(worst, rel);
      if (rel > 1e-12) misses.push(`${alt} m: OpenRocket ${want}, astra ${got}`);
    }
    // The measured agreement, for the record.
    console.info(`standard pressure, largest relative difference ${worst.toExponential(2)}`);
    expect(misses.slice(0, 8)).toEqual([]);
  });
});
