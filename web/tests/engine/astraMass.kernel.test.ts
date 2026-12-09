// astra's componentMasses against the real OpenRocket kernel, scenario by scenario: or-js always, or-wasm too with
// CONTRACT_WASM=1 (WASM-GC under Node, as tests/contract does). astra follows the Java source's operation order, so
// both must agree to rounding (1e-12 relative); the TeaVM JavaScript build differs from that order in a few places.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AstraDesign } from '../../src/engine/vendor/astra/design';
import type { AstraKernel } from '../../src/engine/vendor/astra/kernel';
import { astraDesignOn, sharedAstraKernel } from '../testing/astraKernel';
import { engine } from '../../src/engine/backend';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { EngineDesign } from '../../src/engine/contract';
import type { ComponentMass, ComponentNode, MotorSpec, RocketTree } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

let kernel: AstraKernel;
beforeAll(async () => {
  kernel = await sharedAstraKernel();
});
const buildAstraDesign = (tree: RocketTree): AstraDesign => astraDesignOn(kernel, tree);

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenarios: Scenario[] = readdirSync(scenarioDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')) as Scenario);

function setUp<D extends EngineDesign | AstraDesign>(design: D, s: Scenario): D {
  for (const { mountId, motor, ignition } of s.setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of s.setup.groundedStages) design.setStageActiveById(id, false);
  return design;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundles are untyped */
/** tests/contract's loadWasmEngine: the committed WASM-GC build, loaded from bytes. */
async function loadWasmEngine(): Promise<any> {
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  const dir = fileURLToPath(new URL('../../public/engine/', import.meta.url));
  if (!g.TeaVM?.wasmGC) (0, eval)(readFileSync(join(dir, 'openrocket-engine.wasm-runtime.js'), 'utf8'));
  // Bytes, not a path: given a path, the runtime never closes the file handle.
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const TARGETS: { id: string; load: () => Promise<unknown> }[] = [
  { id: 'or-js', load: loadEngine },
  ...(process.env.CONTRACT_WASM === '1' ? [{ id: 'or-wasm', load: loadWasmEngine }] : []),
];

const REL = 1e-12;
const ABS = 1e-15;

/** The largest relative difference seen over every compared figure, for the summary test. */
let worst = { rel: 0, where: '' };

/** The running target's band: 0 (bit-exact) on or-wasm, which keeps the Java source's order; REL on or-js. */
let band = REL;

function close(scenario: string, row: number, field: string, want: number, got: number): string | null {
  if (band === 0 && !Object.is(want, got))
    return `row ${row} ${field}: OpenRocket ${want}, astra ${got} (not bit-identical)`;
  const diff = Math.abs(want - got);
  const scale = Math.max(Math.abs(want), Math.abs(got));
  const rel = scale > 0 ? diff / scale : 0;
  if (scale > ABS && rel > worst.rel) worst = { rel, where: `${scenario} row ${row} ${field}` };
  if (diff <= ABS || rel <= REL) return null;
  return `row ${row} ${field}: OpenRocket ${want}, astra ${got} (rel ${rel.toExponential(2)})`;
}

function compare(scenario: string, want: ComponentMass[], got: ComponentMass[]): string[] {
  const out: string[] = [];
  if (want.length !== got.length) out.push(`row count: OpenRocket ${want.length}, astra ${got.length}`);
  const n = Math.min(want.length, got.length);
  for (let i = 0; i < n; i++) {
    const w = want[i]!;
    const g = got[i]!;
    if (w.name !== g.name)
      out.push(`row ${i} name: OpenRocket ${JSON.stringify(w.name)}, astra ${JSON.stringify(g.name)}`);
    for (const field of ['eachMass', 'mass', 'cg'] as const) {
      const d = close(scenario, i, `${w.name} ${field}`, w[field], g[field]);
      if (d) out.push(d);
    }
  }
  return out;
}

afterAll(() => __setEngineForTests(null));

const MOTOR: MotorSpec = {
  designation: 'F10',
  diameter: 0.029,
  length: 0.1,
  times: [0, 0.5, 1],
  thrusts: [0, 20, 0],
  masses: [0.08, 0.06, 0.04],
  cgX: 0.05,
  ejectionDelay: 5,
};

/** Small designs for paths the scenarios leave out; each is built and set up the same way on both engines. */
interface FocusedDesign {
  id: string;
  tree: RocketTree;
  motors?: [string, MotorSpec][];
  grounded?: string[];
  /**
   * Why or-js, alone of the builds, lands on the other side of a discrete choice for this design. astra follows the
   * Java source (and matches or-wasm), so on or-js the test asserts the divergence instead of agreement.
   */
  orJsDiverges?: string;
}

const ELLIPTICAL_FINS: ComponentNode = {
  type: 'ellipticalfinset',
  id: 'fins',
  finCount: 4,
  rootChord: 0.09,
  height: 0.06,
  thickness: 0.004,
  cant: -0.05,
  crossSection: 'rounded',
  tabHeight: 0.008,
  tabLength: 0.07,
  tabOffset: 0.005,
};

const FOCUSED: FocusedDesign[] = [
  {
    id: 'unstaged, conical nose with an open shoulder, automatic tube radius',
    tree: {
      name: 'Plain',
      components: [
        {
          type: 'nosecone',
          id: 'nose',
          shape: 'conical',
          length: 0.12,
          aftRadius: 0.02,
          thickness: 0.0015,
          shoulderLength: 0.03,
          shoulderRadius: 0.019,
          density: 1050,
          children: [{ type: 'masscomponent', id: 'weight', mass: 0.01, position: { method: 'bottom', offset: 0 } }],
        },
        {
          type: 'bodytube',
          id: 'tube',
          length: 0.4,
          outerRadiusAuto: true,
          thickness: 0.0008,
          motorMount: true,
          motorOverhang: 0.01,
          children: [
            {
              type: 'launchlug',
              id: 'lug',
              instanceCount: 2,
              instanceSeparation: 0.1,
              position: { method: 'top', offset: 0.1 },
            },
            {
              type: 'railbutton',
              id: 'button',
              instanceCount: 3,
              instanceSeparation: 0.12,
              screwHeight: 0.004,
              position: { method: 'middle', offset: 0.02 },
            },
            {
              type: 'centeringring',
              id: 'rings',
              instanceCount: 2,
              instanceSeparation: 0.05,
              outerRadiusAuto: true,
              innerRadius: 0.008,
            },
            {
              type: 'bulkhead',
              id: 'bulk',
              instanceCount: 2,
              instanceSeparation: 0.01,
              position: { method: 'top', offset: 0.02 },
            },
            {
              type: 'engineblock',
              id: 'block',
              outerRadiusAuto: true,
              thickness: 0.003,
              position: { method: 'bottom', offset: -0.1 },
            },
            {
              type: 'parachute',
              id: 'chute',
              radiusAuto: true,
              radius: 0.012,
              length: 0.04,
              lineLengthAuto: true,
              diameter: 0.45,
              position: { method: 'middle', offset: 0 },
            },
            {
              type: 'shockcord',
              id: 'cord',
              cordLength: 0.9,
              radius: 0.006,
              position: { method: 'absolute', offset: 0.2 },
            },
            {
              type: 'trapezoidfinset',
              id: 'fins',
              finCount: 4,
              rootChord: 0.08,
              tipChord: 0.03,
              sweep: 0.04,
              height: 0.05,
              cant: 0.03,
              crossSection: 'airfoil',
              tabHeight: 0.01,
              tabLength: 0.05,
              tabOffsetMethod: 'top',
              tabOffset: 0.01,
              filletRadius: 0.004,
              filletDensity: 1100,
              position: { method: 'bottom', offset: -0.01 },
            },
          ],
        },
      ],
    },
    motors: [['tube', MOTOR]],
  },
  {
    id: 'nose shapes, filled and flipped, behind each other',
    tree: {
      components: [
        {
          type: 'stage',
          id: 's1',
          name: 'Top',
          children: [
            { type: 'nosecone', id: 'n1', shape: 'ellipsoid', length: 0.1, aftRadius: 0.03, filled: true },
            { type: 'bodytube', id: 't1', length: 0.1, outerRadius: 0.03, thickness: 0.001 },
            {
              type: 'nosecone',
              id: 'n2',
              shape: 'power',
              shapeParameter: 0.3,
              length: 0.08,
              aftRadiusAuto: true,
              flipped: true,
              shoulderLength: 0.02,
              shoulderRadius: 0.025,
              shoulderThickness: 0.002,
              shoulderCapped: true,
            },
          ],
        },
        {
          type: 'stage',
          id: 's2',
          name: 'Middle',
          children: [
            {
              type: 'nosecone',
              id: 'n3',
              shape: 'parabolic',
              shapeParameter: 0.5,
              length: 0.09,
              aftRadius: 0.028,
              thickness: 0.003,
            },
            { type: 'bodytube', id: 't2', length: 0.2, outerRadiusAuto: true, thickness: 0.001 },
            {
              type: 'nosecone',
              id: 'n4',
              shape: 'haack',
              shapeParameter: 0.333,
              length: 0.07,
              aftRadius: 0.028,
              flipped: true,
            },
          ],
        },
        {
          type: 'stage',
          id: 's3',
          name: 'Bottom',
          children: [
            {
              type: 'bodytube',
              id: 't3',
              length: 0.25,
              outerRadius: 0.028,
              thickness: 0.002,
              children: [
                {
                  type: 'innertube',
                  id: 'mmt',
                  length: 0.12,
                  outerRadius: 0.015,
                  thickness: 0.001,
                  motorMount: true,
                  cluster: '4-ring',
                },
                {
                  type: 'centeringring',
                  id: 'cr',
                  outerRadiusAuto: true,
                  innerRadiusAuto: true,
                  position: { method: 'bottom', offset: -0.02 },
                },
                {
                  type: 'tubecoupler',
                  id: 'tc',
                  length: 0.05,
                  thickness: 0.0015,
                  position: { method: 'after', offset: 0 },
                },
              ],
            },
          ],
        },
      ],
    },
    motors: [['mmt', MOTOR]],
    grounded: ['s3'],
  },
  {
    id: 'overrides on parts, subtrees and a stage',
    tree: {
      name: 'Overrides',
      components: [
        {
          type: 'stage',
          id: 'top',
          name: 'Top',
          overrideCGX: 0.25,
          overrideSubcomponentsCG: true,
          children: [
            { type: 'nosecone', id: 'nose', length: 0.15, aftRadius: 0.025, overrideMass: 0.05, overrideCGX: 0.1 },
            {
              type: 'bodytube',
              id: 'tube',
              length: 0.3,
              outerRadius: 0.025,
              thickness: 0.001,
              overrideMass: 0.2,
              overrideSubcomponentsMass: true,
              children: [
                {
                  type: 'tubecoupler',
                  id: 'coupler',
                  length: 0.08,
                  outerRadiusAuto: true,
                  thickness: 0.001,
                  overrideMass: 0.03,
                  overrideSubcomponentsMass: true,
                  overrideCGX: 0.01,
                  overrideSubcomponentsCG: true,
                  children: [{ type: 'masscomponent', id: 'payload', mass: 0.1, length: 0.03 }],
                },
              ],
            },
          ],
        },
        {
          type: 'stage',
          id: 'bottom',
          name: 'Bottom',
          overrideMass: 0.4,
          overrideSubcomponentsMass: true,
          children: [
            {
              type: 'bodytube',
              id: 'booster',
              length: 0.3,
              outerRadius: 0.025,
              thickness: 0.001,
              motorMount: true,
              children: [{ type: 'trapezoidfinset', id: 'fins', finCount: 1, rotation: 1.2 }],
            },
          ],
        },
      ],
    },
    motors: [
      ['booster', MOTOR],
      ['tube', MOTOR],
    ],
  },
  {
    id: 'elliptical fins with a tab and cant, alone',
    tree: {
      components: [
        {
          type: 'bodytube',
          id: 'tube',
          length: 0.3,
          outerRadius: 0.02,
          thickness: 0.001,
          children: [{ ...ELLIPTICAL_FINS, position: { method: 'bottom', offset: -0.0137 } }],
        },
      ],
    },
  },
  {
    id: 'canted elliptical fins whose root sits on a division boundary',
    tree: {
      components: [
        {
          type: 'bodytube',
          id: 'tube',
          length: 0.3,
          outerRadius: 0.02,
          thickness: 0.001,
          children: [{ ...ELLIPTICAL_FINS, position: { method: 'bottom', offset: -0.02 } }],
        },
      ],
    },
    orJsDiverges:
      'BOTTOM places the fins at -0.02 + (0.3 - 0.09) = 0.19 in Java, but or-js evaluates (-0.02 + 0.3) - 0.09 = ' +
      '0.18999999999999997. The canted root is cut into ceil(((x + 0.09) - x) / 0.0025) slices: 36 at 0.19, 37 at ' +
      'the or-js position, which moves the fin mass by about 1e-5 relative.',
  },
  {
    id: 'freeform fins clamped to the body: off-origin first point, sunken interior, lifted last point',
    tree: {
      components: [
        { type: 'nosecone', id: 'nose', shape: 'ogive', length: 0.2, aftRadius: 0.03, thickness: 0.002 },
        {
          type: 'bodytube',
          id: 'tube',
          length: 0.4,
          outerRadius: 0.03,
          thickness: 0.001,
          children: [
            {
              type: 'freeformfinset',
              id: 'top',
              finCount: 3,
              thickness: 0.003,
              points: [
                [0.01, 0.002],
                [0.03, -0.004],
                [0.06, 0.05],
                [0.1, 0.05],
                [0.12, 0.01],
              ],
              position: { method: 'top', offset: 0.05 },
            },
            {
              type: 'freeformfinset',
              id: 'bottom',
              finCount: 2,
              cant: 0.02,
              points: [
                [0, 0],
                [0.04, 0.03],
                [0.08, 0.035],
                [0.09, 0],
              ],
              position: { method: 'bottom', offset: 0 },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'freeform fin on a nose cone, placed by its middle',
    tree: {
      components: [
        {
          type: 'nosecone',
          id: 'nose',
          shape: 'haack',
          length: 0.25,
          aftRadius: 0.035,
          children: [
            {
              type: 'freeformfinset',
              id: 'canopy',
              finCount: 1,
              rotation: 1.5707963267948966,
              points: [
                [0, 0],
                [0.03, 0.02],
                [0.09, 0.02],
                [0.11, 0],
              ],
              position: { method: 'middle', offset: 0.03 },
            },
          ],
        },
        { type: 'bodytube', id: 'tube', length: 0.3, outerRadius: 0.035, thickness: 0.001 },
      ],
    },
  },
  {
    id: 'tube fins: automatic radius, fewer than three, explicit radius, tube wall',
    tree: {
      components: [
        {
          type: 'stage',
          id: 'stage',
          children: [
            { type: 'nosecone', id: 'nose', length: 0.12, aftRadius: 0.02 },
            {
              type: 'bodytube',
              id: 't1',
              length: 0.3,
              outerRadius: 0.02,
              thickness: 0.0007,
              children: [
                { type: 'tubefinset', id: 'six', finCount: 6, length: 0.08, outerRadiusAuto: true, thickness: 0.0005 },
                { type: 'tubefinset', id: 'two', finCount: 2, length: 0.05, position: { method: 'top', offset: 0.05 } },
              ],
            },
            {
              type: 'bodytube',
              id: 't2',
              length: 0.2,
              outerRadiusAuto: true,
              thickness: 0.0007,
              children: [
                {
                  type: 'tubefinset',
                  id: 'four',
                  finCount: 4,
                  length: 0.06,
                  outerRadius: 0.012,
                  thickness: 0.001,
                  rotation: 0.3,
                  position: { method: 'middle', offset: 0.01 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'pods off the axis with a motor in each, and a pod on the axis',
    tree: {
      components: [
        {
          type: 'stage',
          id: 'stage',
          name: 'Core',
          children: [
            { type: 'nosecone', id: 'nose', length: 0.15, aftRadius: 0.025 },
            {
              type: 'bodytube',
              id: 'tube',
              length: 0.5,
              outerRadius: 0.025,
              thickness: 0.001,
              children: [
                {
                  type: 'podset',
                  id: 'pods',
                  name: 'Side pods',
                  instanceCount: 3,
                  radiusMethod: 'free',
                  radiusOffset: 0.06,
                  angleOffset: 0.4,
                  position: { method: 'bottom', offset: -0.05 },
                  children: [
                    { type: 'nosecone', id: 'pn', shape: 'conical', length: 0.05, aftRadius: 0.012 },
                    {
                      type: 'bodytube',
                      id: 'pt',
                      length: 0.15,
                      outerRadiusAuto: true,
                      thickness: 0.0008,
                      children: [
                        {
                          type: 'innertube',
                          id: 'podMount',
                          length: 0.11,
                          outerRadius: 0.0095,
                          thickness: 0.0005,
                          motorMount: true,
                        },
                        { type: 'centeringring', id: 'pcr', outerRadiusAuto: true, innerRadiusAuto: true },
                        {
                          type: 'trapezoidfinset',
                          id: 'podFins',
                          finCount: 2,
                          rootChord: 0.04,
                          tipChord: 0.02,
                          height: 0.02,
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'podset',
                  id: 'axial',
                  name: 'Axial pod',
                  instanceCount: 1,
                  radiusMethod: 'coaxial',
                  position: { method: 'top', offset: 0.1 },
                  children: [{ type: 'bodytube', id: 'at', length: 0.1, outerRadiusAuto: true, thickness: 0.001 }],
                },
                { type: 'innertube', id: 'mmt', length: 0.1, outerRadius: 0.015, thickness: 0.001, motorMount: true },
              ],
            },
          ],
        },
      ],
    },
    motors: [
      ['podMount', MOTOR],
      ['mmt', { ...MOTOR, designation: 'G20', length: 0.12, cgX: 0.06, masses: [0.12, 0.09, 0.06] }],
    ],
  },
  {
    id: 'a parallel booster set with its own motor',
    tree: {
      components: [
        {
          type: 'stage',
          id: 'core',
          name: 'Core',
          children: [
            { type: 'nosecone', id: 'nose', length: 0.2, aftRadius: 0.03 },
            {
              type: 'bodytube',
              id: 'tube',
              length: 0.6,
              outerRadius: 0.03,
              thickness: 0.001,
              motorMount: true,
              children: [
                {
                  type: 'parallelstage',
                  id: 'boosters',
                  instanceCount: 2,
                  radiusOffset: 0.005,
                  angleOffset: 0.2,
                  position: { method: 'bottom', offset: 0.02 },
                  children: [
                    { type: 'nosecone', id: 'bn', shape: 'ogive', length: 0.08, aftRadius: 0.02 },
                    {
                      type: 'bodytube',
                      id: 'bt',
                      length: 0.3,
                      outerRadiusAuto: true,
                      thickness: 0.001,
                      children: [
                        {
                          type: 'innertube',
                          id: 'boosterMount',
                          length: 0.1,
                          outerRadius: 0.0145,
                          thickness: 0.0005,
                          motorMount: true,
                        },
                        {
                          type: 'engineblock',
                          id: 'beb',
                          outerRadiusAuto: true,
                          thickness: 0.002,
                          position: { method: 'bottom', offset: -0.1 },
                        },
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
    motors: [
      ['tube', { ...MOTOR, designation: 'H100', diameter: 0.054, length: 0.2, cgX: 0.1, masses: [0.3, 0.2, 0.15] }],
      ['boosterMount', MOTOR],
    ],
  },
  {
    id: 'the same booster set grounded',
    tree: {
      components: [
        {
          type: 'stage',
          id: 'core',
          children: [
            { type: 'nosecone', id: 'nose', length: 0.2, aftRadius: 0.03 },
            {
              type: 'bodytube',
              id: 'tube',
              length: 0.6,
              outerRadius: 0.03,
              thickness: 0.001,
              children: [
                {
                  type: 'parallelstage',
                  id: 'boosters',
                  instanceCount: 3,
                  children: [
                    { type: 'nosecone', id: 'bn', length: 0.08, aftRadius: 0.02 },
                    {
                      type: 'bodytube',
                      id: 'bt',
                      length: 0.3,
                      outerRadius: 0.02,
                      thickness: 0.001,
                      children: [
                        { type: 'innertube', id: 'boosterMount', length: 0.1, outerRadius: 0.0145, motorMount: true },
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
    motors: [['boosterMount', MOTOR]],
    grounded: ['boosters'],
  },
  {
    id: 'a streamer with an automatic packed radius, placed by its bottom',
    tree: {
      components: [
        { type: 'nosecone', id: 'nose', length: 0.1, aftRadius: 0.019 },
        {
          type: 'bodytube',
          id: 'tube',
          length: 0.3,
          outerRadius: 0.019,
          thickness: 0.0005,
          children: [
            {
              type: 'streamer',
              id: 'streamer',
              radiusAuto: true,
              radius: 0.008,
              length: 0.03,
              stripLength: 1.2,
              stripWidth: 0.04,
              surfaceDensity: 0.05,
              position: { method: 'bottom', offset: -0.05 },
            },
            { type: 'streamer', id: 'plain', position: { method: 'top', offset: 0.02 } },
          ],
        },
      ],
    },
  },
];

describe.each(TARGETS)('on $id', (target) => {
  beforeAll(async () => {
    __setEngineForTests((await target.load()) as Parameters<typeof __setEngineForTests>[0]);
    worst = { rel: 0, where: '' };
    band = target.id === 'or-wasm' ? 0 : REL;
  });

  describe('astra componentMasses against the OpenRocket kernel', () => {
    it.each(scenarios.map((s) => [s.id, s] as const))('%s', (_id, s) => {
      const backend = engine();
      backend.reset();
      const want = setUp(backend.build(s.tree), s).componentMasses();
      const got = setUp(buildAstraDesign(s.tree), s).componentMasses();
      const diffs = compare(s.id, want, got);
      expect(diffs.slice(0, 8), `${diffs.length} difference(s) from OpenRocket`).toEqual([]);
    });

    it('agrees to rounding (largest relative difference)', () => {
      expect(worst.rel, worst.where).toBeLessThanOrEqual(REL);
    });
  });

  describe('astra componentMasses with each stage grounded in turn', () => {
    const staged = scenarios.filter((s) => s.tree.components.length > 1);

    it.each(staged.map((s) => [s.id, s] as const))('%s', (_id, s) => {
      for (const stage of s.tree.components) {
        const grounded: Scenario = { ...s, setup: { ...s.setup, groundedStages: [stage.id!] } };
        const backend = engine();
        backend.reset();
        const want = setUp(backend.build(s.tree), grounded).componentMasses();
        const got = setUp(buildAstraDesign(s.tree), grounded).componentMasses();
        const diffs = compare(`${s.id} without ${stage.name}`, want, got);
        expect(diffs.slice(0, 8), `${stage.name} grounded: ${diffs.length} difference(s)`).toEqual([]);
      }
    });
  });

  describe('astra componentMasses on focused designs', () => {
    it.each(FOCUSED.map((d) => [d.id, d] as const))('%s', (_id, d) => {
      const s: Scenario = {
        ...scenarios[0]!,
        id: d.id,
        tree: d.tree,
        setup: {
          motors: (d.motors ?? []).map(([mountId, motor]) => ({ mountId, motor })),
          groundedStages: d.grounded ?? [],
        },
      };
      const backend = engine();
      backend.reset();
      const or = setUp(backend.build(s.tree), s);
      const astra = setUp(buildAstraDesign(s.tree), s);
      const diffs = compare(d.id, or.componentMasses(), astra.componentMasses());
      if (d.orJsDiverges !== undefined && target.id === 'or-js') {
        expect(diffs.length, d.orJsDiverges).toBeGreaterThan(0);
        return;
      }
      expect(diffs.slice(0, 8), `${diffs.length} difference(s) from OpenRocket`).toEqual([]);
      // A second read sees what the first settled, on both engines.
      const again = compare(d.id, or.componentMasses(), astra.componentMasses());
      expect(again.slice(0, 8), `${again.length} difference(s) on the second read`).toEqual([]);
    });

    it('refuses a self-crossing freeform outline, as OpenRocket does', () => {
      const tree: RocketTree = {
        components: [
          {
            type: 'bodytube',
            id: 't',
            children: [
              {
                type: 'freeformfinset',
                id: 'bow',
                points: [
                  [0, 0],
                  [0.05, 0.04],
                  [0.05, 0],
                  [0, 0.04],
                  [0.06, 0],
                ],
              },
            ],
          },
        ],
      };
      const backend = engine();
      backend.reset();
      expect(() => backend.build(tree)).toThrow(/crosses or touches itself/);
      expect(() => buildAstraDesign(tree)).toThrow(/crosses or touches itself/);
    });
  });

  describe('astra componentMasses, repeated reads', () => {
    it('a second read of the same design matches a second OpenRocket read', () => {
      for (const s of scenarios) {
        const backend = engine();
        backend.reset();
        const or = setUp(backend.build(s.tree), s);
        const astra = setUp(buildAstraDesign(s.tree), s);
        or.componentMasses();
        astra.componentMasses();
        const diffs = compare(s.id, or.componentMasses(), astra.componentMasses());
        expect(diffs.slice(0, 8), `${s.id}: ${diffs.length} difference(s) on the second read`).toEqual([]);
      }
    });
  });
});
