// A motor's published nozzle exit (MotorSpec.publishedNozzleExit): astra flies it only on the MMRocket model, and only
// when the stage leaves its own nozzle exit diameter blank. On OpenRocket's model a blank still flies as no nozzle,
// as desktop does, so those flights stay bit-identical.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../src/engine/astra/kernel';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import type { EngineDesign } from '../../src/engine/contract';
import type { AeroModelId, MotorSpec, RocketTree } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const SIMPLE = JSON.parse(readFileSync(join(scenarioDir, 'dual-parachute-deployment.json'), 'utf8')) as Scenario;
const kernelBytes = astraKernelBytes();

beforeAll(async () => {
  __setAstraKernelForTests(await loadKernel(kernelBytes));
});

const PUBLISHED = 0.012;

const withStageNozzle = (tree: RocketTree, exit: number): RocketTree => ({
  ...tree,
  components: tree.components.map((s) => (s.type === 'stage' ? { ...s, nozzleExitDiameter: exit } : s)),
});

const withStageOff = (tree: RocketTree): RocketTree => ({
  ...tree,
  components: tree.components.map((s) => (s.type === 'stage' ? { ...s, nozzleOff: true } : s)),
});

function design(
  opts: {
    published?: number;
    own?: number;
    throat?: number;
    stageExit?: number;
    off?: boolean;
    model?: AeroModelId;
  } = {},
): EngineDesign {
  astraBackend.setAeroModelDefault(opts.model ?? 'openrocket');
  const typed = opts.stageExit === undefined ? SIMPLE.tree : withStageNozzle(SIMPLE.tree, opts.stageExit);
  const tree = opts.off ? withStageOff(typed) : typed;
  const d = astraBackend.build(tree);
  for (const { mountId, motor, ignition } of SIMPLE.setup.motors) {
    const spec: MotorSpec = {
      ...motor,
      ...(opts.published === undefined ? {} : { publishedNozzleExit: opts.published }),
      ...(opts.own === undefined ? {} : { nozzleExitDiameter: opts.own }),
      ...(opts.throat === undefined ? {} : { publishedNozzleThroat: opts.throat }),
    };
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

// mmrocket-sim's "nozzle effects off" (a stage exit of 0 in its files, `nozzleOff` here): only the MMRocket model reads it.
describe('a stage marked nozzle off on astra', () => {
  it('flies no nozzle on the MMRocket model, whatever exit a motor has', () => {
    const bare = apogee(design({ model: 'mmrocket' }));
    expect(apogee(design({ model: 'mmrocket', off: true, published: PUBLISHED }))).toBe(bare);
    expect(apogee(design({ model: 'mmrocket', off: true, own: PUBLISHED }))).toBe(bare);
    expect(apogee(design({ model: 'mmrocket', published: PUBLISHED }))).not.toBe(bare);
  });

  it("gives way to the stage's typed exit", () => {
    const typed = apogee(design({ model: 'mmrocket', stageExit: 0.008 }));
    expect(apogee(design({ model: 'mmrocket', stageExit: 0.008, off: true }))).toBe(typed);
  });

  it("is ignored on OpenRocket's model: a motor's own exit still flies, as desktop's does", () => {
    const own = apogee(design({ own: PUBLISHED }));
    expect(apogee(design({ own: PUBLISHED, off: true }))).toBe(own);
    expect(own).not.toBe(apogee(design()));
  });

  it("follows a flight's model, set after the motor", () => {
    const d = design({ own: PUBLISHED, off: true });
    expect(apogee(d, 'mmrocket')).toBe(apogee(design({ model: 'mmrocket' })));
    expect(apogee(d, 'openrocket')).toBe(apogee(design({ own: PUBLISHED })));
  });
});

// mmrocket-sim's tail-off (v0.265): with a throat, the pressure thrust and the base relief fade as the curve's thrust
// falls below the nozzle's separation thrust.
describe('a published nozzle throat on astra', () => {
  const THROAT = 0.004;

  it("is ignored on OpenRocket's model: the flight is bit-identical", () => {
    expect(apogee(design({ published: PUBLISHED, throat: THROAT }))).toBe(apogee(design()));
  });

  it('fades the flight on the MMRocket model, under a published or a typed exit', () => {
    const published = apogee(design({ model: 'mmrocket', published: PUBLISHED }));
    expect(apogee(design({ model: 'mmrocket', published: PUBLISHED, throat: THROAT }))).not.toBe(published);
    const typed = apogee(design({ model: 'mmrocket', stageExit: PUBLISHED }));
    expect(apogee(design({ model: 'mmrocket', stageExit: PUBLISHED, throat: THROAT }))).not.toBe(typed);
  });

  it('does nothing without an exit', () => {
    expect(apogee(design({ model: 'mmrocket', throat: THROAT }))).toBe(apogee(design({ model: 'mmrocket' })));
  });

  it("follows a flight's model, set after the motor", () => {
    const faded = apogee(design({ model: 'mmrocket', published: PUBLISHED, throat: THROAT }));
    const d = design({ published: PUBLISHED, throat: THROAT });
    expect(apogee(d, 'mmrocket')).toBe(faded);
    expect(apogee(d, 'openrocket')).toBe(apogee(design()));
  });
});
