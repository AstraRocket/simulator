// astra's aeroSweep and worstThetaDeg against the real OpenRocket kernel: or-js always, or-wasm with CONTRACT_WASM=1,
// on every contract scenario and each model flag alone and together, at zero angle and at an angle with a roll
// rate, and with Mach-altitude pairs. Part keys are left out: astra keys parts by the app's ids, OpenRocket by its
// own. The largest relative difference per figure is printed, so the agreement on record is a measurement.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign, type AstraDesign } from '../../../engine-astra/ts/design';
import { loadKernel, type AstraKernel } from '../../../engine-astra/ts/kernel';
import { engine } from '../../src/engine/backend';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { EngineDesign } from '../../src/engine/contract';
import type { AeroSweepOptions, ComponentNode, MotorSpec, RocketTree } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 4, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenarios: Scenario[] = readdirSync(scenarioDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')) as Scenario);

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

/** The agreement every figure is held to, relative, with an absolute floor for figures that cross zero. */
const REL = 1e-9;
const ABS = 1e-15;

const kernelBytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));
let kernel: AstraKernel;

interface Flags {
  rogersKbf?: boolean;
  supersonicAero?: boolean;
  stubbyNoseFloor?: boolean;
}

const FLAGS: [string, Flags][] = [
  ['classic', {}],
  ['Rogers Kbf', { rogersKbf: true }],
  ['supersonic aero', { supersonicAero: true }],
  ['stubby nose floor', { stubbyNoseFloor: true }],
  ['every flag', { rogersKbf: true, supersonicAero: true, stubbyNoseFloor: true }],
];

const SWEEPS: [string, AeroSweepOptions][] = [
  ['Mach 0.05 to 3 at zero angle', { machMin: 0.05, machMax: 3, machStep: 0.05 }],
  [
    'at 4 degrees, rolled 30, spinning',
    { machMin: 0.1, machMax: 2.6, machStep: 0.1, aoaDeg: 4, thetaDeg: 30, rollRate: 20 },
  ],
  [
    'through the atmosphere',
    {
      machMin: 0.2,
      machMax: 2.2,
      machStep: 0.2,
      machAlt: [
        [0.3, 200],
        [1.0, 3000],
        [2.0, 12000],
      ],
    },
  ],
];

const nose = (extra: Record<string, unknown>): ComponentNode => ({
  type: 'nosecone',
  id: 'n',
  name: 'Nose',
  length: 0.12,
  aftRadius: 0.025,
  ...extra,
});

const tube = (id: string, children: ComponentNode[] = [], extra: Record<string, unknown> = {}): ComponentNode => ({
  type: 'bodytube',
  id,
  name: id,
  length: 0.4,
  outerRadius: 0.025,
  thickness: 0.001,
  children,
  ...extra,
});

const MOTOR: MotorSpec = {
  designation: 'G40',
  diameter: 0.029,
  length: 0.124,
  times: [0, 1, 2],
  thrusts: [0, 40, 0],
  masses: [0.12, 0.09, 0.06],
  cgX: 0.062,
  ejectionDelay: 7,
};

/** Designs for the drag paths the scenarios leave out. */
const FOCUSED: { id: string; tree: RocketTree; motors?: [string, MotorSpec][] }[] = [
  ...(['ellipsoid', 'power', 'parabolic', 'haack', 'conical', 'ogive'] as const).flatMap((shape) => [
    {
      id: `stubby ${shape} nose`,
      tree: {
        components: [{ type: 'stage', id: 's', children: [nose({ shape, length: 0.03 }), tube('b')] }],
      } as RocketTree,
    },
    {
      id: `slender ${shape} nose, shape parameter 0.6`,
      tree: {
        components: [
          { type: 'stage', id: 's', children: [nose({ shape, length: 0.2, shapeParameter: 0.6 }), tube('b')] },
        ],
      } as RocketTree,
    },
  ]),
  {
    id: 'shoulder, boattail and a powered base with a nozzle',
    tree: {
      components: [
        {
          type: 'stage',
          id: 's',
          nozzleExitDiameter: 0.02,
          children: [
            nose({ shape: 'ogive' }),
            tube('fore', [], { outerRadius: 0.02 }),
            {
              type: 'transition',
              id: 'up',
              name: 'Shoulder',
              shape: 'conical',
              length: 0.05,
              foreRadius: 0.02,
              aftRadius: 0.025,
            },
            tube('mid', [{ type: 'innertube', id: 'mount', length: 0.13, outerRadius: 0.015, motorMount: true }]),
            {
              type: 'transition',
              id: 'tail',
              name: 'Boattail',
              shape: 'ogive',
              length: 0.06,
              foreRadius: 0.025,
              aftRadius: 0.017,
            },
          ],
        },
      ],
    } as RocketTree,
    motors: [['mount', MOTOR]],
  },
  {
    id: 'rounded, airfoil and sectioned fins, canted',
    tree: {
      components: [
        {
          type: 'stage',
          id: 's',
          children: [
            nose({ shape: 'haack' }),
            tube('b', [
              {
                type: 'trapezoidfinset' as const,
                id: 'f1',
                name: 'Rounded',
                crossSection: 'rounded',
                cant: 0.03,
                position: { method: 'top', offset: 0 },
              },
              {
                type: 'ellipticalfinset',
                id: 'f2',
                name: 'Airfoil',
                crossSection: 'airfoil',
                position: { method: 'top', offset: 0.1 },
              },
              ...(['hexagonal', 'naca', 'doublewedge', 'biconvex', 'hexbluntbase', 'singlewedge'] as const).map(
                (airfoilSection, i) => ({
                  type: 'trapezoidfinset' as const,
                  id: `a${i}`,
                  name: airfoilSection,
                  finCount: 2,
                  airfoilSection,
                  airfoilLeDiamond: i % 2 === 0 ? 0.01 : 0,
                  finLeRadius: i === 3 ? 0.0005 : 0,
                  position: { method: 'top' as const, offset: 0.18 + 0.035 * i },
                }),
              ),
            ]),
          ],
        },
      ],
    } as RocketTree,
  },
  {
    id: 'CD overrides on a part and on a subtree, with finishes',
    tree: {
      components: [
        {
          type: 'stage',
          id: 's',
          children: [
            nose({ shape: 'ogive', finish: 'polished', overrideCD: 0.3 }),
            tube('b', [{ type: 'trapezoidfinset', id: 'f', finish: 'rough' }], {
              finish: 'mirror',
              overrideCD: 0.2,
              overrideSubcomponentsCD: true,
            }),
            tube('c', [{ type: 'launchlug', id: 'lug', instanceCount: 2, instanceSeparation: 0.1 }], {
              finish: 'unfinished',
            }),
          ],
        },
      ],
    } as RocketTree,
  },
];

function setUp<D extends EngineDesign | AstraDesign>(design: D, s: Scenario): D {
  for (const { mountId, motor, ignition } of s.setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of s.setup.groundedStages) design.setStageActiveById(id, false);
  return design;
}

/** Where astra's worst roll angle is a different one of the equally worst angles. */
const thetaChoices: string[] = [];

/** Largest relative difference per figure path, across everything compared on one target. */
const worst = new Map<string, { rel: number; where: string }>();

/** Every difference beyond the band, walking both results together; keys are skipped. */
function compare(path: string, want: unknown, got: unknown, where: string, out: string[]): void {
  if (Array.isArray(want) && Array.isArray(got)) {
    if (want.length !== got.length) out.push(`${path}: length ${want.length} vs ${got.length}`);
    want.forEach((w, i) => compare(`${path}[]`, w, got[i], `${where} [${i}]`, out));
    return;
  }
  if (want !== null && typeof want === 'object' && got !== null && typeof got === 'object') {
    for (const k of Object.keys(want)) {
      if (k === 'key') continue;
      compare(path ? `${path}.${k}` : k, (want as any)[k], (got as any)[k], where, out);
    }
    return;
  }
  if (typeof want === 'number' && typeof got === 'number') {
    if (Object.is(want, got)) return;
    const diff = Math.abs(want - got);
    const rel = diff / Math.max(Math.abs(want), Math.abs(got));
    const w = worst.get(path) ?? { rel: 0, where: '' };
    if (rel > w.rel) worst.set(path, { rel, where });
    if (diff > ABS && rel > REL) out.push(`${path} ${where}: OpenRocket ${want}, astra ${got}`);
    return;
  }
  if (want !== got) out.push(`${path} ${where}: OpenRocket ${JSON.stringify(want)}, astra ${JSON.stringify(got)}`);
}

afterAll(() => __setEngineForTests(null));

describe.each(TARGETS)('on $id', (target) => {
  let raw: any;
  beforeAll(async () => {
    raw = await target.load();
    __setEngineForTests(raw);
    kernel = await loadKernel(kernelBytes);
    worst.clear();
    thetaChoices.length = 0;
  });
  afterAll(() => {
    // The measured agreement, for the record.
    const lines = [...worst].sort(([a], [b]) => a.localeCompare(b));
    console.info(
      `${target.id} aeroSweep, largest relative difference per figure:\n` +
        lines.map(([p, w]) => `  ${p}: ${w.rel.toExponential(2)} (${w.where})`).join('\n') +
        `\n  worstThetaDeg picked a different, equally worst angle in ${thetaChoices.length} case(s)`,
    );
  });

  const build = (s: Scenario, flags: Flags): [EngineDesign, AstraDesign] => {
    const backend = engine();
    backend.reset();
    const or = setUp(backend.build(s.tree), s);
    const astra = setUp(buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' }), s);
    const handle = (or as unknown as { rawHandle: number }).rawHandle;
    if (flags.rogersKbf) {
      raw.setRogersModifiedBarrowman(handle, true);
      astra.setRogersKbf(true);
    }
    if (flags.supersonicAero) {
      raw.setSupersonicAero(handle, true);
      astra.setSupersonicAero(true);
    }
    if (flags.stubbyNoseFloor) {
      raw.setStubbyNoseDrag(handle, true);
      astra.setStubbyNoseFloor(true);
    }
    return [or, astra];
  };

  const focusedScenario = (d: (typeof FOCUSED)[number]): Scenario => ({
    ...scenarios[0]!,
    id: d.id,
    tree: d.tree,
    setup: { motors: (d.motors ?? []).map(([mountId, motor]) => ({ mountId, motor })), groundedStages: [] },
  });

  describe.each(FLAGS)('%s', (label, flags) => {
    it.each([...scenarios, ...FOCUSED.map(focusedScenario)].map((s) => [s.id, s] as const))('%s', (_id, s) => {
      const out: string[] = [];
      for (const [sweepLabel, options] of SWEEPS) {
        const [or, astra] = build(s, flags);
        compare('', or.aeroSweep(options), astra.aeroSweep(options), `${label} ${s.id} ${sweepLabel}`, out);
      }
      const [or, astra] = build(s, flags);
      // The CP is flat in roll angle for three or more fins, so the worst angle is a choice among values equal to an
      // ulp or two, and libm's sine rounds differently from the browser's in the last bit. What must agree is how far
      // forward the CP gets: astra's CP at OpenRocket's worst angle and at its own.
      for (const [mach, aoa] of [
        [0.3, 0],
        [1.5, 6],
      ] as const) {
        const theirs = or.worstThetaDeg(mach, aoa);
        const mine = astra.worstThetaDeg(mach, aoa);
        const rad = (deg: number) => deg * 0.017453292519943295;
        const cpAt = (deg: number) => astra.aeroForces(mach, rad(aoa), rad(deg)).cp;
        compare('worstThetaDeg CP', cpAt(theirs), cpAt(mine), `${label} ${s.id} Mach ${mach}`, out);
        if (theirs !== mine) thetaChoices.push(`${label} ${s.id} Mach ${mach}: ${theirs} vs ${mine}`);
      }
      expect(out.slice(0, 8), `${out.length} difference(s) from OpenRocket`).toEqual([]);
    });
  });
});
/* eslint-enable @typescript-eslint/no-explicit-any */
