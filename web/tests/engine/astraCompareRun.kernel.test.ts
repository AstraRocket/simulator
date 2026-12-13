// @vitest-environment jsdom
// The Phase 6 compare run (docs/ENGINE.md, "Completion criteria"): astra against or-js over every sample
// design the app ships (public/examples/) and every real .ork file in the repo (the e2e fixtures) and in an engine-java
// checkout (ENGINE_JAVA, or the one beside the simulator; read only), each flight configuration of each, through the contract's reads: static figures, part
// masses and component info, stage figures, the sweep, a flight, a batch, the motors' statistics and similarity, and
// the custom expressions' check. Held to the contract's bands (tests/contract/astraBands.ts); a flight past them is
// held to the shifted-flight bands when its apogee lands a share of a step apart (engine-astra/DIVERGENCE.md).
// Runs only on purpose, one file group at a time if need be:
//   npm run compare:astra                     every file
//   npm run compare:astra -- examples         one or more groups (examples, fixtures, engine-java)
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import { engine } from '../../src/engine/backend';
import { astraBackend, __setAstraKernelForTests } from '../../src/engine/backends/astra';
import type { EngineBackend } from '../../src/engine/contract';
import { loadKernel } from '../../src/engine/astra/kernel';
import { loadOrk } from '../../src/services/files/loadOrk';
import { configuredTree } from '../../src/services/flight/flightConfigs';
import { designSetup } from '../../src/services/design/buildRocket';
import { engineTree } from '../../src/services/design/engineTree';
import { customExpressionsOf } from '../../src/services/flight/customExpressions';
import { compareResults, type Difference } from '../../src/engine/compareResults';
import type { MotorSpec, SimulationOptions } from '../../src/engine/types';
import { loadEngine } from '../testing/kernelGeometry';
import { serveData } from '../testing/serveData';
import { DATA_DIR } from '../testing/dataDir';
import { runScenario, type Scenario, type ScenarioResult, type SectionName } from '../contract/scenario';
import {
  ASTRA_BANDS,
  ASTRA_SECTIONS,
  ASTRA_SHIFTED_BANDS,
  flightPartsRenamed,
  withoutKeys,
  withoutSamples,
} from '../contract/astraBands';
import { astraKernelBytes } from '../testing/astraKernel';
import { engineJavaDir } from '../../scripts/lib/engineCheckouts.mjs';

vi.setConfig({ testTimeout: 600_000, hookTimeout: 600_000 });

// Not import.meta.url: under jsdom it is an http URL.
const web = dirname(dirname(DATA_DIR));
const repo = dirname(web);

function orkFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      if (name === 'node_modules') continue;
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.toLowerCase().endsWith('.ork')) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

/** Each file once, by content: OpenRocket's examples sit in three build trees under engine-java/. */
const seen = new Set<string>();
const unique = (files: string[]) =>
  files.filter((f) => {
    const hash = createHash('sha256').update(readFileSync(f)).digest('hex');
    if (seen.has(hash)) return false;
    seen.add(hash);
    return true;
  });

const enabled = process.env.ASTRA_COMPARE_RUN === '1';
const engineJava = enabled ? engineJavaDir() : null;

// Walked only for the run itself (every group, so a file is counted once whichever groups run); the unit suite
// collects one skipped test.
const picked = process.env.ASTRA_COMPARE_GROUPS?.split(',').filter(Boolean);
// The engine-java group needs a checkout: asked for by name it is an error without one, otherwise it is left out.
if (enabled && !engineJava && picked?.includes('engine-java'))
  throw new Error(
    'The engine-java group needs an engine-java checkout: clone it beside the simulator or set ENGINE_JAVA.',
  );
const GROUPS: [string, string[]][] = enabled
  ? (
      [
        ['examples', unique(orkFiles(join(web, 'public', 'examples')))],
        ['fixtures', unique(orkFiles(join(web, 'e2e', 'fixtures')))],
        ...(engineJava ? [['engine-java', unique(orkFiles(engineJava))]] : []),
      ] as [string, string[]][]
    ).filter(([name]) => !picked?.length || picked.includes(name))
  : [['off', [join(web, 'off.ork')]]];

// The contract scenarios' conditions: calm and fixed, so a difference is the engine's.
const FLIGHT = {
  launchRodLength: 1,
  launchRodAngle: 0,
  windAverage: 2,
  windStdDeviation: 0,
  randomSeed: 42,
  timeStep: 0.05,
};

/**
 * within: the contract's bands against or-js. shifted: a flight whose apogee lands a share of a step apart, within
 * the shifted-flight bands. orWasm: within the contract's bands against or-wasm, the other OpenRocket build (the two
 * builds differ by more than astra's bands on some flights). ownSpread: every figure past the bands differs from
 * or-js by no more than astra's own flight moves with the wind or the latitude 1 to 3 ulp off, the events the same
 * types from the same parts in the same order (DIVERGENCE.md, "A flight carries last-bit differences into its
 * attitude"); the samples, which follow the attitude, are not held. outside: none of these, a bug until explained.
 */
type Verdict = 'within' | 'shifted' | 'orWasm' | 'ownSpread' | 'outside';
interface Tally {
  files: number;
  notDesigns: string[];
  configs: number;
  reads: Record<string, Record<Verdict, number>>;
  outside: { where: string; read: string; diffs: Difference[] }[];
  explained: string[];
}
const tally: Tally = { files: 0, notDesigns: [], configs: 0, reads: {}, outside: [], explained: [] };

function count(read: string, verdict: Verdict): void {
  const r = (tally.reads[read] ??= { within: 0, shifted: 0, orWasm: 0, ownSpread: 0, outside: 0 });
  r[verdict]++;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped */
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

type RawEngine = Parameters<typeof __setEngineForTests>[0];
let orJs: RawEngine = null;
let orWasm: RawEngine = null;
let ready: Promise<void> | null = null;
function load(): Promise<void> {
  ready ??= (async () => {
    serveData();
    orJs = (await loadEngine()) as RawEngine;
    orWasm = (await loadWasmEngine()) as RawEngine;
    __setEngineForTests(orJs);
    __setAstraKernelForTests(await loadKernel(astraKernelBytes()));
  })();
  return ready;
}

/** The value at a compareResults path. */
function at(value: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((v, k) => (v && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined), value);
}

/** The scenario's flight options, or a batch sample's, with one last-bit seed moved: the wind, else the latitude. */
function seeded(options: SimulationOptions): SimulationOptions[] {
  const out: SimulationOptions[] = [];
  for (const k of [1, 2, 3, -1, -2, -3]) {
    const f = 1 + k * 2 ** -52;
    if (options.windAverage) out.push({ ...options, windAverage: options.windAverage * f });
    // OpenRocket's and astra's default launch latitude.
    out.push({ ...options, launchLatitude: (options.launchLatitude ?? 28.61) * f });
  }
  return out;
}

/**
 * Figures measured past astra's seeded spread, each recorded with its bound in DIVERGENCE.md ("A flight carries
 * last-bit differences into its attitude"). Relative. three-stage-low-power-rocket's second configuration: the maximum
 * acceleration, 0.17 s after the third stage lights, with the angle of attack there 5.2e-8 apart and the drag 3.6e-12,
 * differs by 5.8e-12 from or-js and 5.7e-12 from or-wasm; 12 seeded flights move astra's own by up to 3.7e-12.
 */
const ATTITUDE_BOUNDS: Record<string, number> = { 'flight.summary.maxAcceleration': 6e-12 };

/**
 * An event's time, or a figure read from one (apogee's): detected on a step, so it may land a step from
 * OpenRocket's (DIVERGENCE.md, "An event a step apart moves the rest of the flight in time").
 */
const EVENT_TIME =
  /^flight\.(events\.\d+\.time|branches\.\d+\.events\.\d+\.time|summary\.(timeToApogee|optimumDelay))$/;

/** True when every difference is a number no further from or-js than astra's own seeded flights move it. */
function withinOwnSpread(
  diffs: Difference[],
  mine: Partial<ScenarioResult>,
  seededResults: Partial<ScenarioResult>[],
  path: (p: string) => string | null,
  timeStep: number,
): boolean {
  return diffs.every((d) => {
    if (typeof d.golden !== 'number' || typeof d.actual !== 'number') return false;
    const own = path(d.path);
    if (own === null) return true;
    const spread = Math.max(...seededResults.map((s) => Math.abs(Number(at(s, own)) - Number(at(mine, own)))));
    const bound = ATTITUDE_BOUNDS[own];
    const off = Math.abs(d.actual - d.golden);
    const ok =
      off <= spread ||
      (bound !== undefined && off <= bound * Math.abs(d.golden)) ||
      (EVENT_TIME.test(own) && off <= timeStep);
    if (!ok) beyondSpread.push(`${d.path}: ${Math.abs(d.actual - d.golden)} > own ${spread}`);
    return ok;
  });
}
const beyondSpread: string[] = [];

/** One read on both backends: within its bands, or the reason it is not. */
function compareSection(
  where: string,
  name: SectionName,
  scenario: Scenario,
  theirs: Partial<ScenarioResult>,
  mine: Partial<ScenarioResult>,
): void {
  const want = flightPartsRenamed(withoutKeys({ [name]: theirs[name] }));
  const got = flightPartsRenamed(withoutKeys({ [name]: mine[name] }));
  const diffs = compareResults(want, got, ASTRA_BANDS);
  if (diffs.length === 0) return count(name, 'within');
  if (
    name === 'flight' &&
    compareResults(withoutSamples(want), withoutSamples(got), ASTRA_SHIFTED_BANDS).length === 0
  ) {
    tally.explained.push(`shifted ${name}: ${where}`);
    return count(name, 'shifted');
  }
  __setEngineForTests(orWasm);
  const wasm = flightPartsRenamed(withoutKeys(runScenario(engine(), scenario, [name])));
  __setEngineForTests(orJs);
  if (compareResults(wasm, got, ASTRA_BANDS).length === 0) {
    tally.explained.push(`${name} within or-wasm's bands: ${where}`);
    return count(name, 'orWasm');
  }
  if (name === 'flight' || name === 'batch') {
    // The flight's own seeds, and for a batch each sample's, flown as a batch of its own (each is its flight).
    const runs =
      name === 'flight'
        ? seeded(scenario.flight).map((flight) => runScenario(astraBackend, { ...scenario, flight }, ['flight']))
        : [];
    const sampleRuns =
      name === 'batch'
        ? scenario.batch.samples.map((sample) =>
            astraBackend.runBatch(builtOn(astraBackend, scenario), {
              ...scenario.batch,
              samples: seeded({ ...scenario.batch.base, ...sample }),
            }),
          )
        : [];
    const ok =
      name === 'flight'
        ? withinOwnSpread(
            diffs,
            got,
            runs.map((r) => flightPartsRenamed(withoutKeys(r))),
            (p) => (p.startsWith('flight.samples.') ? null : p),
            scenario.flight.timeStep ?? 0.05,
          )
        : diffs.every((d) => {
            const m = /^batch\.(\d+)\.figures\.(\w+)$/.exec(d.path);
            const { golden, actual } = d;
            if (!m || typeof golden !== 'number' || typeof actual !== 'number') return false;
            const own = sampleRuns[Number(m[1])]!.map((s) =>
              'figures' in s ? (s.figures as Record<string, number | null | undefined>)[m[2]!] : undefined,
            );
            const spread = Math.max(...own.map((v) => (typeof v === 'number' ? Math.abs(v - actual) : Number.NaN)));
            return Math.abs(actual - golden) <= spread;
          });
    if (ok) {
      tally.explained.push(
        `${name} within astra's own last-bit spread: ${where}: ${JSON.stringify(diffs.slice(0, 4))}`,
      );
      return count(name, 'ownSpread');
    }
  }
  count(name, 'outside');
  tally.outside.push({ where, read: name, diffs: diffs.slice(0, 8) });
}

/** The scenario's design built and set up, as runScenario builds it. */
function builtOn(backend: EngineBackend, s: Scenario) {
  backend.reset();
  const d = backend.build(s.tree);
  for (const { mountId, motor, ignition } of s.setup.motors) {
    d.setMotorById(mountId, motor);
    if (ignition) d.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of s.setup.groundedStages) d.setStageActiveById(id, false);
  return d;
}

function compareRead(where: string, read: string, theirs: () => unknown, mine: () => unknown): void {
  const answer = (f: () => unknown) => {
    try {
      return f();
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  };
  const diffs = compareResults(answer(theirs), answer(mine));
  if (diffs.length === 0) return count(read, 'within');
  count(read, 'outside');
  tally.outside.push({ where, read, diffs: diffs.slice(0, 8) });
}

const curveOf = (m: MotorSpec): [number, number][] => m.times.map((t, i) => [t, m.thrusts[i]!]);

describe.runIf(enabled).each(GROUPS)('compare run: %s', (_group, files) => {
  it.each(files.map((f) => [relative(repo, f).replace(/\\/g, '/'), f] as const))('%s', async (label, file) => {
    await load();
    tally.files++;
    const bytes = readFileSync(file);
    const or: EngineBackend = engine();
    let loaded;
    try {
      loaded = await loadOrk(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    } catch (e) {
      tally.notDesigns.push(`${label}: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    if (!loaded.tree.components.some((stage) => (stage.children ?? []).length > 0)) {
      tally.notDesigns.push(`${label}: no parts in any stage`);
      return;
    }
    const expressions = customExpressionsOf(loaded.tree);
    if (expressions.length) {
      compareRead(
        label,
        'checkExpressions',
        () => or.checkExpressions(expressions),
        () => astraBackend.checkExpressions(expressions),
      );
    }
    const motors = new Map<string, MotorSpec>();
    const before = tally.outside.length;
    for (const config of loaded.configs) {
      tally.configs++;
      const where = `${label} [${config.name ?? config.id}]`;
      const sent = engineTree(configuredTree(loaded.tree, config), 'flight');
      const flight = { ...FLIGHT, ...(expressions.length ? { expressions } : {}) };
      const scenario: Scenario = {
        id: where,
        source: where,
        tree: sent,
        setup: designSetup(loaded.tree, config, sent),
        sweep: { machMin: 0.1, machMax: 2.0, machStep: 0.1 },
        flight,
        batch: {
          base: flight,
          samples: [{ windAverage: 0 }, { windAverage: 4 }, { windAverage: 8, launchRodAngle: 0.05 }],
          metrics: ['maxAltitude', 'maxVelocity', 'timeToApogee', 'flightTime', 'groundHitVelocity'],
        },
      };
      for (const { motor } of scenario.setup.motors) motors.set(JSON.stringify(curveOf(motor)), motor);
      const theirs = runScenario(or, scenario, ASTRA_SECTIONS);
      const mine = runScenario(astraBackend, scenario, ASTRA_SECTIONS);
      for (const name of ASTRA_SECTIONS) compareSection(where, name, scenario, theirs, mine);
    }
    const curves = [...motors.values()].map(curveOf);
    for (const curve of curves) {
      compareRead(
        label,
        'motorStatistics',
        () => or.motorStatistics(curve),
        () => astraBackend.motorStatistics(curve),
      );
    }
    for (let i = 0; i < curves.length; i++) {
      for (let j = i; j < curves.length; j++) {
        const [a, b] = [curves[i]!, curves[j]!];
        compareRead(
          label,
          'motorSimilarity',
          () => or.motorSimilarity(a, b),
          () => astraBackend.motorSimilarity(a, b),
        );
      }
    }
    expect(tally.outside.slice(before), `${label}: reads outside their bands`).toEqual([]);
  });
});

afterAll(() => {
  if (!enabled) return;
  const lines = [
    `compare run: ${tally.files} files, ${tally.configs} flight configurations, ${tally.notDesigns.length} not designs`,
    ...tally.notDesigns.map((n) => `  not a design: ${n}`),
    ...Object.entries(tally.reads).map(
      ([read, r]) =>
        `  ${read}: ${r.within} within bands, ${r.shifted} shifted, ${r.orWasm} within or-wasm's, ${r.ownSpread} within astra's own spread, ${r.outside} outside`,
    ),
    ...tally.explained.map((s) => `  ${s}`),
    ...tally.outside.map((o) => `  OUTSIDE ${o.read} ${o.where}: ${JSON.stringify(o.diffs)}`),
    ...beyondSpread.map((b) => `  beyond astra's own spread: ${b}`),
  ];
  console.log(lines.join('\n'));
});
