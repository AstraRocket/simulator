// astra's flight option errors against OpenRocket's own: the facade's text, numbers printed as Java prints a double.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign } from '../../../engine-astra/ts/design';
import { loadKernel, type AstraKernel } from '../../../engine-astra/ts/kernel';
import { engine } from '../../src/engine/backend';
import { EngineCallError, __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { SimulationOptions } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenario = JSON.parse(
  readFileSync(fileURLToPath(new URL('../contract/scenarios/a-simple-model-rocket.json', import.meta.url)), 'utf8'),
) as Scenario;

const kernelBytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));
let kernel: AstraKernel;

beforeAll(async () => {
  __setEngineForTests((await loadEngine()) as Parameters<typeof __setEngineForTests>[0]);
  kernel = await loadKernel(kernelBytes);
});

/** The exception's own message: OpenRocket's backend wraps the Java one in its call sentence. */
const messageOf = (fly: () => unknown): string => {
  try {
    fly();
  } catch (e) {
    const detail = e instanceof EngineCallError ? e.values?.detail : undefined;
    return typeof detail === 'string' ? detail : (e as Error).message;
  }
  throw new Error('flew without an error');
};

const level = { speed: 3, direction: 1, stddev: 0 };

describe('astra flight option errors', () => {
  it.each([10, 1e7, 0.5])('repeats the altitude %s as OpenRocket prints it', (altitude) => {
    const options: SimulationOptions = {
      ...scenario.flight,
      windLevels: [
        { altitude, ...level },
        { altitude, ...level },
      ],
    };
    const theirs = messageOf(() => engine().build(scenario.tree).simulate(options));
    const mine = messageOf(() => buildAstraDesign(scenario.tree, { kernel, lengthUnit: () => 'cm' }).flight(options));
    expect(theirs).toMatch(/^wind levels repeat the altitude /);
    expect(mine).toBe(theirs);
  });
});
