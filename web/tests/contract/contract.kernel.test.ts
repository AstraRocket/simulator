// Every contract scenario through each engine backend, checked against tests/contract/golden/: the answers of
// OpenRocket as desktop runs it, engine-java's facade on the JVM (scripts/lib/desktopEngine.mjs).
//   npm run contract           or-js and astra (always)
//   npm run contract -- --wasm  or-wasm too (WASM-GC under Node; off by default, see engine-java/test/parity)
//   npm run contract:bless     record the golden files again from desktop OpenRocket, after a new OpenRocket or a
//                              change to a scenario or the wrapper (needs the engine-java and engine-astra checkouts)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import { engine } from '../../src/engine/backend';
import type { EngineBackend } from '../../src/engine/contract';
import { astraBackend, __setAstraKernelForTests } from '../../src/engine/backends/astra';
import { loadKernel } from '../../src/engine/astra/kernel';
import { buildAstraDesign } from '../../src/engine/astra/design';
import { loadEngine } from '../testing/kernelGeometry';
import { desktopEngine } from '../testing/desktopEngine';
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
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 4, hookTimeout: KERNEL_TEST_TIMEOUT_MS * 4 });

const here = fileURLToPath(new URL('.', import.meta.url));
const scenarioDir = join(here, 'scenarios');
const goldenDir = join(here, 'golden');
/** The models and flight options, a file each: every scenario's answer by its id. */
const variantDir = join(goldenDir, 'variants');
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
 * The TeaVM builds are not bit-identical to the JVM: static figures, masses and sweeps differ by 1 to 2 ulp (about
 * 4e-16 relative), and a flight integrates that into larger but still small drift. So they are held to near-exact for
 * what is computed once and to a measured band for what is integrated.
 */
const TEAVM_BANDS: Bands = [
  ['static', { rel: 1e-14 }],
  ['masses', { rel: 1e-14 }],
  ['parts', { rel: 1e-14 }],
  ['stages', { rel: 1e-14 }],
  ['sweep', { rel: 1e-14, abs: 1e-15 }],
  // simulation-extensions, whose apogee lands a share of a step from desktop's and moves the rest of the flight in time:
  // 0.40 s at 163 s (2.4e-3), 0.048 s of optimum delay (3.8e-3), and each sample by its channel's rate over that time.
  ['flight.events.*.time', { rel: 2.5e-3 }],
  ['flight.summary.flightTime', { rel: 2.5e-3 }],
  ['flight.summary.optimumDelay', { rel: 4e-3 }],
  ['flight.samples.time', { rel: 2.5e-3 }],
  ['flight.samples.altitude', { abs: 6.5, rel: 1e-3 }],
  ['flight.samples.velocity', { abs: 0.5, rel: 1e-3 }],
  ['flight.samples.acceleration', { abs: 0.14, rel: 1e-3 }],
  ['flight.samples.drag', { abs: 0.95, rel: 1e-3 }],
  ['flight.samples.thrust', { abs: 2.4, rel: 1e-3 }],
  ['flight.samples.mass', { abs: 2e-3, rel: 1e-3 }],
  ['flight.samples.mach', { abs: 1.5e-3, rel: 1e-3 }],
  ['flight.samples.aoa', { abs: 1.4e-3 }],
  // simulation-scripting: 0.137 calibers, 0.0192 m.
  ['flight.samples.stability', { abs: 0.14, rel: 1e-3 }],
  ['flight.samples.cpLocation', { abs: 0.02, rel: 1e-3 }],
  ['flight', { rel: 1e-3, abs: 1e-6 }],
  // At 8 m/s: 4.3e-3 (simulation-extensions) and 1.75e-3 (three-stage-low-power-rocket).
  ['batch.*.figures.flightTime', { rel: 4.5e-3 }],
  ['batch.*.figures.timeToApogee', { rel: 1.8e-3 }],
  ['batch', { rel: 1e-3 }],
];

/**
 * worstThetaDeg is left out: for three or more fins the CP is flat in roll angle, so the worst angle is a choice among
 * values an ulp apart, and each platform's sine rounds differently (astra's is left out alike, astraBands.ts).
 */
const TEAVM_SECTIONS = ASTRA_SECTIONS;

/** The astra kernel, from the committed build: tests have no page to fetch it from. No OpenRocket engine is loaded. */
async function loadAstra(): Promise<null> {
  __setAstraKernelForTests(await loadKernel(astraKernelBytes()));
  return null;
}

const TARGETS: Target[] = bless
  ? [{ id: 'desktop', load: async () => desktopEngine(), bands: [] }]
  : [
      { id: 'or-js', load: loadEngine, bands: TEAVM_BANDS, sections: TEAVM_SECTIONS },
      ...(process.env.CONTRACT_WASM === '1'
        ? [{ id: 'or-wasm', load: loadWasmEngine, bands: TEAVM_BANDS, sections: TEAVM_SECTIONS }]
        : []),
      { id: 'astra', load: loadAstra, bands: ASTRA_BANDS, backend: astraBackend, sections: ASTRA_SECTIONS },
    ];

afterAll(() => __setEngineForTests(null));

const readGolden = (id: string): ScenarioResult | null => {
  const f = join(goldenDir, `${id}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as ScenarioResult) : null;
};

const variantFile = (name: string) => join(variantDir, `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`);

/** A variant's recorded answer for a scenario. Recording, `desktop` answers and is kept. */
async function desktopAnswer(
  name: string,
  id: string,
  desktop: () => Promise<Partial<ScenarioResult>>,
): Promise<Partial<ScenarioResult>> {
  const file = variantFile(name);
  const all = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, Partial<ScenarioResult>>)
    : {};
  if (bless) {
    all[id] = await desktop();
    mkdirSync(variantDir, { recursive: true });
    writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
  }
  expect(all[id], `no ${name} answer for ${id}: run npm run contract:bless`).toBeDefined();
  return all[id]!;
}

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
 * Each alternative model alone and all together: astra with the models selected against desktop OpenRocket with the
 * matching flags. The models move only the aerodynamics, so the static and sweep sections are compared, with astra's
 * bands.
 */
const MODEL_SETS: [string, ('rogersKbf' | 'supersonicAero' | 'stubbyNoseFloor')[]][] = [
  ['rogersKbf', ['rogersKbf']],
  ['supersonicAero', ['supersonicAero']],
  ['stubbyNoseFloor', ['stubbyNoseFloor']],
  ['every model', ['rogersKbf', 'supersonicAero', 'stubbyNoseFloor']],
];

describe.each(MODEL_SETS)('contract scenarios with %s, astra against desktop', (label, models) => {
  it.each(scenarios.map((s) => [s.id, s] as const))('%s', async (_id, s) => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped */
    const kernel = await loadKernel(astraKernelBytes());
    const sections = (read: (d: any) => Partial<ScenarioResult>, prepare: (d: any) => void, make: () => any) => {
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
    const theirs = await desktopAnswer(label, s.id, async () => {
      const raw: any = desktopEngine();
      __setEngineForTests(raw);
      return sections(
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
    });
    if (bless) return;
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
    expect(diffs.slice(0, 8), `${diffs.length} difference(s) from desktop`).toEqual([]);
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
 * simulate's options the scenarios fly none of, astra against desktop OpenRocket with the flight bands: the RK6 stepper,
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

describe.each(FLIGHT_OPTIONS)('contract flights with %s, astra against desktop', (label, options, shifted) => {
  it.each(scenarios.map((s) => [s.id, s] as const))('%s', async (id, s) => {
    const flown: Scenario = { ...s, flight: { ...s.flight, ...options(readGolden(s.id)!) } };
    const theirs = await desktopAnswer(label, id, async () => {
      __setEngineForTests(desktopEngine());
      return runScenario(engine(), flown, ['flight']);
    });
    if (bless) return;
    await loadAstra();
    const mine = runScenario(astraBackend, flown, ['flight']);
    const diffs = shifted.includes(id)
      ? compareResults(withoutSamples(theirs), withoutSamples(mine), ASTRA_SHIFTED_BANDS)
      : compareResults(theirs, mine, ASTRA_FLIGHT_BANDS);
    expect(diffs.slice(0, 8), `${diffs.length} difference(s) from desktop`).toEqual([]);
  });
});

describe('contract scenarios', () => {
  it('has a golden file for every scenario and no orphans', () => {
    if (bless) return;
    const golden = existsSync(goldenDir) ? readdirSync(goldenDir).filter((f) => f.endsWith('.json')) : [];
    expect(golden.sort()).toEqual(scenarios.map((s) => `${s.id}.json`).sort());
    const variants = [...MODEL_SETS, ...FLIGHT_OPTIONS].map(([label]) => variantFile(label));
    expect(
      readdirSync(variantDir)
        .map((f) => join(variantDir, f))
        .sort(),
    ).toEqual(variants.sort());
  });
});
