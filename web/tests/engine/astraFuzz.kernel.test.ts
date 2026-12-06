// The differential fuzz: random valid designs and flight options (fuzz/generate.ts) flown on astra and on or-js, every
// contract read compared to the bands astra is held to everywhere else (tests/contract/astraBands.ts), and each
// difference past them classified the way the compare run classifies it (astraCompareRun.kernel.test.ts).
//
// Usage (from web/, in PowerShell; runs only on purpose, never in the unit suite):
//   npm run fuzz:astra -- --seed 7 --count 200          cases 0..199 of seed 7
//   npm run fuzz:astra -- --seed 7 --start 200 --count 50
//   npm run fuzz:astra -- --case tests/engine/fuzz-cases/some-case.json   replay one saved case
//   npm run fuzz:astra -- --seed 7 --count 50 --no-shrink
//
// What a read can come out as:
//   within        inside astra's bands against or-js
//   refusedAlike  both engines refused the design with the same message
//   tiedOrder     a flight inside the bands once events at one instant of one type are put in one order (DIVERGENCE.md,
//                 "Events that compare equal can leave the event queue in another order")
//   shifted       a flight whose events land a share of a step apart, inside ASTRA_SHIFTED_BANDS without its samples
//   orWasm        inside astra's bands against or-wasm, the other OpenRocket build
//   ownSpread     no further from or-js than astra's own answer moves with one seed 1 to 6 ulp off: the wind, the
//                 latitude, the rod's heading or the site's air (nudged() says which)
//                 (engine-astra/DIVERGENCE.md, "A flight carries last-bit differences into its attitude")
//   equallyWorst  worstThetaDeg at another angle whose CP equals OpenRocket's worst (DIVERGENCE.md, first entry)
//   outside       none of these: a bug until explained
// An outside read is shrunk (parts, stages, options and expressions removed one at a time while it stays outside)
// and written with its original to test-results/fuzz/<read>-<seed>-<index>.json, which --case replays.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign, type AstraDesign } from '../../../engine-astra/ts/design';
import { loadKernel, type AstraKernel } from '../../../engine-astra/ts/kernel';
import { engine } from '../../src/engine/backend';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { EngineCallError, __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import { compareResults, type Bands, type Difference } from '../../src/engine/compareResults';
import type { EngineBackend, EngineDesign } from '../../src/engine/contract';
import type { BatchSummary, FlightEvent, FlightResult, MotorSpec, SimulationOptions } from '../../src/engine/types';
import {
  ASTRA_BANDS,
  ASTRA_FLIGHT_BANDS,
  ASTRA_SHIFTED_BANDS,
  flightPartsRenamed,
  withoutKeys,
  withoutSamples,
} from '../contract/astraBands';
import { runScenario, type Scenario, type ScenarioResult, type SectionName } from '../contract/scenario';
import { DATA_DIR } from '../testing/dataDir';
import { loadEngine } from '../testing/kernelGeometry';
import { serveData } from '../testing/serveData';
import { drawCase, type FuzzCase } from './fuzz/generate';

vi.setConfig({ testTimeout: 600_000, hookTimeout: 600_000 });

// Before the imports load the JS engine, which reads these once: its log of every flight costs more time than a
// small flight.
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g['$rt_putStdoutCustom'] = () => undefined;
  g['$rt_putStderrCustom'] = () => undefined;
});

const web = dirname(dirname(DATA_DIR));
const OUT = join(web, 'test-results', 'fuzz');

const enabled = process.env.ASTRA_FUZZ === '1';
const SEED = Number(process.env.ASTRA_FUZZ_SEED ?? 1);
const START = Number(process.env.ASTRA_FUZZ_START ?? 0);
const COUNT = Number(process.env.ASTRA_FUZZ_COUNT ?? 20);
const CASE_FILE = process.env.ASTRA_FUZZ_CASE;
const SHRINK = process.env.ASTRA_FUZZ_SHRINK !== '0';
/** Seconds the run may take: a case drawn after it is not started, and a shrink stops there. */
const BUDGET_S = Number(process.env.ASTRA_FUZZ_BUDGET ?? Infinity);
const deadline = Date.now() + BUDGET_S * 1000;

/**
 * ASTRA_BANDS, and for a batch figure it has no band for (the contract's batches ask for five of the ten), the flight
 * summary's band of the same figure: each sample is its single flight's summary to the bit (astraBatch.kernel.test.ts).
 * ASTRA_BANDS' own batch bands come first, so they hold where they exist.
 */
const BANDS: Bands = [
  ...ASTRA_BANDS,
  ...ASTRA_FLIGHT_BANDS.filter(([p]) => p.startsWith('flight.summary.')).map(
    ([p, band]) => [p.replace('flight.summary.', 'batch.*.figures.'), band] as const,
  ),
];

/** The expression series of a flight, of their range, at the same points (FLIGHT_BAND, astraExpressions.kernel.test.ts). */
const EXPRESSION_FLIGHT_BAND = 7e-5;
/** A batch's expression figure, of the series' range, on a calm sample (BATCH_BANDS[0], the same test). */
const EXPRESSION_BATCH_BAND = 5e-6;
/** astraAero.kernel.test.ts: the CP at OpenRocket's worst roll angle and at astra's. */
const CP_REL = 1e-9;
const CP_ABS = 1e-15;

type Verdict =
  'within' | 'refusedAlike' | 'tiedOrder' | 'shifted' | 'orWasm' | 'ownSpread' | 'equallyWorst' | 'outside';
type Read =
  | 'build'
  | 'checkExpressions'
  | 'motorStatistics'
  | 'motorSimilarity'
  | 'static'
  | 'masses'
  | 'parts'
  | 'stages'
  | 'sweep'
  | 'worstThetaDeg'
  | 'flight'
  | 'flightExpressions'
  | 'batch'
  | 'batchExpressions';
interface Outcome {
  verdict: Verdict;
  diffs: Difference[];
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundles are untyped */
type Raw = any;
let orJs: Raw = null;
let orWasm: Raw = null;
let raw: Raw = null;
let kernel: AstraKernel;
let ready: Promise<void> | null = null;

function load(): Promise<void> {
  ready ??= (async () => {
    serveData();
    orJs = await loadEngine();
    raw = orJs;
    __setEngineForTests(orJs);
    kernel = await loadKernel(readFileSync(join(web, 'public', 'engine', 'astra-kernel.wasm')));
    // The backend's own reads (checkExpressions, the motor statistics and similarity) answer only once it is loaded.
    __setAstraKernelForTests(kernel);
  })();
  return ready;
}

async function loadWasm(): Promise<Raw> {
  if (orWasm) return orWasm;
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  const dir = join(web, 'public', 'engine');
  if (!g.TeaVM?.wasmGC) (0, eval)(readFileSync(join(dir, 'openrocket-engine.wasm-runtime.js'), 'utf8'));
  return (orWasm = (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports);
}

/** Runs `read` on or-wasm, or-js loaded again after. */
function onWasm<T>(read: () => T): T {
  raw = orWasm;
  __setEngineForTests(orWasm);
  try {
    return read();
  } finally {
    raw = orJs;
    __setEngineForTests(orJs);
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** The last flight each side flew, with its expression series, which the scenario's flight section leaves out. */
const flown: { or: FlightResult | null; astra: FlightResult | null } = { or: null, astra: null };

/**
 * The exception's own message: OpenRocket's backend wraps the engine's in its call sentence ("The OpenRocket engine
 * failed at simulate: ..."), which astra has no part in (astraFlightMessages.kernel.test.ts compares them the same way).
 */
function unwrapped<T>(read: () => T): T {
  try {
    return read();
  } catch (e) {
    const detail = e instanceof EngineCallError ? e.values?.detail : undefined;
    if (typeof detail === 'string') throw new Error(detail, { cause: e });
    throw e;
  }
}

function delegate(d: EngineDesign, side: 'or' | 'astra'): EngineDesign {
  return {
    setMotorById: (id, m) => unwrapped(() => d.setMotorById(id, m)),
    setMotorIgnitionById: (id, e, s) => unwrapped(() => d.setMotorIgnitionById(id, e, s)),
    setStageActiveById: (id, a) => unwrapped(() => d.setStageActiveById(id, a)),
    setRogersKbf: (e) => unwrapped(() => d.setRogersKbf(e)),
    setSupersonicAero: (e) => unwrapped(() => d.setSupersonicAero(e)),
    setStubbyNoseFloor: (e) => unwrapped(() => d.setStubbyNoseFloor(e)),
    staticInfo: () => unwrapped(() => d.staticInfo()),
    componentInfo: (id) => unwrapped(() => d.componentInfo(id)),
    componentMasses: () => unwrapped(() => d.componentMasses()),
    stageFigures: () => unwrapped(() => d.stageFigures()),
    aeroSweep: (o) => unwrapped(() => d.aeroSweep(o)),
    worstThetaDeg: (m, a) => unwrapped(() => d.worstThetaDeg(m, a)),
    simulate: (o) => (flown[side] = unwrapped(() => d.simulate(o))),
  };
}

/** OpenRocket with the case's models set on each design it builds, through the raw engine where the contract has no setter. */
function orSide(c: FuzzCase): EngineBackend {
  const base = engine();
  return {
    ...base,
    build: (tree) => {
      const d = unwrapped(() => base.build(tree));
      const handle = (d as unknown as { rawHandle: number }).rawHandle;
      if (c.models.rogersKbf) d.setRogersKbf(true);
      if (c.models.supersonicAero) raw.setSupersonicAero(handle, true);
      if (c.models.stubbyNoseFloor) raw.setStubbyNoseDrag(handle, true);
      return delegate(d, 'or');
    },
  };
}

const astraDesigns = new WeakMap<EngineDesign, AstraDesign>();

/** astra as its adapter builds it (backends/astra.ts), with the models it has no contract setter for. */
function astraSide(c: FuzzCase): EngineBackend {
  return {
    ...astraBackend,
    reset: () => undefined,
    build: (tree) => {
      const a = buildAstraDesign(tree, { kernel, lengthUnit: () => 'cm' });
      if (c.models.rogersKbf) a.setRogersKbf(true);
      if (c.models.supersonicAero) a.setSupersonicAero(true);
      if (c.models.stubbyNoseFloor) a.setStubbyNoseFloor(true);
      const d = delegate(
        {
          setMotorById: (id, m) => a.setMotorById(id, m),
          setMotorIgnitionById: (id, e, s) => a.setMotorIgnitionById(id, e, s),
          setStageActiveById: (id, on) => a.setStageActiveById(id, on),
          setRogersKbf: (e) => a.setRogersKbf(e),
          setSupersonicAero: (e) => a.setSupersonicAero(e),
          setStubbyNoseFloor: (e) => a.setStubbyNoseFloor(e),
          staticInfo: () => a.staticInfo(),
          componentInfo: (id) => a.componentInfo(id),
          componentMasses: () => a.componentMasses(),
          stageFigures: () => a.stageFigures(),
          aeroSweep: (o) => a.aeroSweep(o),
          worstThetaDeg: (m, deg) => a.worstThetaDeg(m, deg),
          simulate: (o) => {
            const { end: _end, branchEnds: _branchEnds, ...result } = a.flight(o);
            return result;
          },
        },
        'astra',
      );
      astraDesigns.set(d, a);
      return d;
    },
    runBatch: (d, r) => {
      const a = astraDesigns.get(d);
      if (!a) throw new Error('not an astra design');
      return a.batch(r);
    },
  };
}

const scenarioOf = (c: FuzzCase): Scenario => ({
  id: c.id,
  source: `fuzz ${c.id}`,
  tree: c.tree,
  setup: c.setup,
  sweep: c.sweep,
  flight: c.flight,
  batch: c.batch,
});

/** The value at a compareResults path. */
function at(value: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((v, k) => (v && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined), value);
}

/** Options that set a grid, a count or a threshold rather than a quantity the flight carries in its last bits. */
const NOT_SEEDS = new Set([
  'maxTime',
  'randomSeed',
  'maxAngleStep',
  'recoverySpeedWarn',
  'mainHighSpeedWarn',
  'mainLowSpeedWarn',
  'railExitMinSpeed',
]);

/**
 * The options with one last-bit seed moved: the wind's average or the latitude (the compare run's), or the
 * wind's direction (astraFlight.kernel.test.ts's ASTRA_FLIGHT_NUDGE, which DIVERGENCE.md's bounds were measured with),
 * the launch rod's heading, or any other quantity the case sets. Each moves the flight's last bits from the first point on,
 * as the libm seeds DIVERGENCE.md names do; measured on fuzz cases whose astra flight one of them moves past or-js's.
 */
function nudged(options: SimulationOptions): SimulationOptions[] {
  // astra's and OpenRocket's defaults. The rod's heading turns the rocket on the rod through a sine and a cosine, a
  // seed of its own on a calm day where the wind's are not; so is every other quantity a case sets (the site, its air,
  // the rod, the turbulence).
  const seeds: Record<string, number> = {
    launchLatitude: options.launchLatitude ?? 28.61,
    windDirection: options.windDirection ?? Math.PI / 2,
    launchRodDirection: options.launchRodDirection ?? Math.PI / 2,
  };
  for (const [key, v] of Object.entries(options)) {
    if (typeof v === 'number' && v !== 0 && !NOT_SEEDS.has(key)) seeds[key] = v;
  }
  const out: SimulationOptions[] = [];
  // 1 to 6 ulp each way: on a flight that weathercocks past Mach 1, 3 ulp alone samples too few of its outcomes.
  for (const k of [1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6]) {
    const f = 1 + k * 2 ** -52;
    for (const [key, v] of Object.entries(seeds)) out.push({ ...options, [key]: v * f });
  }
  return out;
}

/** Measured past astra's seeded spread, DIVERGENCE.md ("A flight carries last-bit differences into its attitude"). */
const ATTITUDE_BOUNDS: Record<string, number> = { 'flight.summary.maxAcceleration': 6e-12 };
const EVENT_TIME =
  /^flight\.(events\.\d+\.time|branches\.\d+\.events\.\d+\.time|summary\.(timeToApogee|optimumDelay))$/;

/** One section on both, renamed and keyed as the contract suite compares it. */
function section(c: FuzzCase, name: SectionName, onOr = orSide(c)): [Partial<ScenarioResult>, Partial<ScenarioResult>] {
  const s = scenarioOf(c);
  const theirs = flightPartsRenamed(withoutKeys(runScenario(onOr, s, [name])));
  const mine = flightPartsRenamed(withoutKeys(runScenario(astraSide(c), s, [name])));
  return [theirs, mine];
}

/** A batch's expression figures come apart from its summary figures: they are held to their own bands. */
function batchFigures(r: Partial<ScenarioResult>): Partial<ScenarioResult> {
  const b = r.batch;
  if (!Array.isArray(b)) return r;
  return { batch: b.map((s) => ('figures' in s ? { figures: s.figures } : s)) };
}

function design(c: FuzzCase, side: EngineBackend): EngineDesign {
  side.reset();
  const d = side.build(c.tree);
  for (const { mountId, motor, ignition } of c.setup.motors) {
    d.setMotorById(mountId, motor);
    if (ignition) d.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of c.setup.groundedStages) d.setStageActiveById(id, false);
  return d;
}

const answer = (f: () => unknown): unknown => {
  try {
    return f();
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
};

const exact = (theirs: unknown, mine: unknown): Outcome => {
  const diffs = compareResults(theirs, mine);
  return { verdict: diffs.length ? 'outside' : 'within', diffs };
};

/** OpenRocket's answer where a nudged astra answer has a number for its number, else the same value. */
const sameKind = (v: unknown, golden: unknown): boolean =>
  typeof golden === 'number' ? typeof v === 'number' : JSON.stringify(v ?? null) === JSON.stringify(golden ?? null);

/** astra's own flights, nudged, for each figure: how far the answer moves with a last-bit change. */
function withinOwnSpread(c: FuzzCase, diffs: Difference[], mine: Partial<ScenarioResult>): boolean {
  const runs = nudged(c.flight).map((flight) => {
    const s = scenarioOf({ ...c, flight });
    return flightPartsRenamed(withoutKeys(runScenario(astraSide(c), s, ['flight'])));
  });
  const step = c.flight.timeStep ?? 0.01;
  return diffs.every((d) => {
    if (d.path.startsWith('flight.samples.')) return true;
    // Not a pair of numbers (a deployment one side has and the other not, an event of another type where the lists
    // part): one of astra's own nudged flights gives OpenRocket's answer.
    if (typeof d.golden !== 'number' || typeof d.actual !== 'number')
      return runs.some((r) => sameKind(at(r, d.path), d.golden));
    const spread = Math.max(...runs.map((r) => Math.abs(Number(at(r, d.path)) - Number(at(mine, d.path)))));
    const off = Math.abs(d.actual - d.golden);
    const bound = ATTITUDE_BOUNDS[d.path];
    return (
      off <= spread ||
      (bound !== undefined && off <= bound * Math.abs(d.golden)) ||
      (EVENT_TIME.test(d.path) && off <= step)
    );
  });
}

function batchWithinOwnSpread(
  c: FuzzCase,
  diffs: Difference[],
  figure: (s: BatchSummary, k: string) => unknown,
): boolean {
  const astra = astraSide(c);
  const spreads = new Map<number, BatchSummary[]>();
  const own = (j: number): BatchSummary[] => {
    let runs = spreads.get(j);
    if (!runs) {
      const base = { ...c.batch.base, ...c.batch.samples[j] };
      runs = astra.runBatch(design(c, astra), { ...c.batch, samples: nudged(base) });
      spreads.set(j, runs);
    }
    return runs;
  };
  return diffs.every((d) => {
    const m = /^batch\.(\d+)\.(figures\.\w+|expressions\.\d+)$/.exec(d.path);
    if (!m) return false;
    const values = own(Number(m[1])).map((s) => figure(s, m[2]!));
    if (typeof d.golden !== 'number' || typeof d.actual !== 'number') return values.some((v) => sameKind(v, d.golden));
    const actual = d.actual;
    const spread = Math.max(...values.map((v) => (typeof v === 'number' ? Math.abs(v - actual) : 0)));
    return Math.abs(actual - d.golden) <= spread;
  });
}

const figureAt = (s: BatchSummary, key: string): unknown => at(s, key);

/** The shifted flight's summary bands, for a batch sample: each is its single flight's summary to the bit. */
const BATCH_SHIFTED_BANDS: Bands = ASTRA_SHIFTED_BANDS.filter(([p]) => p.startsWith('flight.summary.')).map(
  ([p, band]) => [p.replace('flight.summary.', 'batch.*.figures.'), band] as const,
);

/**
 * Every sample past the batch bands is a flight whose events land a share of a step apart: flown alone, its events
 * and summary are inside ASTRA_SHIFTED_BANDS, and its figures inside the same summary bands.
 */
function batchShifted(c: FuzzCase, theirs: Partial<ScenarioResult>, mine: Partial<ScenarioResult>): boolean {
  const diffs = compareResults(batchFigures(theirs), batchFigures(mine), BANDS);
  if (compareResults(batchFigures(theirs), batchFigures(mine), BATCH_SHIFTED_BANDS).length) return false;
  const samples = new Set(diffs.map((d) => Number(/^batch\.(\d+)\./.exec(d.path)?.[1] ?? Number.NaN)));
  return [...samples].every((j) => {
    if (!Number.isInteger(j)) return false;
    const { expressions: _e, ...base } = { ...c.batch.base, ...c.batch.samples[j] };
    const [a, b] = section({ ...c, flight: base }, 'flight');
    return compareResults(withoutSamples(a), withoutSamples(b), ASTRA_SHIFTED_BANDS).length === 0;
  });
}

/** The flight's events with the events of one type at one instant put in order of their sources. */
function eventsTied(r: Partial<ScenarioResult>): Partial<ScenarioResult> {
  const f = r.flight;
  if (!f || 'error' in f) return r;
  const key = (e: FlightEvent) => `${e.sourceId ?? ''} ${e.source ?? ''}`;
  // A SIM_WARN directly before a deployment is the warning OpenRocket raises while it handles that deployment
  // (BasicEventSimulationEngine's RECOVERY_DEVICE_DEPLOYMENT case), so it travels with it. Each run of one type at
  // one instant keeps the places its units had, its units dealt into those places in order of their sources.
  const order = (events: FlightEvent[]): FlightEvent[] => {
    const units: FlightEvent[][] = [];
    events.forEach((e, i) => {
      const prev = events[i - 1];
      if (e.type === 'RECOVERY_DEVICE_DEPLOYMENT' && prev?.type === 'SIM_WARN' && units.at(-1)?.length === 1) {
        units.at(-1)!.push(e);
      } else {
        units.push([e]);
      }
    });
    const head = (u: FlightEvent[]) => u.at(-1)!;
    const runs = new Map<string, number[]>();
    units.forEach((u, i) => {
      const at = `${head(u).time} ${head(u).type}`;
      runs.set(at, [...(runs.get(at) ?? []), i]);
    });
    const out = [...units];
    for (const places of runs.values()) {
      const sorted = places.map((i) => units[i]!).sort((a, b) => key(head(a)).localeCompare(key(head(b))));
      places.forEach((p, k) => (out[p] = sorted[k]!));
    }
    return out.flat();
  };
  return {
    ...r,
    flight: {
      ...f,
      events: order(f.events),
      branches: f.branches.map((b) => ({ ...b, events: order(b.events) })),
    },
  };
}

/** A section past its bands: the explanations the compare run accepts, in its order. */
async function escalate(
  c: FuzzCase,
  name: SectionName,
  diffs: Difference[],
  theirs: Partial<ScenarioResult>,
  mine: Partial<ScenarioResult>,
): Promise<Verdict> {
  if (name === 'flight') {
    // Events that compare equal (one instant, one type, one stage) come off the queue in the JDK's order in astra and
    // TeaVM's in OpenRocket (DIVERGENCE.md, "Events that compare equal"); in one order each, the rest is compared.
    const tied = compareResults(eventsTied(theirs), eventsTied(mine), BANDS);
    if (tied.length === 0) return 'tiedOrder';
    if (
      compareResults(withoutSamples(eventsTied(theirs)), withoutSamples(eventsTied(mine)), ASTRA_SHIFTED_BANDS)
        .length === 0
    ) {
      return 'shifted';
    }
    if (tied.length < diffs.length) diffs = tied;
  }
  if (name === 'batch' && batchShifted(c, theirs, mine)) return 'shifted';
  await loadWasm();
  const wasm = onWasm(() => runScenario(orSide(c), scenarioOf(c), [name]));
  const strip = name === 'batch' ? batchFigures : (r: Partial<ScenarioResult>) => r;
  if (compareResults(strip(flightPartsRenamed(withoutKeys(wasm))), strip(mine), BANDS).length === 0) {
    return 'orWasm';
  }
  if (name === 'flight' && withinOwnSpread(c, diffs, mine)) return 'ownSpread';
  if (name === 'batch' && batchWithinOwnSpread(c, diffs, figureAt)) return 'ownSpread';
  return 'outside';
}

interface SectionRun extends Outcome {
  theirs: Partial<ScenarioResult>;
  mine: Partial<ScenarioResult>;
  /** The flights the section flew, before any escalation flew others. */
  flights: { or: FlightResult | null; astra: FlightResult | null };
}

async function sectionRead(c: FuzzCase, name: SectionName): Promise<SectionRun> {
  flown.or = flown.astra = null;
  const [theirs, mine] = section(c, name);
  const flights = { ...flown };
  const strip = name === 'batch' ? batchFigures : (r: Partial<ScenarioResult>) => r;
  const diffs = compareResults(strip(theirs), strip(mine), BANDS);
  const verdict = diffs.length === 0 ? 'within' : await escalate(c, name, diffs, theirs, mine);
  return { verdict, diffs, theirs, mine, flights };
}

function worstTheta(c: FuzzCase): Outcome {
  const [theirs, mine] = section(c, 'worstThetaDeg');
  const diffs = compareResults(theirs, mine);
  if (diffs.length === 0) return { verdict: 'within', diffs };
  const a = theirs.worstThetaDeg;
  const b = mine.worstThetaDeg;
  if (typeof a !== 'number' || typeof b !== 'number') return { verdict: 'outside', diffs };
  const astra = astraSide(c);
  const built = astraDesigns.get(design(c, astra));
  if (!built) return { verdict: 'outside', diffs };
  const rad = (deg: number) => deg * 0.017453292519943295;
  const cpA = built.aeroForces(0.3, 0, rad(a)).cp;
  const cpB = built.aeroForces(0.3, 0, rad(b)).cp;
  const same = Math.abs(cpA - cpB) <= Math.max(CP_ABS, CP_REL * Math.abs(cpA));
  return { verdict: same ? 'equallyWorst' : 'outside', diffs };
}

type Series = Record<string, (number | null)[] | undefined>;
const branches = (r: FlightResult): Series[] =>
  (r.branches?.length ? r.branches.map((b) => b.series) : [r.series]) as unknown as Series[];
const rangeOf = (values: readonly (number | null)[] | undefined): number => {
  const finite = (values ?? []).filter((v): v is number => v !== null && Number.isFinite(v));
  if (!finite.length) return 1;
  return Math.max(...finite) - Math.min(...finite) || Math.max(...finite.map(Math.abs)) || 1;
};

/** The flight's expression series: the same list, the same series per branch, and at the same points within the band. */
function flightExpressions(c: FuzzCase, flight: SectionRun): Outcome {
  const flightVerdict = flight.verdict;
  const theirs = flight.flights.or;
  const mine = flight.flights.astra;
  if (!c.flight.expressions?.length || !theirs || !mine) return { verdict: 'within', diffs: [] };
  const diffs: Difference[] = [];
  const meta = compareResults(theirs.expressions ?? [], mine.expressions ?? []);
  diffs.push(...meta.map((d) => ({ ...d, path: `expressions${d.path ? `.${d.path}` : ''}` })));
  const a = branches(theirs);
  const b = branches(mine);
  if (a.length !== b.length) diffs.push({ path: 'branches.length', golden: a.length, actual: b.length });
  a.forEach((ts, k) => {
    const ms = b[k];
    if (!ms) return;
    const keys = (x: Series) =>
      Object.keys(x)
        .filter((key) => key.startsWith('$'))
        .sort();
    if (keys(ts).join() !== keys(ms).join())
      diffs.push({ path: `branch.${k}.keys`, golden: keys(ts), actual: keys(ms) });
    // Compared point for point only on a flight inside the bands with as many points: elsewhere the points fall at
    // other times.
    if (flightVerdict !== 'within' || ts.time?.length !== ms.time?.length) return;
    for (const key of keys(ts)) {
      const y = ts[key] ?? [];
      const x = ms[key] ?? [];
      const range = rangeOf(y);
      y.forEach((w, i) => {
        const v = x[i] ?? null;
        if ((v === null) !== (w === null)) diffs.push({ path: `branch.${k}.${key}.${i}`, golden: w, actual: v });
        else if (v !== null && w !== null && Math.abs(v - w) > EXPRESSION_FLIGHT_BAND * range) {
          diffs.push({ path: `branch.${k}.${key}.${i}`, golden: w, actual: v });
        }
      });
    }
  });
  return { verdict: diffs.length ? 'outside' : 'within', diffs: diffs.slice(0, 8) };
}

/** The batch's expression figures: within the band of the sample's own series range, or astra's own spread. */
function batchExpressions(c: FuzzCase, batch: SectionRun): Outcome {
  const list = c.batch.expressions ?? [];
  const theirs = batch.theirs.batch;
  const mine = batch.mine.batch;
  // A batch that failed whole is the batch read's difference, not this one's.
  if (!list.length || !Array.isArray(theirs) || !Array.isArray(mine)) return { verdict: 'within', diffs: [] };
  const diffs: Difference[] = [];
  theirs.forEach((t, j) => {
    const m = mine[j];
    if (!m || 'error' in t || 'error' in m) return;
    let series: Series | null = null;
    list.forEach((e, k) => {
      const y = t.expressions?.[k] ?? null;
      const x = m.expressions?.[k] ?? null;
      const path = `batch.${j}.expressions.${k}`;
      if ((x === null) !== (y === null)) return diffs.push({ path, golden: y, actual: x });
      if (x === null || y === null || x === y) return;
      series ??= (() => {
        const d = design(c, orSide(c));
        const r = d.simulate({ ...c.batch.base, ...c.batch.samples[j], series: 'summary', expressions: [...list] });
        return branches(r)[0]!;
      })();
      if (Math.abs(x - y) > EXPRESSION_BATCH_BAND * rangeOf(series[`$${e.symbol}`])) {
        diffs.push({ path, golden: y, actual: x });
      }
    });
  });
  if (!diffs.length) return { verdict: 'within', diffs };
  const own = batchWithinOwnSpread(c, diffs, figureAt);
  return { verdict: own ? 'ownSpread' : 'outside', diffs: diffs.slice(0, 8) };
}

const curveOf = (m: MotorSpec): [number, number][] => m.times.map((t, i) => [t, m.thrusts[i]!]);

/** Every read of one case, in order; a design both refuse alike is read no further. */
async function runCase(c: FuzzCase, only?: Read): Promise<Map<Read, Outcome>> {
  const out = new Map<Read, Outcome>();
  const want = (r: Read) => only === undefined || only === r;
  const or = orSide(c);
  const astra = astraSide(c);
  const orBuilt = answer(() => (design(c, or), 'built'));
  const built = exact(
    orBuilt,
    answer(() => (design(c, astra), 'built')),
  );
  const refused = built.verdict === 'within' && orBuilt !== 'built';
  if (want('build')) out.set('build', refused ? { ...built, verdict: 'refusedAlike' } : built);
  if (built.verdict === 'outside' || refused) return out;
  if (want('checkExpressions')) {
    out.set(
      'checkExpressions',
      exact(
        answer(() => engine().checkExpressions(c.checks)),
        answer(() => astraBackend.checkExpressions(c.checks)),
      ),
    );
  }
  const curves = c.setup.motors.map((m) => curveOf(m.motor));
  if (want('motorStatistics')) {
    out.set(
      'motorStatistics',
      exact(
        curves.map((k) => answer(() => engine().motorStatistics(k))),
        curves.map((k) => answer(() => astraBackend.motorStatistics(k))),
      ),
    );
  }
  if (want('motorSimilarity') && curves.length > 1) {
    out.set(
      'motorSimilarity',
      exact(
        answer(() => engine().motorSimilarity(curves[0]!, curves[1]!)),
        answer(() => astraBackend.motorSimilarity(curves[0]!, curves[1]!)),
      ),
    );
  }
  for (const name of ['static', 'masses', 'parts', 'stages', 'sweep'] as const) {
    if (want(name)) out.set(name, await sectionRead(c, name));
  }
  if (want('worstThetaDeg')) out.set('worstThetaDeg', worstTheta(c));
  if (want('flight') || want('flightExpressions')) {
    const flight = await sectionRead(c, 'flight');
    if (want('flight')) out.set('flight', flight);
    if (want('flightExpressions')) out.set('flightExpressions', flightExpressions(c, flight));
  }
  if (want('batch') || want('batchExpressions')) {
    const batch = await sectionRead(c, 'batch');
    if (want('batch')) out.set('batch', batch);
    if (want('batchExpressions')) out.set('batchExpressions', batchExpressions(c, batch));
  }
  return out;
}

// ---- Shrinking ----

type Node = FuzzCase['tree']['components'][number];

/** Every smaller case one step away: a stage, a part, a part's key, an option, an expression or a motor fewer. */
function* smaller(c: FuzzCase): Generator<FuzzCase> {
  const clone = (): FuzzCase => JSON.parse(JSON.stringify(c)) as FuzzCase;
  const ids = new Set<string>();
  const walk = (nodes: Node[]) => {
    for (const n of nodes) {
      if (n.id) ids.add(n.id);
      walk(n.children ?? []);
    }
  };
  const prune = (x: FuzzCase): FuzzCase => {
    ids.clear();
    walk(x.tree.components);
    x.setup.motors = x.setup.motors.filter((m) => ids.has(m.mountId));
    x.setup.groundedStages = x.setup.groundedStages.filter((id) => ids.has(id));
    return x;
  };
  // The reads that fly nothing need no options, and the checks touch nothing else.
  {
    const x = clone();
    x.flight = {};
    x.batch = { base: {}, samples: [{}], metrics: [] };
    yield x;
  }
  if (c.checks.length) yield { ...clone(), checks: [] };
  if (Object.keys(c.models).length) yield { ...clone(), models: {} };
  // Whole stages first, then subtrees, then single keys: the big steps cut the most.
  for (let i = c.tree.components.length - 1; i > 0; i--) {
    const x = clone();
    x.tree.components.splice(i, 1);
    yield prune(x);
  }
  const paths: number[][] = [];
  const collect = (nodes: Node[], path: number[]) =>
    nodes.forEach((n, i) => {
      paths.push([...path, i]);
      collect(n.children ?? [], [...path, i]);
    });
  c.tree.components.forEach((s, i) => collect(s.children ?? [], [i]));
  const nodeAt = (x: FuzzCase, path: number[]): Node => {
    let n = x.tree.components[path[0]!]!;
    for (const i of path.slice(1)) n = n.children![i]!;
    return n;
  };
  for (const path of paths.reverse()) {
    const x = clone();
    const parent = nodeAt(x, path.slice(0, -1));
    parent.children!.splice(path[path.length - 1]!, 1);
    yield prune(x);
  }
  for (const k of Object.keys(c.models)) {
    const x = clone();
    delete (x.models as Record<string, unknown>)[k];
    yield x;
  }
  for (const k of Object.keys(c.flight)) {
    const x = clone();
    delete (x.flight as Record<string, unknown>)[k];
    delete (x.batch.base as Record<string, unknown> | undefined)?.[k];
    yield x;
  }
  for (let i = (c.flight.expressions ?? []).length - 1; i >= 0; i--) {
    const x = clone();
    x.flight.expressions!.splice(i, 1);
    if (x.batch.expressions) x.batch.expressions = x.batch.expressions.filter((_, k) => k !== i);
    if (!x.flight.expressions!.length) delete x.flight.expressions;
    yield x;
  }
  for (let i = c.batch.samples.length - 1; i > 0; i--) {
    const x = clone();
    x.batch.samples.splice(i, 1);
    yield x;
  }
  for (let i = c.checks.length - 1; i >= 0; i--) {
    const x = clone();
    x.checks.splice(i, 1);
    yield x;
  }
  for (let i = c.setup.motors.length - 1; i >= 0; i--) {
    const x = clone();
    if (x.setup.motors[i]!.ignition) {
      delete x.setup.motors[i]!.ignition;
      yield x;
    }
  }
  for (const path of [...c.tree.components.map((_, i) => [i]), ...paths]) {
    const n = nodeAt(c, path.length === 1 ? path : path);
    for (const k of Object.keys(n)) {
      if (k === 'type' || k === 'id' || k === 'children') continue;
      const x = clone();
      delete (nodeAt(x, path) as Record<string, unknown>)[k];
      yield x;
    }
  }
}

/** What a difference is about: its path with indexes left out, and OpenRocket's text where it gave one (an error). */
const signature = (d: Difference | undefined): string =>
  d ? `${d.path.replace(/\.\d+/g, '.*')} ${typeof d.golden === 'string' ? d.golden.slice(0, 60) : ''}` : '';

/**
 * The smallest case found that keeps `read` outside with the same first difference (a smaller case can fail for another
 * reason), within a budget of tries and time.
 */
async function shrink(
  c: FuzzCase,
  read: Read,
  first: Difference | undefined,
): Promise<{ smallest: FuzzCase; tries: number }> {
  let best = c;
  let tries = 0;
  const until = Math.min(Date.now() + 90_000, deadline);
  for (let changed = true; changed && tries < 400 && Date.now() < until;) {
    changed = false;
    const now = JSON.stringify(best);
    for (const x of smaller(best)) {
      if (tries >= 400 || Date.now() >= until) break;
      // A step that removes what is already gone (the options of a case that has none) is no step.
      if (JSON.stringify(x) === now) continue;
      tries++;
      let o: Outcome | undefined;
      try {
        o = (await runCase(x, read)).get(read);
      } catch (e) {
        if (process.env.ASTRA_FUZZ_DEBUG) process.stderr.write(`shrink try ${tries} threw: ${String(e)}\n`);
        continue;
      }
      if (process.env.ASTRA_FUZZ_DEBUG) process.stderr.write(`shrink try ${tries}: ${o?.verdict}\n`);
      if (o?.verdict === 'outside' && signature(o.diffs[0]) === signature(first)) {
        best = x;
        changed = true;
        break;
      }
    }
  }
  return { smallest: best, tries };
}

// ---- The run ----

const tally = new Map<Read, Record<Verdict, number>>();
const found: string[] = [];
let cases = 0;
/** Cases past the budget, and the last case started. */
let notReached = 0;
/** Cases that took over 15 s, to keep the generator's flights short. */
const slow: string[] = [];
let last = -1;

function count(read: Read, v: Verdict): void {
  const r =
    tally.get(read) ??
    ({
      within: 0,
      refusedAlike: 0,
      tiedOrder: 0,
      shifted: 0,
      orWasm: 0,
      ownSpread: 0,
      equallyWorst: 0,
      outside: 0,
    } as Record<Verdict, number>);
  r[v]++;
  tally.set(read, r);
}

const caseFile = CASE_FILE ? resolve(web, CASE_FILE) : null;
const CASES: (() => FuzzCase)[] = !enabled
  ? []
  : caseFile
    ? [
        () => {
          const saved = JSON.parse(readFileSync(caseFile, 'utf8')) as { smallest?: FuzzCase; original?: FuzzCase };
          return saved.smallest ?? saved.original ?? (saved as unknown as FuzzCase);
        },
      ]
    : Array.from({ length: COUNT }, (_, i) => () => drawCase(SEED, START + i));

describe.runIf(enabled)('astra fuzz', () => {
  it.each(CASES.map((f, i) => [caseFile ? caseFile : `${SEED}:${START + i}`, f] as const))(
    '%s',
    async (label, make) => {
      if (Date.now() > deadline) {
        notReached++;
        return;
      }
      await load();
      const c = make();
      last = Math.max(last, Number(label.split(':')[1] ?? -1));
      cases++;
      // Straight to the log, so a run stopped mid-case names the case it was on.
      process.stderr.write(`fuzz case ${c.id}\n`);
      const began = Date.now();
      const outcomes = await runCase(c);
      const took = (Date.now() - began) / 1000;
      if (took > 15) slow.push(`${c.id} ${took.toFixed(0)} s`);
      const outside: string[] = [];
      for (const [read, o] of outcomes) {
        count(read, o.verdict);
        if (o.verdict !== 'outside') continue;
        const where = `${read}-${c.id.replace(':', '-')}`;
        const file = join(OUT, `${where}.json`);
        const small = SHRINK ? await shrink(c, read, o.diffs[0]) : { smallest: c, tries: 0 };
        const again = (await runCase(small.smallest, read)).get(read);
        const smallDiffs = again?.diffs ?? [];
        // Both answers in full for a section read, to triage from.
        const run = again as Partial<SectionRun> | undefined;
        const detail = run?.theirs ? { theirs: run.theirs, mine: run.mine } : undefined;
        mkdirSync(OUT, { recursive: true });
        writeFileSync(
          file,
          `${JSON.stringify({ read, diffs: o.diffs.slice(0, 8), smallDiffs: smallDiffs.slice(0, 8), tries: small.tries, smallest: small.smallest, original: c, detail }, null, 2)}\n`,
        );
        outside.push(`${read}: ${JSON.stringify(o.diffs.slice(0, 3))}`);
        // The first difference's path and OpenRocket's side of it, enough to group a run's finds by cause.
        const first = o.diffs[0];
        const sign = first ? `${first.path} ${JSON.stringify(first.golden ?? null).slice(0, 70)}` : '';
        found.push(`OUTSIDE ${read} ${label}: ${sign} | ${file}`);
      }
      expect(outside, `${label}: reads outside their bands`).toEqual([]);
    },
  );
});

afterAll(() => {
  if (!enabled) return;
  const verdicts: Verdict[] = [
    'within',
    'refusedAlike',
    'tiedOrder',
    'shifted',
    'orWasm',
    'ownSpread',
    'equallyWorst',
    'outside',
  ];
  const lines = [
    `astra fuzz: ${cases} cases (seed ${SEED}, ${START} to ${last}), ${notReached} past the budget`,
    ...[...tally].map(
      ([read, r]) =>
        `  ${read}: ${verdicts
          .filter((v) => r[v])
          .map((v) => `${r[v]} ${v}`)
          .join(', ')}`,
    ),
    ...found.map((f) => `  ${f}`),
  ];
  console.log(lines.join('\n'));
  // For the script, which sums the tallies of the runs it started side by side.
  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    join(OUT, `tally-${caseFile ? 'case' : `${SEED}-${START}`}.json`),
    JSON.stringify({ cases, last, notReached, slow, tally: Object.fromEntries(tally), found }),
  );
});
