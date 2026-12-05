// astra's batch runner (kernel/src/sim/batch.rs) through the contract's runBatch. Every sample of a batch must be the
// single flight's summary to the bit: each scenario flies a batch that varies what samples vary (wind, gusts, seed,
// rod, step, stepper, Rogers Kbf carried from sample to sample, site conditions, a lookup table, the rail exit
// probe, a maximum time, and options the front end refuses), and the same samples flown one by one through simulate
// (batchBySimulating) must give the same figures and errors. A batch split into any number of shares, each flown on
// a fresh design as a worker flies it, must give the same answer in the same order. A batch's custom expressions,
// reduced by the kernel as they fly, must be each flight's series reduced, to the bit.
//
// The kernel's own batch golden (kernel/tests/batch_golden.rs) flies batches recorded here natively; the WASM build
// must print the same lines. ASTRA_WRITE_BATCH_FIXTURES=1 rewrites the recorded buffers (after a layout change), then
// `ASTRA_WRITE_GOLDEN=1 cargo test --test batch_golden` in engine-astra/kernel the golden.
//
// Against OpenRocket, the contract suite's batch section holds astra's runBatch to the flight bands.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadKernel, type AstraKernel } from '../../../engine-astra/ts/kernel';
import { buildAstraDesign } from '../../../engine-astra/ts/design';
import { BatchResultRow, STATUS_OK } from '../../../engine-astra/ts/layout.generated';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { batchBySimulating, batchChunks, mergeBatchChunks } from '../../src/engine/batch';
import type { EngineDesign } from '../../src/engine/contract';
import type {
  BatchExpression,
  BatchMetric,
  BatchRequest,
  ExpressionReduction,
  SimulationOptions,
} from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { expr, FLOWN } from './expressionCases';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenarios: Scenario[] = readdirSync(scenarioDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')) as Scenario);

const kernelBytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));
let kernel: AstraKernel;

beforeAll(async () => {
  kernel = await loadKernel(kernelBytes);
  __setAstraKernelForTests(kernel);
});

const METRICS: readonly BatchMetric[] = [
  'maxAltitude',
  'maxVelocity',
  'maxAcceleration',
  'maxMachNumber',
  'timeToApogee',
  'flightTime',
  'groundHitVelocity',
  'launchRodVelocity',
  'deploymentVelocity',
  'optimumDelay',
];

/** What samples of one design vary. Rogers Kbf set by one sample stays set for those after it, as on a design. */
const SAMPLES: SimulationOptions[] = [
  {},
  { windAverage: 0 },
  { windAverage: 6, windStdDeviation: 1.5, randomSeed: 7 },
  { launchRodAngle: 0.08, launchRodDirection: 1.2 },
  { launchRodLength: 2.5, timeStep: 0.02 },
  { rogersKbf: true },
  { windAverage: 3 },
  { rogersKbf: false, stepper: 'rk6' },
  { stepper: 'rk9' as SimulationOptions['stepper'] },
  { railExitMinSpeed: 15 },
  { dragLookup: ['Mach,AoA,CD', '0,0,0.5', '0,10,0.8', '1,0,0.7', '1,10,1.1', '3,0,0.4'] },
  { temperature: 300, pressure: 99000, launchAltitude: 400 },
  { maxTime: 3 },
  {
    windLevels: [
      { altitude: 0, speed: 2, direction: 1, stddev: 0 },
      { altitude: 100, speed: 3, direction: 1.2, stddev: 0.5 },
    ],
  },
];

const requestFor = (s: Scenario, samples = SAMPLES): BatchRequest => ({ base: s.flight, samples, metrics: METRICS });

const REDUCTIONS: readonly ExpressionReduction[] = ['max', 'min', 'final', 'apogee'];

/**
 * The flown expressions, each reduced as `shift` turns the reductions, then a repeated symbol and a fault (each null),
 * and an expression in `base` that the batch leaves out.
 */
const expressionsFor = (shift: number): BatchExpression[] => [
  ...FLOWN.map((e, i) => ({ ...e, reduction: REDUCTIONS[(i + shift) % REDUCTIONS.length]! })),
  { ...expr('KE', 'h'), reduction: 'max' },
  { ...expr('BAD', 'nope'), reduction: 'final' },
];

function setUp(design: EngineDesign, setup: Scenario['setup']): EngineDesign {
  for (const { mountId, motor, ignition } of setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of setup.groundedStages) design.setStageActiveById(id, false);
  return design;
}

/** A design as a worker builds one: fresh, from the scenario's tree and setup. */
const fresh = (s: Scenario): EngineDesign => setUp(astraBackend.build(s.tree), s.setup);

describe('an astra batch', () => {
  it.each(scenarios.map((s) => [s.id, s] as const))(
    'is each sample flown alone through simulate, to the bit: %s',
    (_id, s) => {
      const request = requestFor(s);
      const mine = astraBackend.runBatch(fresh(s), request);
      const alone = batchBySimulating(fresh(s), request);
      // toEqual compares numbers with Object.is: equal doubles are the same bits.
      expect(mine).toEqual(alone);
      expect(mine.filter((r) => 'error' in r)).toEqual([{ error: 'Unknown stepper: rk9 (expected rk4 or rk6)' }]);
    },
  );

  it.each(
    [
      'a-simple-model-rocket',
      'dual-parachute-deployment',
      'two-stage-high-power-rocket',
      'parallel-booster-staging',
    ].map((id) => [id, scenarios.find((s) => s.id === id)!] as const),
  )('is the same split across any number of workers, in sample order: %s', (_id, s) => {
    const request = requestFor(s);
    const whole = astraBackend.runBatch(fresh(s), request);
    for (const workers of [2, 3, 4, 7, SAMPLES.length, 64]) {
      const shares = batchChunks(request, workers);
      expect(shares.length).toBe(Math.min(workers, SAMPLES.length));
      expect(mergeBatchChunks(shares.map((share) => astraBackend.runBatch(fresh(s), share)))).toEqual(whole);
    }
  });

  // The kernel reduces each expression as it flies, keeping no series; batchBySimulating reduces the single flight's
  // series (reduceExpressions). Each figure must be the same bits, every other figure unchanged by the expressions.
  it.each(scenarios.map((s) => [s.id, s] as const))(
    "reduces its expressions to the single flight's series reduced, to the bit: %s",
    (id, s) => {
      const shift = scenarios.indexOf(s);
      const request: BatchRequest = {
        ...requestFor(s),
        base: { ...s.flight, expressions: [expr('IGNORED', 'h')] },
        expressions: expressionsFor(shift),
      };
      const mine = astraBackend.runBatch(fresh(s), request);
      expect(mine).toEqual(batchBySimulating(fresh(s), request));
      // The other figures are the batch's without expressions.
      const plain = astraBackend.runBatch(fresh(s), requestFor(s));
      expect(mine.map((r) => ('figures' in r ? r.figures : r))).toEqual(
        plain.map((r) => ('figures' in r ? r.figures : r)),
      );
      const flown = mine.find((r) => 'figures' in r)!;
      if (!('expressions' in flown)) throw new Error(`${id}: no expression figures`);
      // The repeated symbol and the fault have no figure; random(0) is 0 wherever it is reduced.
      expect(flown.expressions!.slice(-2)).toEqual([null, null]);
      expect(flown.expressions![FLOWN.findIndex((e) => e.symbol === 'AJ')]).toBe(0);
    },
  );

  it('reduces each expression by each reduction, to the bit', () => {
    const s = scenarios.find((x) => x.id === 'two-stage-high-power-rocket')!;
    for (let shift = 0; shift < REDUCTIONS.length; shift++) {
      const request: BatchRequest = { ...requestFor(s, SAMPLES.slice(0, 4)), expressions: expressionsFor(shift) };
      expect(astraBackend.runBatch(fresh(s), request)).toEqual(batchBySimulating(fresh(s), request));
    }
  });
});

/** The batches the kernel's golden records, by scenario: one stage, dual deploy, staged, boosters, pods, a cluster. */
const GOLDEN = [
  'a-simple-model-rocket',
  'dual-parachute-deployment',
  'two-stage-high-power-rocket',
  'three-stage-low-power-rocket',
  'parallel-booster-staging',
  'pods-powered-with-recovery-deployment',
  'clustered-motors',
];

const batchesDir = fileURLToPath(new URL('../../../engine-astra/kernel/tests/batches/', import.meta.url));

/** A recorded batch whose samples also reduce the flown expressions. */
const EXPRESSION_BATCH = 'two-stage-high-power-rocket';

/**
 * kernel/tests/batch_golden.rs's line: each sample's status, how many were flown again, FNV-1a over the answer but the
 * failure weight of each row that flew (only a failed sample sets it).
 */
function goldenLine(name: string, bytes: Uint8Array, count: number): string {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const field = (i: number, f: keyof typeof BatchResultRow.fields) =>
    view.getUint32(i * BatchResultRow.size + BatchResultRow.fields[f].offset, true);
  const size = BatchResultRow.size;
  const weight = BatchResultRow.fields.failureW.offset;
  const skipped = (i: number) =>
    i < count * size &&
    i % size >= weight &&
    i % size < weight + 8 &&
    field(Math.floor(i / size), 'status') === STATUS_OK;
  let h = 0xcbf29ce484222325n;
  bytes.forEach((b, i) => {
    if (!skipped(i)) h = BigInt.asUintN(64, (h ^ BigInt(b)) * 0x100000001b3n);
  });
  const statuses = Array.from({ length: count }, (_, i) => field(i, 'status'));
  const flownAgain = Array.from({ length: count }, (_, i) => field(i, 'flownAgain')).filter((r) => r !== 0).length;
  return `${name} samples=${count} statuses=${statuses.join(',')} flown_again=${flownAgain} fnv=${h.toString(16).padStart(16, '0')}`;
}

describe('the batch golden: the WASM build against the native one', () => {
  it('flies the recorded buffers to the lines the native build printed, no sample flown again in full', () => {
    const write = process.env.ASTRA_WRITE_BATCH_FIXTURES === '1';
    if (write) mkdirSync(batchesDir, { recursive: true });
    const lines: string[] = [];
    const batches = [
      ...GOLDEN.map((id) => [id, id] as const),
      [`${EXPRESSION_BATCH}-expressions`, EXPRESSION_BATCH] as const,
    ];
    for (const [name, id] of batches.sort(([a], [b]) => (a < b ? -1 : 1))) {
      const s = scenarios.find((k) => k.id === id)!;
      const design = buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' });
      for (const { mountId, motor, ignition } of s.setup.motors) {
        design.setMotorById(mountId, motor);
        if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
      }
      for (const stage of s.setup.groundedStages) design.setStageActiveById(stage, false);
      const request = name === id ? requestFor(s) : { ...requestFor(s), expressions: expressionsFor(0) };
      const buffers = design.batchBuffers(request);
      const modelsFile = join(batchesDir, `${name}.models.bin`);
      const samplesFile = join(batchesDir, `${name}.samples.bin`);
      if (write) {
        writeFileSync(modelsFile, buffers.models);
        writeFileSync(samplesFile, buffers.samples);
      } else {
        // The recorded buffers are what the front end compiles today.
        const rerun = `${name}: rerun with ASTRA_WRITE_BATCH_FIXTURES=1`;
        expect(new Uint8Array(readFileSync(modelsFile)), rerun).toEqual(buffers.models);
        expect(new Uint8Array(readFileSync(samplesFile)), rerun).toEqual(buffers.samples);
      }
      const { bytes, rows } = kernel.batch(buffers.models, buffers.samples, buffers.count, buffers.expressions);
      expect(rows.map((r) => r.flownAgain)).toEqual(rows.map(() => 0));
      lines.push(goldenLine(name, bytes, buffers.count));
    }
    if (write) return;
    const golden = readFileSync(join(batchesDir, 'golden.txt'), 'utf8').replace(/\r\n/g, '\n');
    expect(`${lines.join('\n')}\n`).toBe(golden);
  });
});
