// astra's performance budgets (docs/ENGINE_PROPOSAL.md, slice 4g): one flight, and batches of 100 and 1000 samples on
// one worker, for a single stage, a dual deploy and a staged design. Run by `npm run bench:astra` alone, never in the
// unit suite, where other files share the machine. Each budget is several times the measured time, so a loaded
// machine passes and a change that makes astra several times slower fails. ASTRA_BENCH_OR=1 times or-wasm on the same
// work beside it, for the comparison the proposal records; that only prints.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { loadKernel } from '../../../engine-astra/ts/kernel';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { engine } from '../../src/engine/backend';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { EngineBackend, EngineDesign } from '../../src/engine/contract';
import type { BatchMetric, BatchRequest, SimulationOptions } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { FLOWN } from './expressionCases';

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
 * About three times what was measured (Node, one worker, an otherwise idle machine; docs/ENGINE_PROPOSAL.md, slice
 * 4g), rounded up: 7.5 ms, 638 ms and 6.4 s; 8.1 ms, 420 ms and 4.2 s; 18.6 ms, 663 ms and 6.8 s.
 */
const BUDGETS: Record<string, Budget> = {
  'a-simple-model-rocket': { flight: 25, batch100: 2000, batch1000: 20_000 },
  'dual-parachute-deployment': { flight: 25, batch100: 1300, batch1000: 13_000 },
  'two-stage-high-power-rocket': { flight: 60, batch100: 2000, batch1000: 21_000 },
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
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

describe.runIf(process.env.ASTRA_BENCH === '1')('astra performance budgets', () => {
  it.each(Object.entries(BUDGETS))('%s', async (id, budget) => {
    const s = scenario(id);
    __setAstraKernelForTests(
      await loadKernel(readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)))),
    );
    const mine = {
      flight: flightMs(astraBackend, s, 20),
      batch100: batchMs(astraBackend, s, 100, 3),
      batch1000: batchMs(astraBackend, s, 1000, 2),
    };
    console.info(
      `astra ${id}: flight ${mine.flight.toFixed(1)} ms, batch of 100 ${mine.batch100.toFixed(0)} ms, ` +
        `batch of 1000 ${mine.batch1000.toFixed(0)} ms`,
    );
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
    console.info(
      `astra ${id} with ${FLOWN.length} expressions: flight ${withExpressions.flight.toFixed(1)} ms, ` +
        `batch of 100 ${withExpressions.batch100.toFixed(0)} ms`,
    );
    if (process.env.ASTRA_BENCH_OR === '1') {
      __setEngineForTests((await loadWasmEngine()) as Parameters<typeof __setEngineForTests>[0]);
      const or = engine();
      const theirs = {
        flight: flightMs(or, s, 20),
        batch100: batchMs(or, s, 100, 1),
        batch1000: batchMs(or, s, 1000, 1),
      };
      console.info(
        `or-wasm ${id}: flight ${theirs.flight.toFixed(1)} ms, batch of 100 ${theirs.batch100.toFixed(0)} ms, ` +
          `batch of 1000 ${theirs.batch1000.toFixed(0)} ms`,
      );
      __setEngineForTests(null);
    }
    expect(mine.flight).toBeLessThanOrEqual(budget.flight);
    expect(mine.batch100).toBeLessThanOrEqual(budget.batch100);
    expect(mine.batch1000).toBeLessThanOrEqual(budget.batch1000);
  });
});
