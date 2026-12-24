// A motor's own nozzle exit (MotorSpec.nozzleExitDiameter), as desktop's MotorConfiguration holds it: flown on both
// engines and every model, under the stage's typed exit, and never wider than the motor.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { EngineDesign } from '../../src/engine/contract';
import { loadKernel } from '../../src/engine/astra/kernel';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { OpenRocketDesign, __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { AeroModelId, MotorSpec, RocketTree } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const SIMPLE = JSON.parse(readFileSync(join(scenarioDir, 'dual-parachute-deployment.json'), 'utf8')) as Scenario;

beforeAll(async () => {
  __setAstraKernelForTests(await loadKernel(astraKernelBytes()));
  __setEngineForTests(await import('../../src/engine/vendor/openrocket-engine.mjs'));
});

const OWN = 0.012;

const withStageNozzle = (tree: RocketTree, exit: number): RocketTree => ({
  ...tree,
  components: tree.components.map((s) => (s.type === 'stage' ? { ...s, nozzleExitDiameter: exit } : s)),
});

type Build = (tree: RocketTree) => EngineDesign;
const backends: [string, Build][] = [
  ['astra', (t) => astraBackend.build(t)],
  ['OpenRocket', (t) => OpenRocketDesign.buildTree(t) as unknown as EngineDesign],
];

function apogee(build: Build, opts: { own?: number; stageExit?: number; model?: AeroModelId } = {}): number {
  const tree = opts.stageExit === undefined ? SIMPLE.tree : withStageNozzle(SIMPLE.tree, opts.stageExit);
  const d = build(tree);
  for (const { mountId, motor, ignition } of SIMPLE.setup.motors) {
    const spec: MotorSpec = opts.own === undefined ? motor : { ...motor, nozzleExitDiameter: opts.own };
    d.setMotorById(mountId, spec);
    if (ignition) d.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  return d.simulate({ ...SIMPLE.flight, ...(opts.model ? { aeroModel: opts.model } : {}) }).summary.maxAltitude!;
}

describe.each(backends)("a motor's own nozzle exit on %s", (_name, build) => {
  it('flies as the same typed stage exit does', () => {
    const own = apogee(build, { own: OWN });
    expect(own).not.toBe(apogee(build));
    expect(own).toBe(apogee(build, { stageExit: OWN }));
  });

  it("gives way to the stage's typed exit", () => {
    expect(apogee(build, { own: OWN, stageExit: 0.008 })).toBe(apogee(build, { stageExit: 0.008 }));
  });

  it('is held to the motor diameter', () => {
    const diameter = SIMPLE.setup.motors[0]!.motor.diameter;
    expect(apogee(build, { own: diameter * 4 })).toBe(apogee(build, { own: diameter }));
  });
});

describe("a motor's own nozzle exit on astra's MMRocket model", () => {
  const build: Build = (t) => astraBackend.build(t);
  it('flies there too', () => {
    expect(apogee(build, { own: OWN, model: 'mmrocket' })).toBe(apogee(build, { stageExit: OWN, model: 'mmrocket' }));
  });
});
