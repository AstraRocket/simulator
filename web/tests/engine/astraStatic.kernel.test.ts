// astra's componentInfo and staticInfo (mass, CP and CNa, margins, geometry warnings) against the real OpenRocket
// kernel: or-js always and or-wasm with CONTRACT_WASM=1. Every figure is held to 1e-12 relative of or-js and to the
// bit on or-wasm, as astra follows the Java source's operation order, which the WASM build keeps and the TeaVM
// JavaScript build sometimes does not; the kernel's libm agrees with both builds' Math on every term the static CP
// reaches. Warnings must match exactly.
//
// Reads have side effects in OpenRocket (an automatic radius settles when read), so both engines are read in the
// same order: staticInfo first, then every part's info in tree order.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign, type AstraDesign } from '../../../engine-astra/ts/design';
import { loadKernel, type AstraKernel } from '../../../engine-astra/ts/kernel';
import { engine } from '../../src/engine/backend';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { EngineDesign } from '../../src/engine/contract';
import type { ComponentInfo, ComponentNode, MotorSpec, RocketTree, StaticInfo } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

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
  // Bytes, not a path: given a path, the runtime never closes the file handle.
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** rel 0 means bit-exact: the WASM build follows the Java source's order, as astra does. */
const TARGETS: { id: string; load: () => Promise<unknown>; rel: number }[] = [
  { id: 'or-js', load: loadEngine, rel: 1e-12 },
  ...(process.env.CONTRACT_WASM === '1' ? [{ id: 'or-wasm', load: loadWasmEngine, rel: 0 }] : []),
];

const ABS = 1e-15;

const MASS_FIGURES = [
  'length',
  'lengthAerodynamic',
  'mass',
  'massEmpty',
  'cg',
  'cgEmpty',
  'refDiameter',
  'rollInertia',
  'pitchInertia',
] as const satisfies readonly (keyof StaticInfo)[];

const AERO_FIGURES = [
  'cp',
  'cna',
  'stabilityCalibers',
  'stabilityPercent',
] as const satisfies readonly (keyof StaticInfo)[];

const kernelBytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));
let kernel: AstraKernel;
let unit = 'cm';

/** An astra design on the loaded kernel, reading the unit the test sets on both engines. */
const buildAstra = (tree: RocketTree): AstraDesign => buildAstraDesign(tree, { kernel, lengthUnit: () => unit });

const INFO_FIELDS = [
  'length',
  'mass',
  'sectionMass',
  'cgX',
  'positionX',
  'cordLength',
  'lineLength',
  'cd',
] as const satisfies readonly (keyof ComponentInfo)[];

function setUp<D extends EngineDesign | AstraDesign>(design: D, s: Scenario): D {
  for (const { mountId, motor, ignition } of s.setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of s.setup.groundedStages) design.setStageActiveById(id, false);
  return design;
}

function nodeIds(nodes: readonly ComponentNode[]): string[] {
  return nodes.flatMap((n) => [...(n.id === undefined ? [] : [n.id]), ...nodeIds(n.children ?? [])]);
}

/** null where the facade wrote JSON null (a non-finite figure), absent where it wrote nothing. */
type Figure = number | null | undefined;

function differs(want: Figure, got: Figure, rel: number): string | null {
  if (want === undefined || want === null || got === undefined || got === null) {
    return want === got ? null : `OpenRocket ${want}, astra ${got}`;
  }
  if (rel === 0) return Object.is(want, got) ? null : `OpenRocket ${want}, astra ${got} (not bit-identical)`;
  const diff = Math.abs(want - got);
  const scale = Math.max(Math.abs(want), Math.abs(got));
  if (diff <= ABS || diff / scale <= rel) return null;
  return `OpenRocket ${want}, astra ${got} (rel ${(diff / scale).toExponential(2)})`;
}

/** The largest relative difference seen in the aerodynamic figures, per target, for the report. */
const worstAero = { rel: 0, where: '' };
const worstSweep = { rel: 0, where: '' };

/** The kernel across Mach and angle against OpenRocket's sweep. */
const SWEEP_REL = 1e-12;

function compareStatic(want: StaticInfo, got: StaticInfo, rel: number, where: string): string[] {
  const out: string[] = [];
  for (const field of MASS_FIGURES) {
    const d = differs(want[field], got[field], rel);
    if (d) out.push(`staticInfo.${field}: ${d}`);
  }
  for (const field of AERO_FIGURES) {
    const w = want[field];
    const g = got[field];
    if (typeof w === 'number' && typeof g === 'number' && w !== g) {
      const r = Math.abs(w - g) / Math.max(Math.abs(w), Math.abs(g));
      if (r > worstAero.rel) Object.assign(worstAero, { rel: r, where: `${where} ${field}` });
    }
    const d = differs(w, g, rel);
    if (d) out.push(`staticInfo.${field}: ${d}`);
  }
  if (want.warnings !== got.warnings)
    out.push(`staticInfo.warnings: OpenRocket ${want.warnings}, astra ${got.warnings}`);
  if (JSON.stringify(want.warningTexts) !== JSON.stringify(got.warningTexts)) {
    out.push(
      `staticInfo.warningTexts: OpenRocket ${JSON.stringify(want.warningTexts)}, astra ${JSON.stringify(got.warningTexts)}`,
    );
  }
  return out;
}

/** Every difference between the two engines' reads of one design, read in the same order on both. */
function compareReads(or: EngineDesign, astra: AstraDesign, ids: readonly string[], rel: number, where = ''): string[] {
  const out = compareStatic(or.staticInfo(), astra.staticInfo(), rel, where);
  const wantStages = or.stageFigures();
  const gotStages = astra.stageFigures();
  if (wantStages.length !== gotStages.length) {
    out.push(`stageFigures: OpenRocket ${wantStages.length} stages, astra ${gotStages.length}`);
  }
  wantStages.forEach((w, i) => {
    for (const field of ['mass', 'stackCg'] as const) {
      const d = differs(w[field], gotStages[i]?.[field], rel);
      if (d) out.push(`stageFigures[${i}].${field}: ${d}`);
    }
  });
  for (const id of ids) {
    const w = or.componentInfo(id);
    const g = astra.componentInfo(id);
    for (const field of INFO_FIELDS) {
      const d = differs(w[field], g[field], rel);
      if (d) out.push(`componentInfo(${id}).${field}: ${d}`);
    }
  }
  return out;
}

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

interface FocusedDesign {
  id: string;
  tree: RocketTree;
  motors?: [string, MotorSpec][];
  grounded?: string[];
}

const transitionStage = (shape: string, extra: Record<string, unknown>): ComponentNode => ({
  type: 'stage',
  id: `stage-${shape}`,
  children: [
    { type: 'nosecone', id: `nose-${shape}`, length: 0.12, aftRadius: 0.02 },
    { type: 'bodytube', id: `fore-${shape}`, length: 0.2, outerRadius: 0.02, thickness: 0.001 },
    { type: 'transition', id: `tr-${shape}`, shape, length: 0.08, ...extra },
    {
      type: 'bodytube',
      id: `aft-${shape}`,
      length: 0.3,
      outerRadiusAuto: true,
      thickness: 0.001,
      children: [{ type: 'trapezoidfinset', id: `fins-${shape}`, finCount: 3 }],
    },
  ],
});

/** More stages than a three-stage cap would keep, boosters on one, and a cord sized from the rocket's length. */
const FOUR_STAGES: RocketTree = {
  components: [
    {
      type: 'stage',
      id: 's1',
      children: [
        { type: 'nosecone', id: 'n1', length: 0.15, aftRadius: 0.025 },
        {
          type: 'bodytube',
          id: 't1',
          length: 0.4,
          outerRadius: 0.025,
          thickness: 0.001,
          children: [{ type: 'shockcord', id: 'cord', cordLengthAuto: true }],
        },
      ],
    },
    {
      type: 'stage',
      id: 's2',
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
                { type: 'bodytube', id: 'bt', length: 0.2, outerRadius: 0.015, thickness: 0.001 },
              ],
            },
          ],
        },
      ],
    },
    {
      type: 'stage',
      id: 's3',
      children: [{ type: 'bodytube', id: 't3', length: 0.25, outerRadius: 0.025, thickness: 0.001 }],
    },
    {
      type: 'stage',
      id: 's4',
      children: [
        {
          type: 'bodytube',
          id: 't4',
          length: 0.2,
          outerRadius: 0.025,
          thickness: 0.001,
          motorMount: true,
          children: [{ type: 'trapezoidfinset', id: 'f4' }],
        },
      ],
    },
  ],
};

const FOUR_STAGE_MOTORS: [string, MotorSpec][] = [
  ['t2', MOTOR],
  ['t4', MOTOR],
];

/** Designs for the paths the scenarios leave out. */
const FOCUSED: FocusedDesign[] = [
  {
    id: 'four stages, boosters on the second, an automatic shock cord, motors in two',
    tree: FOUR_STAGES,
    motors: FOUR_STAGE_MOTORS,
  },
  {
    id: 'the same four stages with the second and fourth grounded',
    tree: FOUR_STAGES,
    motors: FOUR_STAGE_MOTORS,
    grounded: ['s2', 's4'],
  },
  {
    id: 'conical transition with fixed ends and capped shoulders',
    tree: {
      components: [
        transitionStage('conical', {
          foreRadius: 0.02,
          aftRadius: 0.03,
          thickness: 0.0015,
          foreShoulderLength: 0.02,
          foreShoulderRadius: 0.019,
          foreShoulderThickness: 0.001,
          foreShoulderCapped: true,
          aftShoulderLength: 0.03,
          aftShoulderRadius: 0.029,
          aftShoulderThickness: 0.0012,
          aftShoulderCapped: true,
        }),
      ],
    },
  },
  {
    id: 'ogive transition with automatic fore radius, shrinking aft',
    tree: { components: [transitionStage('ogive', { foreRadiusAuto: true, aftRadius: 0.012, shapeParameter: 0.6 })] },
  },
  {
    id: 'ellipsoid transition, clipped by default, automatic fore end',
    tree: { components: [transitionStage('ellipsoid', { aftRadius: 0.03 })] },
  },
  {
    id: 'ellipsoid transition, unclipped',
    tree: { components: [transitionStage('ellipsoid', { foreRadius: 0.02, aftRadius: 0.03, clipped: false })] },
  },
  {
    id: 'power transition with a shape parameter',
    tree: {
      components: [transitionStage('power', { foreRadius: 0.02, aftRadius: 0.032, shapeParameter: 0.3, filled: true })],
    },
  },
  {
    id: 'parabolic transition, automatic both ends',
    tree: { components: [transitionStage('parabolic', { shapeParameter: 0.75 })] },
  },
  {
    id: 'haack transition, clipped, with a seeded aft shoulder',
    tree: {
      components: [
        transitionStage('haack', {
          foreRadius: 0.02,
          aftRadius: 0.028,
          shapeParameter: 0.333,
          aftShoulderLength: 0.025,
        }),
      ],
    },
  },
  {
    id: 'clusters: rings, stars and rows, scaled, rotated and shifted',
    tree: {
      components: [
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
              outerRadius: 0.01,
              thickness: 0.0005,
              motorMount: true,
              position: { method: 'bottom', offset: 0 },
              children: [{ type: 'engineblock', id: 'block', outerRadiusAuto: true, thickness: 0.002 }],
            },
            {
              type: 'innertube',
              id: 'star',
              cluster: '5-star',
              clusterScale: 1.05,
              length: 0.08,
              outerRadius: 0.006,
              thickness: 0.0004,
              motorMount: true,
              position: { method: 'top', offset: 0.1 },
            },
            {
              type: 'innertube',
              id: 'row',
              cluster: 'double',
              clusterRotation: -1.1,
              radialPosition: 0.012,
              radialDirection: 0.7,
              length: 0.07,
              outerRadius: 0.008,
              motorMount: true,
              position: { method: 'top', offset: 0.25 },
            },
            {
              type: 'centeringring',
              id: 'cr',
              outerRadiusAuto: true,
              innerRadiusAuto: true,
              instanceCount: 2,
              instanceSeparation: 0.05,
              radialPosition: 0.003,
              radialDirection: 1.1,
              position: { method: 'bottom', offset: -0.06 },
            },
            {
              type: 'masscomponent',
              id: 'offaxis',
              mass: 0.05,
              radialPosition: 0.02,
              radialDirection: -0.5,
              position: { method: 'top', offset: 0.05 },
            },
          ],
        },
      ],
    },
    motors: [
      ['ring', MOTOR],
      ['star', { ...MOTOR, designation: 'B4', diameter: 0.012, length: 0.07, cgX: 0.035, masses: [0.02, 0.015, 0.01] }],
      ['row', { ...MOTOR, designation: 'C5', diameter: 0.016, length: 0.06, cgX: 0.03, masses: [0.03, 0.02, 0.012] }],
    ],
  },
  {
    id: 'pods and a booster set off the axis, with motors, lugs and buttons',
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
                { type: 'launchlug', id: 'lug', angleOffset: 0.4, instanceCount: 2, instanceSeparation: 0.1 },
                {
                  type: 'railbutton',
                  id: 'button',
                  angleOffset: -1.2,
                  instanceCount: 2,
                  instanceSeparation: 0.2,
                  screwHeight: 0.003,
                },
                {
                  type: 'podset',
                  id: 'pods',
                  instanceCount: 3,
                  radiusMethod: 'free',
                  radiusOffset: 0.07,
                  angleOffset: 0.5,
                  position: { method: 'top', offset: 0.1 },
                  children: [
                    { type: 'nosecone', id: 'pn', length: 0.05, aftRadius: 0.012 },
                    {
                      type: 'bodytube',
                      id: 'pt',
                      length: 0.15,
                      outerRadiusAuto: true,
                      thickness: 0.0008,
                      children: [
                        { type: 'innertube', id: 'podMount', length: 0.1, outerRadius: 0.0095, motorMount: true },
                        { type: 'trapezoidfinset', id: 'podFins', finCount: 1, rotation: 0.8, cant: 0.02 },
                      ],
                    },
                  ],
                },
                {
                  type: 'parallelstage',
                  id: 'boosters',
                  instanceCount: 2,
                  radiusOffset: 0.004,
                  angleOffset: 1.3,
                  position: { method: 'bottom', offset: 0 },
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
                        { type: 'tubefinset', id: 'btf', finCount: 4, length: 0.06, outerRadiusAuto: true },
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
      ['podMount', MOTOR],
      ['boosterMount', { ...MOTOR, designation: 'G20', length: 0.09, cgX: 0.045 }],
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
                    { type: 'bodytube', id: 'bt', length: 0.3, outerRadius: 0.02, thickness: 0.001 },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    grounded: ['boosters'],
  },
  {
    id: 'automatic shock cord length, with a lower stage grounded',
    tree: {
      components: [
        {
          type: 'stage',
          id: 'upper',
          children: [
            { type: 'nosecone', id: 'nose', length: 0.15, aftRadius: 0.025 },
            {
              type: 'bodytube',
              id: 'tube',
              length: 0.5,
              outerRadius: 0.025,
              thickness: 0.001,
              children: [
                { type: 'shockcord', id: 'cord', cordLengthAuto: true, position: { method: 'top', offset: 0.02 } },
                {
                  type: 'parachute',
                  id: 'chute',
                  radiusAuto: true,
                  lineLengthAuto: true,
                  cd: 1.2,
                  position: { method: 'top', offset: 0.1 },
                },
                {
                  type: 'streamer',
                  id: 'streamer',
                  cdAuto: true,
                  surfaceDensity: 0.04,
                  stripLength: 0.8,
                  position: { method: 'top', offset: 0.2 },
                },
              ],
            },
          ],
        },
        {
          type: 'stage',
          id: 'lower',
          children: [{ type: 'bodytube', id: 'booster', length: 0.4, outerRadius: 0.025, thickness: 0.001 }],
        },
      ],
    },
    grounded: ['lower'],
  },
  {
    id: 'overrides on parts, subtrees and a stage',
    tree: {
      name: 'Overrides',
      components: [
        {
          type: 'stage',
          id: 'top',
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
                  type: 'masscomponent',
                  id: 'camera',
                  mass: 0.02,
                  length: 0.08,
                  radius: 0.015,
                  position: { method: 'top', offset: 0.05 },
                },
                {
                  type: 'tubecoupler',
                  id: 'coupler',
                  length: 0.08,
                  outerRadiusAuto: true,
                  thickness: 0.001,
                  overrideMass: 0.03,
                  overrideSubcomponentsMass: true,
                  children: [{ type: 'masscomponent', id: 'payload', mass: 0.1, length: 0.03 }],
                },
              ],
            },
          ],
        },
        {
          type: 'stage',
          id: 'bottom',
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
    motors: [['booster', MOTOR]],
  },
];

const stage = (children: ComponentNode[], id = 'st'): ComponentNode => ({ type: 'stage', id, children });
const nose = (extra: Record<string, unknown> = {}): ComponentNode => ({
  type: 'nosecone',
  id: 'n',
  name: 'Nose',
  length: 0.15,
  aftRadius: 0.025,
  ...extra,
});
const tube = (children: ComponentNode[] = [], extra: Record<string, unknown> = {}): ComponentNode => ({
  type: 'bodytube',
  id: 'b',
  name: 'Body',
  length: 0.5,
  outerRadius: 0.025,
  thickness: 0.001,
  children,
  ...extra,
});

/** Designs that raise each geometry warning, and their neighbors that do not. */
const WARNING_DESIGNS: { id: string; tree: RocketTree; units?: string[] }[] = [
  {
    id: 'a diameter step that shows in inches but not in centimeters',
    tree: {
      components: [
        stage([
          nose({ shape: 'ogive', length: 0.3, aftRadius: 0.0508, thickness: 0.002 }),
          tube([], { length: 0.8, outerRadius: 0.05085 }),
        ]),
      ],
    },
    units: ['cm', 'in', 'mm', 'm', 'ft'],
  },
  {
    id: 'an open front and a zero-length body',
    tree: { components: [stage([tube(), { type: 'bodytube', id: 'z', name: 'Disk', length: 0, outerRadius: 0.02 }])] },
    units: ['cm', 'in'],
  },
  {
    id: 'thick, zero-area and jagged fins',
    tree: {
      components: [
        stage([
          nose(),
          tube([
            {
              type: 'trapezoidfinset',
              id: 'thick',
              name: 'Thick',
              thickness: 0.02,
              position: { method: 'top', offset: 0 },
            },
            { type: 'trapezoidfinset', id: 'flat', name: 'Flat', height: 0, position: { method: 'top', offset: 0.15 } },
            {
              type: 'freeformfinset',
              id: 'jag',
              name: 'Jagged',
              position: { method: 'top', offset: 0.3 },
              points: [
                [0, 0],
                [0.02, 0.05],
                [0.04, 0.02],
                [0.06, 0.05],
                [0.08, 0],
              ],
            },
          ]),
        ]),
      ],
    },
  },
  {
    id: 'sixteen fins side by side',
    tree: {
      components: [
        stage([
          nose(),
          tube([
            { type: 'trapezoidfinset', id: 'f1', name: 'Fins A', finCount: 8 },
            { type: 'trapezoidfinset', id: 'f2', name: 'Fins B', finCount: 8, rotation: 0.2 },
          ]),
        ]),
      ],
    },
  },
  {
    id: 'tube fins isolated, apart and overlapping',
    tree: {
      components: [
        stage([
          nose(),
          tube([
            { type: 'tubefinset', id: 't1', name: 'One', finCount: 1, position: { method: 'top', offset: 0 } },
            {
              type: 'tubefinset',
              id: 't2',
              name: 'Apart',
              finCount: 4,
              outerRadius: 0.005,
              position: { method: 'top', offset: 0.15 },
            },
            {
              type: 'tubefinset',
              id: 't3',
              name: 'Overlap',
              finCount: 6,
              outerRadius: 0.03,
              position: { method: 'top', offset: 0.3 },
            },
          ]),
        ]),
      ],
    },
  },
  {
    id: 'in-line pod sets ahead of the nose and inside their tube',
    tree: {
      components: [
        stage([
          nose(),
          tube([
            {
              type: 'podset',
              id: 'fwd',
              name: 'Forward pod',
              instanceCount: 1,
              radiusMethod: 'free',
              radiusOffset: 0,
              position: { method: 'top', offset: -0.6 },
              children: [{ type: 'bodytube', id: 'fp', name: 'Forward pod tube', length: 0.1, outerRadius: 0.025 }],
            },
            {
              type: 'podset',
              id: 'mid',
              name: 'Mid pod',
              instanceCount: 1,
              radiusMethod: 'free',
              radiusOffset: 0,
              position: { method: 'top', offset: 0.2 },
              children: [{ type: 'bodytube', id: 'mp', name: 'Mid pod tube', length: 0.1, outerRadius: 0.025 }],
            },
          ]),
        ]),
      ],
    },
  },
];

afterAll(() => __setEngineForTests(null));

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundles are untyped */
describe.each(TARGETS)('on $id', (target) => {
  let raw: any;
  beforeAll(async () => {
    raw = await target.load();
    __setEngineForTests(raw as Parameters<typeof __setEngineForTests>[0]);
    kernel = await loadKernel(kernelBytes);
  });
  afterAll(() => {
    unit = 'cm';
    engine().setLengthUnit('cm');
    // The measured agreement, for the record.
    console.info(
      `${target.id}: largest aerodynamic difference ${worstAero.rel.toExponential(2)} at ${worstAero.where}`,
    );
    console.info(`${target.id}: largest sweep difference ${worstSweep.rel.toExponential(2)} at ${worstSweep.where}`);
  });

  interface Options {
    rogersKbf?: boolean;
    supersonicAero?: boolean;
    unit?: string;
  }

  const run = (tree: RocketTree, setup: Scenario['setup'], o: Options = {}, where = ''): string[] => {
    const s = { ...scenarios[0]!, tree, setup };
    unit = o.unit ?? 'cm';
    const backend = engine();
    backend.setLengthUnit(unit);
    backend.reset();
    const or = setUp(backend.build(tree), s);
    const astra = setUp(buildAstra(tree), s);
    if (o.rogersKbf) {
      raw.setRogersModifiedBarrowman((or as unknown as { rawHandle: number }).rawHandle, true);
      astra.setRogersKbf(true);
    }
    if (o.supersonicAero) {
      raw.setSupersonicAero((or as unknown as { rawHandle: number }).rawHandle, true);
      astra.setSupersonicAero(true);
    }
    const ids = nodeIds(tree.components);
    // A second round sees whatever the first settled, on both engines.
    return [...compareReads(or, astra, ids, target.rel, where), ...compareReads(or, astra, ids, target.rel, where)];
  };

  const focusedSetup = (d: FocusedDesign): Scenario['setup'] => ({
    motors: (d.motors ?? []).map(([mountId, motor]) => ({ mountId, motor })),
    groundedStages: d.grounded ?? [],
  });

  describe.each([
    ['classic', {}],
    ['Rogers Kbf', { rogersKbf: true }],
    ['supersonic aero', { supersonicAero: true }],
    ['both, in inches', { rogersKbf: true, supersonicAero: true, unit: 'in' }],
    // FractionalUnit: lengths compared as 64ths of an inch, reduced fractions.
    ['in 64ths of an inch', { unit: 'in/64' }],
  ] as const)('astra staticInfo and componentInfo, %s', (label, options) => {
    it.each(scenarios.map((s) => [s.id, s] as const))('%s', (_id, s) => {
      const diffs = run(s.tree, s.setup, options, `${label} ${s.id}`);
      expect(diffs.slice(0, 8), `${diffs.length} difference(s) from OpenRocket`).toEqual([]);
    });

    it.each(FOCUSED.map((d) => [d.id, d] as const))('%s', (_id, d) => {
      const diffs = run(d.tree, focusedSetup(d), options, `${label} ${d.id}`);
      expect(diffs.slice(0, 8), `${diffs.length} difference(s) from OpenRocket`).toEqual([]);
    });
  });

  /**
   * The kernel's terms away from the static point: CP and CNa from Mach 0.05 to 3 (subsonic, transonic and supersonic
   * fins, the NACA 1307 regimes, the supersonic variants), at zero angle and at 3 degrees rolled 20 degrees, against
   * OpenRocket's aero sweep, which reads the same calculateNonAxialForces. Angles are converted on each side, so
   * they may differ by an ulp; SWEEP_REL covers that and libm's transcendentals.
   */
  describe.each([
    ['classic', {}],
    ['Rogers Kbf', { rogersKbf: true }],
    ['supersonic aero', { supersonicAero: true }],
  ] as const)('astra kernel CP and CNa across Mach, %s', (label, options) => {
    it.each(scenarios.map((s) => [s.id, s] as const))('%s', (_id, s) => {
      const diffs: string[] = [];
      for (const [aoaDeg, thetaDeg] of [
        [0, 0],
        [3, 20],
      ] as const) {
        const backend = engine();
        backend.reset();
        const or = setUp(backend.build(s.tree), s);
        const astra = setUp(buildAstra(s.tree), s);
        if ('rogersKbf' in options) {
          raw.setRogersModifiedBarrowman((or as unknown as { rawHandle: number }).rawHandle, true);
          astra.setRogersKbf(true);
        }
        if ('supersonicAero' in options) {
          raw.setSupersonicAero((or as unknown as { rawHandle: number }).rawHandle, true);
          astra.setSupersonicAero(true);
        }
        const sweep = or.aeroSweep({ machMin: 0.05, machMax: 3.0, machStep: 0.05, aoaDeg, thetaDeg });
        sweep.machs.forEach((mach, i) => {
          const got = astra.aeroForces(mach, (aoaDeg * Math.PI) / 180, (thetaDeg * Math.PI) / 180);
          for (const [field, want, have] of [
            ['cp', sweep.cp[i]!, got.cp],
            ['cna', sweep.cna[i]!, got.cna],
          ] as const) {
            const r = want === have ? 0 : Math.abs(want - have) / Math.max(Math.abs(want), Math.abs(have));
            if (r > worstSweep.rel)
              Object.assign(worstSweep, { rel: r, where: `${label} ${s.id} ${field} M${mach} aoa${aoaDeg}` });
            if (!(r <= SWEEP_REL))
              diffs.push(`${field} at Mach ${mach}, ${aoaDeg} deg: OpenRocket ${want}, astra ${have}`);
          }
        });
      }
      expect(diffs.slice(0, 8), `${diffs.length} difference(s) from OpenRocket`).toEqual([]);
    });
  });

  describe('astra geometry warnings', () => {
    it.each(WARNING_DESIGNS.map((d) => [d.id, d] as const))('%s', (_id, d) => {
      for (const u of d.units ?? ['cm']) {
        const diffs = run(d.tree, { motors: [], groundedStages: [] }, { unit: u }, `${d.id} (${u})`);
        expect(diffs.slice(0, 8), `${diffs.length} difference(s) from OpenRocket in ${u}`).toEqual([]);
      }
    });

    it('raises every kind it is meant to, so the designs above test something', () => {
      const texts = new Set<string>();
      for (const d of WARNING_DESIGNS) {
        for (const u of d.units ?? ['cm']) {
          unit = u;
          for (const t of buildAstra(d.tree).staticInfo().warningTexts) texts.add(t.replace(/:.*/, ''));
        }
      }
      unit = 'cm';
      expect([...texts].sort()).toEqual(
        [
          '[Warning.DISCONTINUITY]',
          '[Warning.OPEN_AIRFRAME_FORWARD]',
          '[Warning.ZERO_VOLUME_BODY]',
          '[Warning.THICK_FIN]',
          '[Warning.ZERO_AREA_FIN]',
          '[Warning.JAGGED_EDGED_FIN]',
          '[Warning.PARALLEL_FINS]',
          '[Warning.TUBE_ISOLATED]',
          '[Warning.TUBE_SEPARATION]',
          '[Warning.TUBE_OVERLAP]',
          '[Warning.AIRFRAME_GAP]',
          '[Warning.PODSET_OVERLAP]',
        ].sort(),
      );
    });

    it('refuses an unknown component id, as the facade does', () => {
      const astra = buildAstra({ components: [{ type: 'bodytube', id: 't' }] });
      expect(() => astra.componentInfo('nope')).toThrow("Unknown component id: 'nope'");
    });
  });
});
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * The airframe-step warning in 64ths of an inch: OpenRocket compares the diameters' texts, which FractionalUnit rounds
 * to the nearest 64th, so a step of a 64th warns and a step of a 256th does not (in decimal inches both would).
 */
describe('astra staticInfo in 64ths of an inch, against or-js', () => {
  const stepped = (step: number): RocketTree => ({
    components: [
      {
        type: 'stage',
        id: 'st',
        children: [
          { type: 'nosecone', id: 'n', shape: 'ogive', length: 0.3, aftRadius: 0.0508, thickness: 0.002 },
          { type: 'bodytube', id: 'b', length: 0.8, outerRadius: 0.0508 + step / 2, thickness: 0.001 },
        ],
      },
    ],
  });

  it.each([
    ['a 64th', 0.0254 / 64, true],
    ['a 256th', 0.0254 / 256, false],
    ['three and a half 64ths', (3.5 * 0.0254) / 64, true],
  ])('a step of %s', async (_label, step, warns) => {
    __setEngineForTests((await loadEngine()) as Parameters<typeof __setEngineForTests>[0]);
    kernel = await loadKernel(kernelBytes);
    engine().setLengthUnit('in/64');
    engine().reset();
    const theirs = engine().build(stepped(step)).staticInfo();
    engine().setLengthUnit('cm');
    const mine = buildAstraDesign(stepped(step), { kernel, lengthUnit: () => 'in/64' }).staticInfo();
    expect(mine.warningTexts).toEqual(theirs.warningTexts);
    expect(theirs.warningTexts.some((w) => w.includes('DISCONTINUITY'))).toBe(warns);
  });
});
