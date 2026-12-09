// astra's motors (kernel/src/sim/motor/) against what OpenRocket shows of them without a flight: or-js always and
// or-wasm with CONTRACT_WASM=1. At launch the kernel's rocket (the structure plus the motors at motor time 0, added as
// the simulation adds them) must carry staticInfo's mass and CG, and each placement's cluster must make
// componentMasses' motor rows; both are held to the bit on or-wasm and to 1e-12 relative on or-js, as the mass model
// is. The inertias are the simulation's (RigidBody.add, body by body), which staticInfo's one calculation over every
// body matches on these designs to a band; on some designs it does not, by percents, and the kernel's goldens hold
// them to a flight's launch row instead (engine-astra/kernel/tests/java_goldens.rs). What only a flight shows (thrust
// and mass over the burn, the ignition chain) is checked here for consistency with the curves and in the kernel's own
// tests, and against OpenRocket once the integrator flies.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign, type AstraDesign, type MotorState } from '../../src/engine/vendor/astra/design';
import { loadKernel, type AstraKernel } from '../../src/engine/vendor/astra/kernel';
import { engine } from '../../src/engine/backend';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { EngineDesign } from '../../src/engine/contract';
import { PLUGGED_DELAY, type MotorSpec, type RocketTree } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenarios: Scenario[] = readdirSync(scenarioDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')) as Scenario);

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundles are untyped */
/** tests/contract's loadWasmEngine: the committed WASM-GC build, loaded from bytes. */
async function loadWasmEngine(): Promise<any> {
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  const dir = fileURLToPath(new URL('../../public/engine/', import.meta.url));
  if (!g.TeaVM?.wasmGC) (0, eval)(readFileSync(join(dir, 'openrocket-engine.wasm-runtime.js'), 'utf8'));
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** rel 0 means bit-exact: the WASM build follows the Java source's order, as astra does. */
const TARGETS: { id: string; load: () => Promise<unknown>; rel: number }[] = [
  { id: 'or-js', load: loadEngine, rel: 1e-12 },
  ...(process.env.CONTRACT_WASM === '1' ? [{ id: 'or-wasm', load: loadWasmEngine, rel: 0 }] : []),
];

/** The inertias' band against staticInfo's on these designs, where its one calculation matches the simulation's. */
const INERTIA_REL = 1e-14;

const kernelBytes = astraKernelBytes();
let kernel: AstraKernel;

type Setup = Scenario['setup'];

function setUp<D extends EngineDesign | AstraDesign>(design: D, setup: Setup): D {
  for (const { mountId, motor, ignition } of setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of setup.groundedStages) design.setStageActiveById(id, false);
  return design;
}

function differs(want: number, got: number, rel: number): string | null {
  if (rel === 0) return Object.is(want, got) ? null : `OpenRocket ${want}, astra ${got} (not bit-identical)`;
  const diff = Math.abs(want - got);
  if (diff <= 1e-15 || diff / Math.max(Math.abs(want), Math.abs(got)) <= rel) return null;
  return `OpenRocket ${want}, astra ${got}`;
}

const relative = (a: number, b: number): number => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));

/** A weighted point: OpenRocket's Coordinate. */
interface Coord {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Coordinate.average: the weighted mean of two points, the plain mean when their weights sum to nothing. */
function average(a: Coord, b: Coord): Coord {
  const w = a.w + b.w;
  if (Math.abs(w) < 1e-8 ** 2) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, w: 0 };
  return { x: (a.x * a.w + b.x * b.w) / w, y: (a.y * a.w + b.y * b.w) / w, z: (a.z * a.w + b.z * b.w) / w, w };
}

/** CMAnalysisEntry's motor rows: per designation, the first motor's mass and the running average of its clusters. */
function motorRows(state: MotorState): Map<string, { eachMass: number; cm: Coord }> {
  const rows = new Map<string, { eachMass: number; cm: Coord }>();
  for (const p of state.placements) {
    const motor = state.motors[p.motor]!;
    const cm: Coord = { x: p.x, y: p.y, z: p.z, w: p.mass };
    const row = rows.get(motor.designation);
    if (row === undefined) rows.set(motor.designation, { eachMass: motor.eachMass, cm });
    else row.cm = average(row.cm, cm);
  }
  return rows;
}

const MOTOR: MotorSpec = {
  designation: 'F10',
  diameter: 0.029,
  length: 0.1,
  times: [0, 0.25, 0.5, 1],
  thrusts: [0, 25, 20, 0],
  masses: [0.08, 0.07, 0.06, 0.04],
  cgX: 0.05,
  ejectionDelay: 5,
};

/** Clusters, pods and boosters off the axis, and stages with every ignition rule. */
const FOCUSED: { id: string; tree: RocketTree; setup: Setup }[] = [
  {
    id: 'a three-ring cluster and a pod set',
    tree: {
      components: [
        {
          type: 'stage',
          id: 'core',
          children: [
            { type: 'nosecone', id: 'nose', length: 0.15, aftRadius: 0.05 },
            {
              type: 'bodytube',
              id: 'tube',
              length: 0.6,
              outerRadius: 0.05,
              thickness: 0.001,
              children: [
                {
                  type: 'innertube',
                  id: 'ring',
                  cluster: '3-ring',
                  clusterScale: 1.2,
                  clusterRotation: 0.3,
                  length: 0.1,
                  outerRadius: 0.0145,
                  thickness: 0.0005,
                  motorMount: true,
                  position: { method: 'bottom', offset: 0 },
                },
                {
                  type: 'podset',
                  id: 'pods',
                  instanceCount: 3,
                  radiusMethod: 'free',
                  radiusOffset: 0.08,
                  angleOffset: 0.5,
                  position: { method: 'top', offset: 0.2 },
                  children: [
                    { type: 'nosecone', id: 'pn', length: 0.05, aftRadius: 0.016 },
                    {
                      type: 'bodytube',
                      id: 'pt',
                      length: 0.15,
                      outerRadius: 0.016,
                      thickness: 0.0008,
                      children: [
                        { type: 'innertube', id: 'podMount', length: 0.1, outerRadius: 0.0145, motorMount: true },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    setup: {
      motors: [
        { mountId: 'ring', motor: MOTOR },
        { mountId: 'podMount', motor: { ...MOTOR, designation: 'G20', ejectionDelay: PLUGGED_DELAY } },
      ],
      groundedStages: [],
    },
  },
  {
    id: 'three stages and boosters: launch, burnout, ejection charge, automatic and never',
    tree: {
      components: [
        {
          type: 'stage',
          id: 'top',
          children: [
            { type: 'nosecone', id: 'nose', length: 0.15, aftRadius: 0.025 },
            { type: 'bodytube', id: 't1', length: 0.4, outerRadius: 0.025, thickness: 0.001, motorMount: true },
          ],
        },
        {
          type: 'stage',
          id: 'middle',
          children: [
            {
              type: 'bodytube',
              id: 't2',
              length: 0.3,
              outerRadius: 0.025,
              thickness: 0.001,
              motorMount: true,
              children: [
                {
                  type: 'parallelstage',
                  id: 'boost',
                  instanceCount: 2,
                  children: [
                    { type: 'nosecone', id: 'bn', length: 0.06, aftRadius: 0.015 },
                    { type: 'bodytube', id: 'bt', length: 0.2, outerRadius: 0.015, thickness: 0.001, motorMount: true },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: 'stage',
          id: 'bottom',
          children: [
            { type: 'bodytube', id: 't3', length: 0.25, outerRadius: 0.025, thickness: 0.001, motorMount: true },
          ],
        },
      ],
    },
    setup: {
      motors: [
        { mountId: 't3', motor: MOTOR, ignition: { event: 'launch', delay: 0.5 } },
        { mountId: 't2', motor: { ...MOTOR, designation: 'E9' }, ignition: { event: 'burnout', delay: 0.25 } },
        { mountId: 'bt', motor: { ...MOTOR, designation: 'D12', length: 0.07, cgX: 0.035 } },
        { mountId: 't1', motor: { ...MOTOR, designation: 'C6' }, ignition: { event: 'ejectioncharge', delay: 0 } },
      ],
      groundedStages: [],
    },
  },
];

/** Every design: the scenarios, then the focused ones. */
const DESIGNS = [
  ...scenarios.map((s) => ({ id: s.id, tree: s.tree, setup: s.setup })),
  ...FOCUSED,
  {
    id: 'the three stages with the bottom grounded and the top never lit',
    tree: FOCUSED[1]!.tree,
    setup: {
      motors: FOCUSED[1]!.setup.motors.map((m) =>
        m.mountId === 't1' ? { ...m, ignition: { event: 'never' as const, delay: 0 } } : m,
      ),
      groundedStages: ['bottom'],
    },
  },
];

/** The largest differences, for the record: the figures held to the bit on or-wasm, and the inertias. */
const worstExact = { rel: 0, where: '' };
const worstInertia = { rel: 0, where: '' };

afterAll(() => __setEngineForTests(null));

describe.each(TARGETS)('astra motors on $id', (target) => {
  beforeAll(async () => {
    __setEngineForTests((await target.load()) as Parameters<typeof __setEngineForTests>[0]);
    kernel = await loadKernel(kernelBytes);
  });
  afterAll(() => {
    console.info(
      `${target.id}: launch mass, CG and motor rows, largest relative difference ${worstExact.rel.toExponential(2)} (${worstExact.where})`,
    );
    console.info(
      `${target.id}: launch inertia, largest relative difference ${worstInertia.rel.toExponential(2)} (${worstInertia.where})`,
    );
    Object.assign(worstExact, { rel: 0, where: '' });
    Object.assign(worstInertia, { rel: 0, where: '' });
  });

  it.each(DESIGNS)('$id: the launch rocket and the motor rows', ({ id, tree, setup }) => {
    const backend = engine();
    backend.reset();
    const or = setUp(backend.build(tree), setup);
    const astra = setUp(buildAstraDesign(tree, { kernel, lengthUnit: () => 'cm' }), setup);
    // Read in the same order on both, as a read can settle an automatic radius.
    const want = or.staticInfo();
    astra.staticInfo();
    const masses = or.componentMasses();
    astra.componentMasses();
    const state = astra.motorState(0);
    const out: string[] = [];
    const check = (what: string, w: number | null, g: number) => {
      const r = w === null ? 0 : relative(w, g);
      if (r > worstExact.rel) Object.assign(worstExact, { rel: r, where: `${id} ${what}` });
      const d = w === null ? `OpenRocket null, astra ${g}` : differs(w, g, target.rel);
      if (d) out.push(`${what}: ${d}`);
    };
    check('mass', want.mass, state.totals.mass);
    check('cg', want.cg, state.totals.x);
    for (const [field, got] of [
      ['rollInertia', state.totals.ixx],
      ['pitchInertia', state.totals.iyy],
    ] as const) {
      const r = relative(want[field]!, got);
      if (r > worstInertia.rel) Object.assign(worstInertia, { rel: r, where: `${id} ${field}` });
      if (r > INERTIA_REL) out.push(`${field}: OpenRocket ${want[field]}, astra ${got} (rel ${r.toExponential(2)})`);
    }
    // componentMasses: the rocket's row first, then the parts, then one row per designation with no key.
    const rows = motorRows(state);
    const orRows = masses.slice(1).filter((m) => m.key === '');
    expect(orRows.map((r) => r.name).sort()).toEqual([...rows.keys()].sort());
    for (const row of orRows) {
      const got = rows.get(row.name)!;
      check(`${row.name} eachMass`, row.eachMass, got.eachMass);
      check(`${row.name} mass`, row.mass, got.cm.w);
      check(`${row.name} cg`, row.cg, got.cm.x);
    }
    expect(out).toEqual([]);
  });
});

describe('astra motor timeline', () => {
  beforeAll(async () => {
    kernel = await loadKernel(kernelBytes);
  });

  it.each(DESIGNS)('$id: burnout and ejection follow each ignition', ({ tree, setup }) => {
    const astra = setUp(buildAstraDesign(tree, { kernel, lengthUnit: () => 'cm' }), setup);
    const specs = new Map(setup.motors.map((m) => [m.mountId, m.motor]));
    const timeline = astra.motorTimeline();
    expect(timeline.length).toBeGreaterThan(0);
    for (const m of timeline) {
      const spec = specs.get(m.mountId)!;
      if (m.ignition === Infinity) {
        expect([m.burnout, m.ejection]).toEqual([Infinity, Infinity]);
        continue;
      }
      // getBurnTime is the curve's last time; a plugged motor never ejects.
      expect(m.burnout).toBe(m.ignition + spec.times.at(-1)!);
      expect(m.ejection).toBe(spec.ejectionDelay >= PLUGGED_DELAY ? Infinity : m.burnout + spec.ejectionDelay);
    }
    // Something lights, and the launch stage's automatic motors light at launch.
    expect(timeline.some((m) => m.ignition === 0 || setup.motors.some((s) => s.ignition?.event === 'launch'))).toBe(
      true,
    );
  });

  it('chains the three stages by their ignition rules', () => {
    const [, design] = FOCUSED;
    const astra = setUp(buildAstraDesign(design!.tree, { kernel, lengthUnit: () => 'cm' }), design!.setup);
    const t = Object.fromEntries(astra.motorTimeline().map((m) => [m.mountId, m]));
    // Launch plus 0.5 s, burning 1 s and ejecting 5 s after.
    expect([t.t3!.ignition, t.t3!.burnout, t.t3!.ejection]).toEqual([0.5, 1.5, 6.5]);
    // A parallel stage is a launch stage while it flies (ParallelStage.isLaunchStage), so automatic is launch.
    expect([t.bt!.ignition, t.bt!.burnout]).toEqual([0, 1]);
    // The boosters hang from the middle stage, so their burnout is the first to light it, 0.25 s later; the bottom
    // stage's comes after it has lit and is ignored.
    expect([t.t2!.ignition, t.t2!.burnout]).toEqual([1.25, 2.25]);
    // The top stage lights on the middle stage's charge.
    expect(t.t1!.ignition).toBe(2.25 + 5);
  });

  it('weighs and pushes with what is burning', () => {
    const [, design] = FOCUSED;
    // The boosters never lit, so the bottom motor burns alone.
    const setup: Setup = {
      ...design!.setup,
      motors: design!.setup.motors.map((m) =>
        m.mountId === 'bt' ? { ...m, ignition: { event: 'never' as const, delay: 0 } } : m,
      ),
    };
    const astra = setUp(buildAstraDesign(design!.tree, { kernel, lengthUnit: () => 'cm' }), setup);
    const before = astra.motorState(0.25);
    const burning = astra.motorState(0.75);
    const after = astra.motorState(1.6);
    // Before ignition nothing pushes and the rocket weighs its launch mass.
    expect(before.totals.thrust).toBe(0);
    expect(before.totals.mass).toBe(astra.motorState(0).totals.mass);
    // 0.25 s into the bottom motor's burn: the curve's second sample, and propellant gone.
    expect(burning.motors.find((m) => m.mountId === 't3')!.thrust).toBe(25);
    expect(burning.totals.thrust).toBe(25);
    expect(burning.totals.mass).toBeLessThan(before.totals.mass);
    expect(burning.totals.jetDamping).toBeGreaterThan(0);
    // Past its burnout and before the middle stage lights, nothing pushes and the bottom motor is empty.
    expect(after.totals.thrust).toBe(0);
    expect(after.motors.find((m) => m.mountId === 't3')!.eachMass).toBe(0.04);
    expect(after.totals.jetDamping).toBe(0);
    // Below standard pressure a nozzle adds thrust; with no nozzle diameter there is nothing to correct.
    expect(astra.motorState(0.75, 80000).totals.thrustCorrection).toBe(0);
  });
});
