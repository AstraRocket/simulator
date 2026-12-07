// A motor's published nozzle exit (MotorSpec.publishedNozzleExit): astra flies it only on the MMRocket model, and only
// when the stage leaves its own nozzle exit diameter blank. On OpenRocket's model a blank still flies as no nozzle,
// as desktop does, so those flights stay bit-identical.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../../engine-astra/ts/kernel';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import type { EngineDesign } from '../../src/engine/contract';
import type { AeroModelId, MotorSpec, RocketTree } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const SIMPLE = JSON.parse(readFileSync(join(scenarioDir, 'dual-parachute-deployment.json'), 'utf8')) as Scenario;
const kernelBytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));

beforeAll(async () => {
  __setAstraKernelForTests(await loadKernel(kernelBytes));
});

const PUBLISHED = 0.012;

const withStageNozzle = (tree: RocketTree, exit: number): RocketTree => ({
  ...tree,
  components: tree.components.map((s) => (s.type === 'stage' ? { ...s, nozzleExitDiameter: exit } : s)),
});

function design(opts: { published?: number; stageExit?: number; model?: AeroModelId } = {}): EngineDesign {
  astraBackend.setAeroModelDefault(opts.model ?? 'openrocket');
  const tree = opts.stageExit === undefined ? SIMPLE.tree : withStageNozzle(SIMPLE.tree, opts.stageExit);
  const d = astraBackend.build(tree);
  for (const { mountId, motor, ignition } of SIMPLE.setup.motors) {
    const spec: MotorSpec = opts.published === undefined ? motor : { ...motor, publishedNozzleExit: opts.published };
    d.setMotorById(mountId, spec);
    if (ignition) d.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  return d;
}

const apogee = (d: EngineDesign, model?: AeroModelId): number =>
  d.simulate({ ...SIMPLE.flight, ...(model ? { aeroModel: model } : {}) }).summary.maxAltitude!;

describe('a published nozzle exit on astra', () => {
  it("is ignored on OpenRocket's model: the flight is bit-identical", () => {
    expect(apogee(design({ published: PUBLISHED }))).toBe(apogee(design()));
  });

  it('flies on the MMRocket model when the stage leaves its exit blank, as the same typed exit does', () => {
    const blank = apogee(design({ model: 'mmrocket' }));
    const published = apogee(design({ model: 'mmrocket', published: PUBLISHED }));
    const typed = apogee(design({ model: 'mmrocket', stageExit: PUBLISHED }));
    expect(published).not.toBe(blank);
    expect(published).toBe(typed);
  });

  it("gives way to the stage's typed exit", () => {
    const typed = apogee(design({ model: 'mmrocket', stageExit: 0.008 }));
    expect(apogee(design({ model: 'mmrocket', stageExit: 0.008, published: PUBLISHED }))).toBe(typed);
  });

  it("follows a flight's model, set after the motor", () => {
    const typed = apogee(design({ model: 'mmrocket', stageExit: PUBLISHED }));
    const d = design({ published: PUBLISHED });
    expect(apogee(d, 'mmrocket')).toBe(typed);
    expect(apogee(d, 'openrocket')).toBe(apogee(design()));
  });
});
