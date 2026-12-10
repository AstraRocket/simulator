// astra's performance budgets (docs/ENGINE.md, "Performance"): one flight, and batches of 100 and 1000 samples on
// one worker, for a single stage, a dual deploy and a staged design. Run by `npm run bench:astra` alone, never in the
// unit suite, where other files share the machine. Each budget is several times the measured time, so a loaded
// machine passes and a change that makes astra several times slower fails. ASTRA_BENCH_OR=1 times or-wasm on the same
// work beside it, for the comparison that section records; that only prints.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../src/engine/vendor/astra/kernel';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { engine } from '../../src/engine/backend';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { EngineBackend, EngineDesign } from '../../src/engine/contract';
import type { BatchMetric, BatchRequest, SimulationOptions } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { FLOWN } from './expressionCases';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: 1_800_000, hookTimeout: 1_800_000 });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenario = (id: string): Scenario =>
  JSON.parse(readFileSync(join(scenarioDir, `${id}.json`), 'utf8')) as Scenario;

/** ms: one flight to the ground (the median), and a batch on one worker (the best of a few runs). */
interface Budget {
  flight: number;
  batch100: number;
  batch1000: number;
}

/**
 * About three times what was measured (Node, one worker, an otherwise idle machine; docs/ENGINE.md,
 * "Performance"), rounded up: 2.6 ms, 221 ms and 2.2 s; 2.9 ms, 175 ms and 1.7 s; 4.5 ms, 260 ms and 2.6 s.
 */
const BUDGETS: Record<string, Budget> = {
  'a-simple-model-rocket': { flight: 8, batch100: 700, batch1000: 7000 },
  'dual-parachute-deployment': { flight: 9, batch100: 550, batch1000: 5200 },
  'two-stage-high-power-rocket': { flight: 14, batch100: 800, batch1000: 8100 },
};

const METRICS: readonly BatchMetric[] = [
  'maxAltitude',
  'maxVelocity',
  'timeToApogee',
  'flightTime',
  'deploymentVelocity',
];

/** Samples as a sweep or a dispersion study varies them: wind, gusts, seed and rod angle. */
const request = (s: Scenario, n: number): BatchRequest => ({
  base: s.flight,
  samples: Array.from({ length: n }, (_, i): SimulationOptions => ({
    windAverage: i % 9,
    windStdDeviation: (i % 3) * 0.5,
    randomSeed: i,
    launchRodAngle: (i % 5) * 0.01,
  })),
  metrics: METRICS,
});

function setUp(design: EngineDesign, s: Scenario): EngineDesign {
  for (const { mountId, motor, ignition } of s.setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of s.setup.groundedStages) design.setStageActiveById(id, false);
  return design;
}

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

function time(run: () => unknown): number {
  const start = performance.now();
  run();
  return performance.now() - start;
}

/** A flight built and flown as the app's worker does, its median over runs after warm-ups. */
function flightMs(backend: EngineBackend, s: Scenario, runs: number, options: SimulationOptions = {}): number {
  const fly = () => {
    backend.reset();
    return setUp(backend.build(s.tree), s).simulate({ ...s.flight, ...options, series: 'summary' });
  };
  for (let i = 0; i < 3; i++) fly();
  return median(Array.from({ length: runs }, () => time(fly)));
}

/** A batch on one design, the best of `runs`. */
function batchMs(
  backend: EngineBackend,
  s: Scenario,
  n: number,
  runs: number,
  expressions?: BatchRequest['expressions'],
): number {
  const req = { ...request(s, n), expressions };
  const out: number[] = [];
  for (let i = 0; i < runs; i++) {
    out.push(
      time(() => {
        backend.reset();
        return backend.runBatch(setUp(backend.build(s.tree), s), req);
      }),
    );
  }
  return Math.min(...out);
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped */
async function loadWasmEngine(): Promise<any> {
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  const dir = fileURLToPath(new URL('../../public/engine/', import.meta.url));
  if (!g.TeaVM?.wasmGC) (0, eval)(readFileSync(join(dir, 'openrocket-engine.wasm-runtime.js'), 'utf8'));
  // The engine's log lines dropped, as the app's sink drops them: printed, they bury the timings.
  const drop = () => {};
  const installImports = (imports: Record<string, unknown>) => {
    imports.teavmConsole = { putcharStdout: drop, putcharStderr: drop };
  };
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')), { installImports })).exports;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Each design's timings, written to ASTRA_BENCH_OUT for scripts/astra-bench.mjs to print as one table. */
interface BenchRow {
  id: string;
  budget: Budget;
  astra: Budget;
  expressions: { flight: number; batch100: number };
  or?: Budget;
}
const rows: BenchRow[] = [];

afterAll(() => {
  if (process.env.ASTRA_BENCH_OUT) writeFileSync(process.env.ASTRA_BENCH_OUT, JSON.stringify(rows));
});

describe.runIf(process.env.ASTRA_BENCH === '1')('astra performance budgets', () => {
  it.each(Object.entries(BUDGETS))('%s', async (id, budget) => {
    const s = scenario(id);
    __setAstraKernelForTests(await loadKernel(astraKernelBytes()));
    const mine = {
      flight: flightMs(astraBackend, s, 20),
      batch100: batchMs(astraBackend, s, 100, 3),
      batch1000: batchMs(astraBackend, s, 1000, 2),
    };
    // The same with the 39 test expressions calculated in the flight (every operator, function, index and range).
    const withExpressions = {
      flight: flightMs(astraBackend, s, 20, { expressions: FLOWN }),
      batch100: batchMs(
        astraBackend,
        s,
        100,
        3,
        FLOWN.map((e) => ({ ...e, reduction: 'max' as const })),
      ),
    };
    const row: BenchRow = { id, budget, astra: mine, expressions: withExpressions };
    rows.push(row);
    if (process.env.ASTRA_BENCH_OR === '1') {
      __setEngineForTests((await loadWasmEngine()) as Parameters<typeof __setEngineForTests>[0]);
      const or = engine();
      row.or = {
        flight: flightMs(or, s, 20),
        batch100: batchMs(or, s, 100, 1),
        batch1000: batchMs(or, s, 1000, 1),
      };
      __setEngineForTests(null);
    }
    expect(mine.flight).toBeLessThanOrEqual(budget.flight);
    expect(mine.batch100).toBeLessThanOrEqual(budget.batch100);
    expect(mine.batch1000).toBeLessThanOrEqual(budget.batch1000);
  });
});
