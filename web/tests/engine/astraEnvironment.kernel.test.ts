// astra's standard atmosphere against the OpenRocket kernel's getStandardPressure (ExtendedISAModel sampled every
// 500 m): or-js always, or-wasm with CONTRACT_WASM=1, from below sea level to the top of the model.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../../engine-astra/ts/kernel';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 2, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundles are untyped */
async function loadWasmEngine(): Promise<any> {
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  const dir = fileURLToPath(new URL('../../public/engine/', import.meta.url));
  if (!g.TeaVM?.wasmGC) (0, eval)(readFileSync(join(dir, 'openrocket-engine.wasm-runtime.js'), 'utf8'));
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports;
}

const TARGETS: { id: string; load: () => Promise<any> }[] = [
  { id: 'or-js', load: loadEngine },
  ...(process.env.CONTRACT_WASM === '1' ? [{ id: 'or-wasm', load: loadWasmEngine }] : []),
];
/* eslint-enable @typescript-eslint/no-explicit-any */

describe.each(TARGETS)('astra standard atmosphere on $id', (target) => {
  it('gives the same pressure at every altitude', async () => {
    const or = await target.load();
    const kernel = await loadKernel(
      readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url))),
    );
    let worst = 0;
    const misses: string[] = [];
    for (let alt = -500; alt <= 90000; alt += 137.5) {
      const want = or.getStandardPressure(alt) as number;
      const got = kernel.standardPressure(alt);
      const rel = want === got ? 0 : Math.abs(want - got) / Math.abs(want);
      worst = Math.max(worst, rel);
      if (rel > 1e-12) misses.push(`${alt} m: OpenRocket ${want}, astra ${got}`);
    }
    // The measured agreement, for the record.
    console.info(`${target.id}: standard pressure, largest relative difference ${worst.toExponential(2)}`);
    expect(misses.slice(0, 8)).toEqual([]);
  });
});
