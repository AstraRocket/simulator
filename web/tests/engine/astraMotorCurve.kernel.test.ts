// astra's motor statistics and similarity (kernel/src/front/sim/motor_curve.rs) against the facade's getMotorStatistics
// and getMotorSimilarity: or-js always, or-wasm with CONTRACT_WASM=1. Every curve of the bundled motor catalog, as
// stored and as the app finalizes it, and every pair of curves one catalog motor offers, plus a pair for each curve
// across the catalog, and hand-made edge cases (one point, no thrust, irregular grids, late starts, refused curves).
// Answers are held to the bit, and a refused curve to OpenRocket's message.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { astraHelpers } from '../../src/engine/vendor/astra/design';
import type { AstraKernel } from '../../src/engine/vendor/astra/kernel';
import { sharedAstraKernel } from '../testing/astraKernel';
import { finalizeSamples } from '../../src/services/motors/curveFinalize';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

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
/* eslint-enable @typescript-eslint/no-explicit-any */

type Curve = [number, number][];

let kernel: AstraKernel;
beforeAll(async () => {
  kernel = await sharedAstraKernel();
});
const motorStatistics = (curve: Curve) => astraHelpers.motorStatistics(kernel, curve);
const motorSimilarity = (a: Curve, b: Curve) => astraHelpers.motorSimilarity(kernel, a, b);

interface CatalogRow {
  manufacturer: string;
  designation: string;
  curves?: { samples: Curve }[];
}

const CATALOG = JSON.parse(
  readFileSync(join(__dirname, '../../public/data/motors.generated.json'), 'utf8'),
) as CatalogRow[];

const pts = (times: number[], thrusts: number[]): Curve => times.map((t, i) => [t, thrusts[i]!]);

/** Hand-made curves: the shapes the catalog lacks, and the ones OpenRocket refuses. */
const EDGES: Record<string, Curve> = {
  empty: [],
  'one point': [[0, 5]],
  'two points': pts([0, 1], [0, 10]),
  'no thrust': pts([0, 0.5, 1], [0, 0, 0]),
  'no thrust, two points': pts([0, 1], [0, 0]),
  'flat thrust': pts([0, 1, 2], [10, 10, 10]),
  'starts and ends thrusting': pts([0, 0.2, 1.5], [30, 50, 40]),
  spike: pts([0, 0.001, 0.002, 3], [0, 1000, 0, 0]),
  'zero thrust between burns': pts([0, 0.1, 0.5, 0.6, 1, 1.1, 2], [0, 20, 20, 0, 0, 15, 0]),
  'irregular grid': pts([0, 1e-6, 0.013, 0.4, 0.4000001, 2.7, 9.99], [0, 3, 80, 41, 40, 2, 0]),
  'plateau at 5%': pts([0, 0.1, 0.2, 0.3, 1, 1.1, 1.2], [0, 5, 5, 100, 100, 5, 5]),
  'long burn': pts([0, 1, 500, 990, 1001], [0, 100, 90, 10, 0]),
  'past the 1000 s window': pts([0, 999.995, 1500], [0, 10, 0]),
  'start just after zero': pts([4e-9, 0.5, 1], [0, 10, 0]),
  'start just before zero': pts([-4e-9, 0.5, 1], [0, 10, 0]),
  'late start': pts([0.026, 0.5, 1], [0.039, 10, 0]),
  'repeated time': pts([0, 0.5, 0.5, 1], [0, 10, 12, 0]),
  'falling time': pts([0, 0.5, 0.4, 1], [0, 10, 12, 0]),
  'negative thrust': pts([0, 0.5, 1], [0, -1, 0]),
  'NaN thrust': pts([0, 0.5, 1], [0, Number.NaN, 0]),
  'infinite time': pts([0, 0.5, Infinity], [0, 10, 0]),
  'thrust over the maximum': pts([0, 0.5, 1], [0, 1e7 + 1, 0]),
  'thrust at the maximum': pts([0, 0.5, 1], [0, 1e7, 0]),
  'huge times': pts([0, 1e300, 1.7e308], [0, 1e7, 0]),
  'tiny times': pts([0, 1e-300, 2e-300], [0, 5, 0]),
  // The burn starts between two times 1e-9 apart, which MathUtil.map reads as one.
  'times a billionth apart': pts([0, 1, 1 + 1e-9, 2], [0, 0, 100, 0]),
  'thrusts a billionth apart at 5%': pts([0, 1, 2, 3], [0, 4.99999999, 5, 100]),
};

/** The facade's answer as the adapter parses it, or its error envelope's message. */
function facadeStatistics(or: { getMotorStatistics(t: number[], f: number[]): string }, curve: Curve): unknown {
  const raw = or.getMotorStatistics(
    curve.map((p) => p[0]),
    curve.map((p) => p[1]),
  );
  const parsed = JSON.parse(raw) as { error?: string };
  return parsed.error !== undefined ? { error: parsed.error } : parsed;
}

function astraStatistics(curve: Curve): unknown {
  try {
    return motorStatistics(curve);
  } catch (e) {
    return { error: (e as Error).message };
  }
}

function similarityOf(read: () => number): unknown {
  try {
    return read();
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Every figure to the bit (Object.is, so -0 and 0 differ), and every message to the character. */
const same = (a: unknown, b: unknown): boolean =>
  typeof a === 'number' && typeof b === 'number' ? Object.is(a, b) : JSON.stringify(a) === JSON.stringify(b);

describe.each(TARGETS)('astra motor reads on $id', (target) => {
  it('gives the statistics of every catalog curve and edge case to the bit', async () => {
    const or = await target.load();
    const curves: [string, Curve][] = [];
    for (const row of CATALOG) {
      (row.curves ?? []).forEach((c, i) => {
        const name = `${row.manufacturer} ${row.designation} #${i}`;
        curves.push([`${name} stored`, c.samples], [`${name} finalized`, finalizeSamples(c.samples)]);
      });
    }
    curves.push(...Object.entries(EDGES));
    const off: string[] = [];
    let answered = 0;
    let refused = 0;
    for (const [name, curve] of curves) {
      const want = facadeStatistics(or, curve) as Record<string, unknown>;
      const got = astraStatistics(curve) as Record<string, unknown>;
      if ('error' in want) refused++;
      else answered++;
      const keys = [...new Set([...Object.keys(want), ...Object.keys(got)])];
      if (keys.some((k) => !same(want[k], got[k]))) {
        off.push(`${name}: OpenRocket ${JSON.stringify(want)}, astra ${JSON.stringify(got)}`);
      }
    }
    console.info(
      `${target.id}: statistics of ${curves.length} curves (${answered} answered, ${refused} refused), ` +
        `${off.length} apart`,
    );
    expect(off.slice(0, 8)).toEqual([]);
  });

  it('gives the similarity of every pair one motor offers, a pair per curve across the catalog and the edge cases to the bit', async () => {
    const or = await target.load();
    const all: [string, Curve][] = CATALOG.flatMap((row) =>
      (row.curves ?? []).map((c, i): [string, Curve] => [
        `${row.manufacturer} ${row.designation} #${i}`,
        finalizeSamples(c.samples),
      ]),
    );
    const pairs: [string, Curve, Curve][] = [];
    for (const row of CATALOG) {
      const cs = (row.curves ?? []).map((c) => finalizeSamples(c.samples));
      for (let i = 0; i < cs.length; i++) {
        for (let j = i + 1; j < cs.length; j++) {
          pairs.push([`${row.manufacturer} ${row.designation} #${i} / #${j}`, cs[i]!, cs[j]!]);
        }
      }
    }
    const sameMotor = pairs.length;
    for (let i = 0; i < all.length; i++) {
      const [na, a] = all[i]!;
      const [nb, b] = all[(i * 7919 + 1) % all.length]!;
      pairs.push([`${na} / ${nb}`, a, b]);
    }
    const crossCatalog = pairs.length - sameMotor;
    const reference = EDGES['two points']!;
    for (const [name, curve] of Object.entries(EDGES)) {
      pairs.push([`${name} / two points`, curve, reference], [`two points / ${name}`, reference, curve]);
    }
    pairs.push(['no thrust / no thrust', EDGES['no thrust']!, EDGES['no thrust, two points']!]);
    pairs.push(['one point / empty', EDGES['one point']!, EDGES.empty!]);
    const off: string[] = [];
    let refused = 0;
    let worst = 0;
    for (const [name, a, b] of pairs) {
      const want = similarityOf(
        () =>
          or.getMotorSimilarity(
            a.map((p) => p[0]),
            a.map((p) => p[1]),
            b.map((p) => p[0]),
            b.map((p) => p[1]),
          ) as number,
      );
      const got = similarityOf(() => motorSimilarity(a, b));
      if (typeof want !== 'number') refused++;
      if (typeof want === 'number' && typeof got === 'number' && want !== got) {
        worst = Math.max(worst, Math.abs(want - got));
      }
      if (!same(want, got)) off.push(`${name}: OpenRocket ${JSON.stringify(want)}, astra ${JSON.stringify(got)}`);
    }
    console.info(
      `${target.id}: similarity of ${pairs.length} pairs (${sameMotor} within one motor, ${crossCatalog} across the ` +
        `catalog, ${pairs.length - sameMotor - crossCatalog} edge cases; ${refused} refused), ${off.length} apart, ` +
        `largest difference ${worst}`,
    );
    expect(off.slice(0, 8)).toEqual([]);
  });
});
