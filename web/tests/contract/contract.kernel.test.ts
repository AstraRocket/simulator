// Every contract scenario through each engine backend, checked against tests/contract/golden/.
//   npm run contract           or-js (always)
//   npm run contract -- --wasm  or-wasm too (WASM-GC under Node; off by default, see engine-java/test/parity)
//   npm run contract:bless     rewrite the golden files from or-js (a deliberate engine or wrapper change only)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import { engine } from '../../src/engine/backend';
import type { EngineBackend } from '../../src/engine/contract';
import { astraBackend, __setAstraKernelForTests } from '../../src/engine/backends/astra';
import { loadKernel } from '../../../engine-astra/ts/kernel';
import { buildAstraDesign } from '../../../engine-astra/ts/design';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { compareResults, type Bands } from '../../src/engine/compareResults';
import { runScenario, type Scenario, type ScenarioResult, type SectionName } from './scenario';
import {
  ASTRA_BANDS,
  ASTRA_FLIGHT_BANDS,
  ASTRA_SECTIONS,
  ASTRA_SHIFTED_BANDS,
  flightPartsRenamed,
  withoutKeys,
  withoutSamples,
} from './astraBands';
import type { SimulationOptions, StaticInfo } from '../../src/engine/types';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 4, hookTimeout: KERNEL_TEST_TIMEOUT_MS * 4 });

const here = fileURLToPath(new URL('.', import.meta.url));
const scenarioDir = join(here, 'scenarios');
const goldenDir = join(here, 'golden');
const web = join(here, '..', '..');

const scenarios: Scenario[] = readdirSync(scenarioDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')) as Scenario);

const bless = process.env.CONTRACT_BLESS === '1';

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundles are untyped */
async function loadWasmEngine(): Promise<any> {
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  const dir = join(web, 'public', 'engine');
  if (!g.TeaVM?.wasmGC) (0, eval)(readFileSync(join(dir, 'openrocket-engine.wasm-runtime.js'), 'utf8'));
  // Bytes, not a path: given a path, the runtime never closes the file handle.
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

interface Target {
  id: string;
  load: () => Promise<unknown>;
  bands: Bands;
  /** The backend the scenario runs through; the app's own selection when absent. */
  backend?: EngineBackend;
  /** The sections this backend answers; every section when absent. */
  sections?: readonly SectionName[];
}

/**
 * The two TeaVM builds are not bit-identical: static figures, masses and sweeps differ by 1 to 2 ulp (about 4e-16
 * relative), and a flight integrates that into larger but still small drift. So or-wasm is held to near-exact for what
 * is computed once and to a measured band for what is integrated. The golden files are or-js.
 */
const OR_WASM_BANDS: Bands = [
  ['static', { rel: 1e-14 }],
  ['masses', { rel: 1e-14 }],
  ['parts', { rel: 1e-14 }],
  ['stages', { rel: 1e-14 }],
  ['sweep', { rel: 1e-14, abs: 1e-15 }],
  ['worstThetaDeg', { rel: 1e-14 }],
  ['flight.samples.aoa', { abs: 1e-4 }],
  ['flight', { rel: 1e-3, abs: 1e-6 }],
  ['batch', { rel: 1e-3 }],
];

/** The astra kernel, from the committed build: tests have no page to fetch it from. No OpenRocket engine is loaded. */
async function loadAstra(): Promise<null> {
  __setAstraKernelForTests(await loadKernel(readFileSync(join(web, 'public', 'engine', 'astra-kernel.wasm'))));
  return null;
}

const TARGETS: Target[] = [
  // The golden files are this backend's own output, so it must match them exactly.
  { id: 'or-js', load: loadEngine, bands: [] },
  ...(process.env.CONTRACT_WASM === '1' && !bless
    ? [{ id: 'or-wasm', load: loadWasmEngine, bands: OR_WASM_BANDS }]
    : []),
  ...(bless
    ? []
    : [{ id: 'astra', load: loadAstra, bands: ASTRA_BANDS, backend: astraBackend, sections: ASTRA_SECTIONS }]),
];

afterAll(() => __setEngineForTests(null));

const readGolden = (id: string): ScenarioResult | null => {
  const f = join(goldenDir, `${id}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as ScenarioResult) : null;
};

describe.each(TARGETS)('contract scenarios on $id', (target) => {
  it.each(scenarios.map((s) => [s.id, s] as const))('%s', async (_id, scenario) => {
    __setEngineForTests((await target.load()) as Parameters<typeof __setEngineForTests>[0]);
    const result = runScenario(target.backend ?? engine(), scenario, target.sections);
    if (bless) {
      mkdirSync(goldenDir, { recursive: true });
      writeFileSync(join(goldenDir, `${scenario.id}.json`), `${JSON.stringify(result, null, 2)}\n`);
      return;
    }
    const golden = readGolden(scenario.id);
    expect(golden, `no golden file for ${scenario.id}: run npm run contract:bless`).not.toBeNull();
    const want = target.sections
      ? flightPartsRenamed(withoutKeys(Object.fromEntries(target.sections.map((name) => [name, golden![name]]))))
      : golden;
    const actual = target.sections ? flightPartsRenamed(withoutKeys(result)) : result;
    const diffs = compareResults(want, actual, target.bands);
    // The first few say what moved; the count says how far it spread.
    expect(diffs.slice(0, 8), `${diffs.length} difference(s) from the golden result`).toEqual([]);
  });
});

/**
 * Each alternative model alone and all together: astra with the models selected against or-js with the matching
 * flags, live (the golden files are the classic model). The models move only the aerodynamics, so the static and
 * sweep sections are compared, with astra's bands.
 */
const MODEL_SETS: [string, ('rogersKbf' | 'supersonicAero' | 'stubbyNoseFloor')[]][] = [
  ['rogersKbf', ['rogersKbf']],
  ['supersonicAero', ['supersonicAero']],
  ['stubbyNoseFloor', ['stubbyNoseFloor']],
  ['every model', ['rogersKbf', 'supersonicAero', 'stubbyNoseFloor']],
];

describe.each(bless ? [] : MODEL_SETS)('contract scenarios with %s, astra against or-js', (_label, models) => {
  it.each(scenarios.map((s) => [s.id, s] as const))('%s', async (_id, s) => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped */
    const raw: any = await loadEngine();
    __setEngineForTests(raw);
    const kernel = await loadKernel(readFileSync(join(web, 'public', 'engine', 'astra-kernel.wasm')));
    const sections = (read: (d: any) => unknown, prepare: (d: any) => void, make: () => any) => {
      const d = make();
      for (const { mountId, motor, ignition } of s.setup.motors) {
        d.setMotorById(mountId, motor);
        if (ignition) d.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
      }
      for (const id of s.setup.groundedStages) d.setStageActiveById(id, false);
      prepare(d);
      return read(d);
    };
    const read = (d: any) => ({ static: d.staticInfo(), sweep: d.aeroSweep(s.sweep) });
    const theirs = sections(
      read,
      (d) => {
        const handle = d.rawHandle as number;
        if (models.includes('rogersKbf')) d.setRogersKbf(true);
        if (models.includes('supersonicAero')) raw.setSupersonicAero(handle, true);
        if (models.includes('stubbyNoseFloor')) raw.setStubbyNoseDrag(handle, true);
      },
      () => {
        engine().reset();
        return engine().build(s.tree);
      },
    );
    const mine = sections(
      read,
      (d) => {
        if (models.includes('rogersKbf')) d.setRogersKbf(true);
        if (models.includes('supersonicAero')) d.setSupersonicAero(true);
        if (models.includes('stubbyNoseFloor')) d.setStubbyNoseFloor(true);
      },
      () => buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' }),
    );
    /* eslint-enable @typescript-eslint/no-explicit-any */
    const diffs = compareResults(withoutKeys(theirs), withoutKeys(mine), ASTRA_BANDS);
    expect(diffs.slice(0, 8), `${diffs.length} difference(s) from or-js`).toEqual([]);
  });
});

/** A stability table from a scenario's static CNa and CP: CN of CNa times the angle and Cm at the CP, to 20 degrees. */
function stabilityTable(golden: ScenarioResult): string[] {
  const { cna, cp, refDiameter } = golden.static as StaticInfo;
  const rows = ['mach,aoa,cn,cm,cp'];
  for (const mach of [0, 0.5, 1, 2]) {
    for (const aoa of [0, 5, 10, 20]) {
      const cn = cna * (1 + 0.1 * mach) * ((aoa * Math.PI) / 180);
      rows.push([mach, aoa, cn, (cn * cp) / refDiameter, cp].join(','));
    }
  }
  return rows;
}

/**
 * simulate's options the golden files fly none of, astra against or-js live with the flight bands: the RK6 stepper,
 * the drag and stability lookup tables, the guide-aware rod clearance, and the rail exit probe with and without it.
 * Each flies every scenario. The ones listed with an option move its apogee a share of a step from OpenRocket's, and
 * are held to ASTRA_SHIFTED_BANDS without their samples: those flights carry their attitude's last bits furthest
 * (simulation-extensions and simulation-scripting weathercock, tube-fin-rocket and the three-stage rocket roll), and
 * astraFlight.kernel.test.ts compares such flights point by point with its "(shifted)" bands.
 */
const FLIGHT_OPTIONS: [string, (golden: ScenarioResult) => SimulationOptions, string[]][] = [
  ['the RK6 stepper', () => ({ stepper: 'rk6' }), ['simulation-extensions', 'simulation-scripting', 'tube-fin-rocket']],
  [
    'a drag table',
    () => ({ dragLookup: ['Mach;AoA;CD', '0;0;0.5', '0;10;0.8', '1;0;0.7', '1;10;1.1', '3;0;0.4'] }),
    ['simulation-extensions', 'simulation-scripting', 'three-stage-low-power-rocket', 'tube-fin-rocket'],
  ],
  [
    'a stability table',
    (golden) => ({ stabilityLookup: stabilityTable(golden) }),
    ['three-stage-low-power-rocket', 'two-stage-high-power-rocket'],
  ],
  ['guide-aware rod clearance', () => ({ guideAwareRodClearance: true }), ['tube-fin-rocket']],
  ['the rail exit probe', () => ({ railExitMinSpeed: 15 }), []],
  [
    'the rail exit probe, guide-aware',
    () => ({ railExitMinSpeed: 15, guideAwareRodClearance: true }),
    ['tube-fin-rocket'],
  ],
];

describe.each(bless ? [] : FLIGHT_OPTIONS)(
  'contract flights with %s, astra against or-js',
  (_label, options, shifted) => {
    it.each(scenarios.map((s) => [s.id, s] as const))('%s', async (id, s) => {
      const flown: Scenario = { ...s, flight: { ...s.flight, ...options(readGolden(s.id)!) } };
      __setEngineForTests((await loadEngine()) as Parameters<typeof __setEngineForTests>[0]);
      const theirs = runScenario(engine(), flown, ['flight']);
      await loadAstra();
      const mine = runScenario(astraBackend, flown, ['flight']);
      const diffs = shifted.includes(id)
        ? compareResults(withoutSamples(theirs), withoutSamples(mine), ASTRA_SHIFTED_BANDS)
        : compareResults(theirs, mine, ASTRA_FLIGHT_BANDS);
      expect(diffs.slice(0, 8), `${diffs.length} difference(s) from or-js`).toEqual([]);
    });
  },
);

describe('contract scenarios', () => {
  it('has a golden file for every scenario and no orphans', () => {
    if (bless) return;
    const golden = existsSync(goldenDir) ? readdirSync(goldenDir).filter((f) => f.endsWith('.json')) : [];
    expect(golden.sort()).toEqual(scenarios.map((s) => `${s.id}.json`).sort());
  });
});
