// astra's custom expressions (engine-astra/ts/expressions/, kernel/src/sim/expressions.rs) against OpenRocket's, live
// on or-js, and on or-wasm too with CONTRACT_WASM=1:
//   - the grammar: checkExpressions on lists of symbols and formulas, every answer OpenRocket's;
//   - the calculation: the kernel's evaluator replayed over OpenRocket's own flight data gives OpenRocket's series to
//     the bit but where libm's functions part from the browser's Math in the last bit, and where the TeaVM runtime
//     computes a function its own way (probe expressions recover where the listener ran, the time step then, and
//     which types the branch had);
//   - the flights: astra's flight records each series at the same points, with the types the branch has from the
//     same points, and the values follow the flight (engine-astra/DIVERGENCE.md for how far the flights differ);
//   - the batch: astra's expression figures follow OpenRocket's as far as the flights do.
// cspell:ignore ſtdev
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign, type AstraDesign } from '../../../engine-astra/ts/design';
import { checkExpressions as astraCheck } from '../../../engine-astra/ts/expressions/expressions';
import { loadKernel, type AstraKernel, type FlightRowValues, type ReplayRow } from '../../../engine-astra/ts/kernel';
import {
  EXPRESSION_SYMBOLS,
  FlightRow,
  STORED_ACCELERATION,
  STORED_CONDITIONS,
  STORED_CORIOLIS,
  STORED_DATA,
  STORED_FORCES,
  STORED_MASS,
  STORED_MOTOR_MASS,
  STORED_PAST_GUIDE,
  STORED_STABILITY,
} from '../../../engine-astra/ts/layout.generated';
import { engine } from '../../src/engine/backend';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { __setEngineForTests, checkExpressions } from '../../src/engine/backends/openrocket/openRocketEngine';
import { batchBySimulating } from '../../src/engine/batch';
import type { EngineDesign } from '../../src/engine/contract';
import type { BatchExpression, ExpressionReduction, FlightResult, FlightSeries } from '../../src/engine/types';
import type { CustomExpression } from '../../src/services/flight/customExpressions';
import type { Scenario } from '../contract/scenario';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { expr, FLOWN } from './expressionCases';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 2, hookTimeout: KERNEL_TEST_TIMEOUT_MS * 2 });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenarios: Scenario[] = readdirSync(scenarioDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')) as Scenario);

const kernelBytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));
let kernel: AstraKernel;

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped */
/** tests/contract's loadWasmEngine: the committed WASM-GC build, loaded from bytes. */
async function loadWasmEngine(): Promise<any> {
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  const dir = fileURLToPath(new URL('../../public/engine/', import.meta.url));
  if (!g.TeaVM?.wasmGC) (0, eval)(readFileSync(join(dir, 'openrocket-engine.wasm-runtime.js'), 'utf8'));
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

beforeAll(async () => {
  __setEngineForTests(await loadEngine());
  kernel = await loadKernel(kernelBytes);
  __setAstraKernelForTests(kernel);
});
afterAll(() => __setEngineForTests(null));

/** Formulas, each checked alone under the symbol X. */
const FORMULAS: string[] = [
  // Numbers, signs and precedence.
  '1',
  '1+2*3',
  '-1',
  ' -1',
  '+1',
  '1 2',
  '1.',
  '.5',
  '.',
  '1.2.3',
  '..',
  '1e5',
  '2^-2',
  '-2^2',
  '2^3^2',
  '1--1',
  '1-+1',
  '1*-1',
  '(-1)',
  '[-1]',
  '1-',
  '*1',
  '1**2',
  '%1',
  '1%',
  '\t1',
  '1 +1',
  '1 +1',
  '١',
  // Brackets.
  '(1',
  '1)',
  ')(',
  '()',
  '(1)(2)',
  '[1]',
  '([1)]',
  '{1}',
  '(1]',
  '((1))',
  '[[1]]',
  // Variables.
  'h',
  'H',
  't+h',
  'Vt^2*m/2',
  'α*2',
  'CNα',
  'Cdm_aero+1',
  'dΦ+dθ+dΨ',
  'θl+θw+ωn+ζ+ρ+φ+λ+Θ+Φ',
  'tc',
  'CζΨ',
  'Fta',
  'h_x',
  '_h',
  '$ABC',
  'x',
  'hh',
  // Functions.
  'sin(t)',
  'SIN(t)',
  'Sin(t)',
  'sin t',
  'sin(t',
  'sin()',
  'sin',
  'sin(1,2)',
  'abs(-t)',
  'round(h)',
  'random(1)',
  'log10(h+1)',
  'expm1(h)',
  'cbrt(-8)',
  'sinh(1)+cosh(1)+tanh(1)',
  'floor(h)+ceil(h)+sqrt(h)+exp(1)+log(h)',
  'asin(0.5)+acos(0.5)+atan(1)+tan(1)',
  'mean(h)',
  'MEAN(h)',
  'mean(1,2)',
  'lclip(h,5)',
  'lclip(h)',
  'lclip(h,5,6)',
  'lclip(h,5)+1',
  'uclip(h,5)',
  'binf(h[0:t],1)',
  'binf(h[0:t],10,100)',
  'tnear(h[0:t],100)',
  'trapz(Vz[0:t])',
  'max(Vt[0:t])',
  'min(At[0:5])',
  'var(h[0:t])+stdev(h[0:t])+rms(h[0:t])',
  'a,b',
  '1,2',
  '(1,2)',
  // Indexes and ranges.
  'h[1]',
  'h[t-1]',
  'h[t[1]]',
  'h[1:2]',
  't[0:t]',
  'h[0:h]',
  'h[1:]',
  'h[:2]',
  'h[:]',
  'h[ : ]',
  'mean(h[0:t])',
  'h[1]+h[1]',
  'Vt[1]',
  'ha[1]',
  'xh[1]',
  'h[[1]]',
  'h[(1]',
  'h[1]]',
  'h[1',
  'h]1[',
  'h[1:2:3]',
  'h[sin(1)]',
  'h[mean(h[0:t])]',
  'h[x]',
  'h[1:x]',
  'Cdm_aero[0:t]',
  // Refused characters.
  'h:1',
  '#1',
  '$1',
  'h=1',
  'h{1}',
  ' ',
  '',
  'h & 1',
  'h@1',
  'h"1',
  'h\n+1',
];

/** Symbols, each checked alone with the formula 1. */
const SYMBOLS: string[] = [
  'X',
  '',
  ' ',
  ' X ',
  'x1',
  'x_y',
  '_',
  'α',
  'sin',
  'SIN',
  'Mean',
  'lclip',
  'log10',
  'h',
  'Vt',
  'Fta',
  'tc',
  'CζΨ',
  'ſtdev',
  'K',
  '$X',
  'a b',
  'é',
];

/** Lists whose expressions read the ones before them. */
const LISTS: CustomExpression[][] = [
  [expr('A', 'h'), expr('B', 'A*2'), expr('C', 'B[1]'), expr('D', 'mean(C[0:t])')],
  [expr('A', 'B'), expr('B', '1')],
  [expr('A', '1'), expr('A', '2')],
  [expr('A', 'nope'), expr('B', 'A+1'), expr('C', 'A[0:t]')],
  [expr('h', 'h[1]'), expr('h', 'h'), expr('X', 'X')],
  [expr('A', '1'), expr('B', 'A[0:A]'), expr('C', 'B[A:t]'), expr('D', 'A[A]')],
  [expr('Fta', 'Ft'), expr('B', 'Fta*2'), expr('C', 'Fta[0:t]')],
  [expr('sin', '1'), expr('B', 'sin')],
  [expr('A1', '1'), expr('B', 'A1')],
  [expr(' A ', 't'), expr('B', 'A'), expr('A', '1')],
];

describe('the grammar: checkExpressions answers as OpenRocket does', () => {
  it.each(FORMULAS.map((f) => [JSON.stringify(f), f] as const))('formula %s', (_label, formula) => {
    const list = [expr('X', formula)];
    expect(astraCheck(list)).toEqual(checkExpressions(list));
  });

  it.each(SYMBOLS.map((s) => [JSON.stringify(s), s] as const))('symbol %s', (_label, symbol) => {
    const list = [expr(symbol, '1')];
    expect(astraCheck(list)).toEqual(checkExpressions(list));
  });

  it.each(LISTS.map((l, i) => [i, l] as const))('list %i', (_i, list) => {
    expect(astraCheck(list)).toEqual(checkExpressions(list));
  });

  it("names a variable like a function by Java's equalsIgnoreCase, where the TeaVM runtime compares lower case", () => {
    // A long s upper-cases to S: java.lang.String finds the symbol is OpenRocket's stdev, and every formula built after
    // it fails; the TeaVM builds lower-case both letters only, and do not (engine-astra/DIVERGENCE.md).
    const list = [expr('ſtdev', '1'), expr('Y', '1')];
    expect(checkExpressions(list)[1]).toEqual({ symbol: null, expression: null });
    expect(astraCheck(list)[1]).toEqual({ symbol: null, expression: 'formula' });
  });

  it('through the backend, with no kernel asked', () => {
    const list = [expr('KE', '0.5*m*Vt^2'), expr('BAD', 'nope'), expr('h', '1'), expr('MK', 'mean(KE[0:t])')];
    expect(astraBackend.checkExpressions(list)).toEqual(checkExpressions(list));
    expect(astraBackend.checkExpressions(list)).toEqual([
      { symbol: null, expression: null },
      { symbol: null, expression: 'formula' },
      { symbol: 'taken', expression: null },
      { symbol: null, expression: null },
    ]);
  });
});

/** The probes, flown after: where the listener ran, its time step then, and each STORED_* part's first point. */
const STORED_PROBES: [number, string][] = [
  [STORED_DATA, 'Ft'],
  [STORED_CORIOLIS, 'Ac'],
  [STORED_ACCELERATION, 'At'],
  [STORED_MASS, 'm'],
  [STORED_MOTOR_MASS, 'mp'],
  [STORED_CONDITIONS, 'M'],
  [STORED_FORCES, 'Cd'],
  [STORED_PAST_GUIDE, 'Cp'],
  [STORED_STABILITY, 'S'],
];
// A range of a type the branch lacks is unknown, and tnear of it NaN; of one it has, a time.
const PROBES: CustomExpression[] = [
  expr('POSTED', 't'),
  expr('ZDT', 'dt'),
  ...STORED_PROBES.map(([bit, s]) =>
    expr(
      `STORED_${bit}`.replace(/\d/g, (d) => 'abcdefghij'[+d]!),
      `tnear(${s}[0:t],0)`,
    ),
  ),
];
const probeKey = (bit: number) => `$STORED_${bit}`.replace(/\d/g, (d) => 'abcdefghij'[+d]!);

/** OpenRocket's named channels by the symbol they carry. */
const NAMED: Record<string, string> = {
  t: 'time',
  h: 'altitude',
  Vt: 'velocity',
  At: 'acceleration',
  m: 'mass',
  Ft: 'thrust',
  Fd: 'drag',
  M: 'mach',
  S: 'stability',
  Cp: 'cpLocation',
  Cg: 'cgLocation',
  α: 'aoa',
};

const num = (v: number | null | undefined): number => (typeof v === 'number' ? v : Number.NaN);

/** The FlightRow column of each built-in type, in EXPRESSION_SYMBOLS' order (the yaw damping coefficient has none). */
const COLUMNS: readonly (keyof FlightRowValues | null)[] = [
  'time',
  'altitude',
  'altitudeAboveSea',
  'velocityZ',
  'accelerationZ',
  'accelerationBodyZ',
  'velocityTotal',
  'accelerationTotal',
  'positionX',
  'accelerationX',
  'accelerationBodyX',
  'positionY',
  'accelerationY',
  'accelerationBodyY',
  'positionXy',
  'positionDirection',
  'velocityXy',
  'accelerationXy',
  'latitude',
  'longitude',
  'gravity',
  'aoa',
  'rollRate',
  'pitchRate',
  'yawRate',
  'mass',
  'motorMass',
  'longitudinalInertia',
  'rotationalInertia',
  'cpLocation',
  'cgLocation',
  'stability',
  'machNumber',
  'reynoldsNumber',
  'thrustForce',
  'thrustWeightRatio',
  'dragForce',
  'dragCoeff',
  'axialDragCoeff',
  'frictionDragCoeff',
  'pressureDragCoeff',
  'baseDragCoeff',
  'normalForceCoeff',
  'cna',
  'pitchMomentCoeff',
  'yawMomentCoeff',
  'sideForceCoeff',
  'rollMomentCoeff',
  'rollForcingCoeff',
  'rollDampingCoeff',
  'pitchDampingMomentCoeff',
  null,
  'dampingMomentCoeff',
  'dampingMomentCoeffAerodynamic',
  'dampingMomentCoeffPropulsive',
  'correctiveMomentCoeff',
  'dampingRatio',
  'naturalFrequency',
  'coriolisAcceleration',
  'referenceLength',
  'referenceArea',
  'orientationTheta',
  'orientationPhi',
  'windVelocity',
  'windDirection',
  'airTemperature',
  'airPressure',
  'airDensity',
  'speedOfSound',
  'timeStep',
  'computationTime',
];

/** OpenRocket's recorded branch as replay points: the listener's points and the branch's types read from the probes. */
function rowsOf(series: FlightSeries): ReplayRow[] {
  const s = series as unknown as Record<string, (number | null)[] | undefined>;
  const n = series.time.length;
  const columns = Object.keys(FlightRow.fields) as (keyof FlightRowValues)[];
  const rows: ReplayRow[] = [];
  for (let i = 0; i < n; i++) {
    const row = Object.fromEntries(columns.map((c) => [c, Number.NaN])) as FlightRowValues;
    EXPRESSION_SYMBOLS.forEach((symbol, k) => {
      const column = COLUMNS[k];
      if (column) row[column] = num((s[NAMED[symbol] ?? symbol] ?? [])[i]);
    });
    const posted = s.$POSTED?.[i];
    rows.push({
      row,
      posted: posted !== null && posted !== undefined,
      timeStep: num(s.$ZDT?.[i]),
      stored: STORED_PROBES.reduce((bits, [bit]) => (s[probeKey(bit)]?.[i] == null ? bits : bits | bit), 0),
    });
  }
  return rows;
}

const branchesOf = (r: FlightResult): FlightSeries[] => (r.branches ? r.branches.map((b) => b.series) : [r.series]);

/** A flight on another OpenRocket build, or-js loaded again after. */
async function flyOn(target: (typeof TARGETS)[number], s: Scenario, options: object): Promise<FlightResult> {
  __setEngineForTests((await target.load()) as Parameters<typeof __setEngineForTests>[0]);
  try {
    engine().reset();
    return setUp(engine().build(s.tree), s).simulate(options);
  } finally {
    __setEngineForTests(await loadEngine());
  }
}

type Engine = EngineDesign | AstraDesign;
function setUp<D extends Engine>(design: D, s: Scenario): D {
  for (const { mountId, motor, ignition } of s.setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of s.setup.groundedStages) design.setStageActiveById(id, false);
  return design;
}

/** Five designs: one stage, dual deploy, two stages, boosters, tube fins. */
const DESIGNS = [
  'a-simple-model-rocket',
  'dual-parachute-deployment',
  'two-stage-high-power-rocket',
  'parallel-booster-staging',
  'tube-fin-rocket',
];

/** The OpenRocket builds the replay is held to: or-js always, or-wasm with CONTRACT_WASM=1. */
const TARGETS: { id: string; load: () => Promise<unknown> }[] = [
  { id: 'or-js', load: loadEngine },
  ...(process.env.CONTRACT_WASM === '1' ? [{ id: 'or-wasm', load: loadWasmEngine }] : []),
];

/**
 * Where the kernel's evaluator, replayed over OpenRocket's data, may part from OpenRocket's series, and by how much
 * relative to OpenRocket's value at most: pow, exp and log, where libm and the browser's Math part in the last bit, and
 * the functions the TeaVM runtime computes its own way (log10, cbrt, the hyperbolic functions, expm1). Measured on both
 * builds over the five designs (engine-astra/DIVERGENCE.md); every other expression is OpenRocket's to the bit.
 */
const REPLAY_BANDS: Readonly<Record<string, number>> = {
  C: 2.2e-16,
  G: 2.3e-16,
  LG: 3.2e-16,
  CB: 2.3e-16,
  HY: 6.7e-16,
  EM: 7.4e-14,
};

/** Per target and expression, over every design: points compared, points to the bit, and the largest difference. */
const replayed = new Map<string, { points: number; exact: number; worst: number }>();

/**
 * How far an expression flown by astra may be from OpenRocket's at the same point, of the series' range: the flights
 * differ to their bands, and each expression carries its variables' difference. Measured: 6.25e-5 ($D, h%7, whose 7 m
 * range turns a small altitude difference into a large share) on tube-fin-rocket; every other series 1.8e-5 or less.
 */
const FLIGHT_BAND = 7e-5;

/** Branches whose points were compared one for one, and the flights' largest difference of each series (of its range). */
let samePoints = 0;
const flightWorst = new Map<string, { value: number; where: string }>();

afterAll(() => {
  for (const target of TARGETS) {
    const rows = [...replayed].filter(([k]) => k.startsWith(`${target.id} `));
    const points = rows.reduce((n, [, r]) => n + r.points, 0);
    const exact = rows.reduce((n, [, r]) => n + r.exact, 0);
    const whole = rows.filter(([, r]) => r.exact === r.points).length;
    console.info(
      `replay on ${target.id}: ${exact} of ${points} points to the bit; ${whole} of ${rows.length} expressions`,
    );
    for (const [k, r] of rows.filter(([, x]) => x.exact !== x.points)) {
      console.info(`  ${k}: ${r.points - r.exact} of ${r.points} points differ, at most ${r.worst.toExponential(2)}`);
    }
  }
  console.info(`branches compared point for point: ${samePoints}`);
  for (const [k, w] of [...flightWorst].sort()) console.info(`flight ${k}: ${w.value.toExponential(2)} (${w.where})`);
});

describe.each(DESIGNS)('expressions flown on %s', (id) => {
  const s = scenarios.find((x) => x.id === id)!;
  const options = { ...s.flight, series: 'full' as const, expressions: [...FLOWN, ...PROBES] };
  let theirs: FlightResult;
  let mine: FlightResult;
  beforeAll(() => {
    engine().reset();
    theirs = setUp(engine().build(s.tree), s).simulate(options);
    mine = setUp(buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' }), s).flight(options);
  });

  it("the kernel's evaluator replayed over OpenRocket's data is OpenRocket's series", async () => {
    // The flight's own options buffer carries the program, its time step and its seed.
    const program = setUp(buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' }), s).flightBuffers({
      ...options,
      expressions: FLOWN,
    }).options;
    const off: string[] = [];
    for (const target of TARGETS) {
      const data = target.id === 'or-js' ? theirs : await flyOn(target, s, options);
      for (const series of branchesOf(data)) {
        const got = kernel.replayExpressions(program, rowsOf(series));
        const want = series as unknown as Record<string, (number | null)[] | undefined>;
        expect(got).not.toBeNull();
        FLOWN.forEach((e, k) => {
          const key = `$${e.symbol}`;
          const b = want[key];
          expect(got!.ran, key).toBe(b !== undefined);
          if (b === undefined) return;
          const a = got!.expressions[k]!;
          expect(a.length).toBe(b.length);
          const tally = replayed.get(`${target.id} ${e.symbol}`) ?? { points: 0, exact: 0, worst: 0 };
          b.forEach((w, i) => {
            const v = Number.isFinite(a[i]!) ? a[i]! : null;
            expect(v === null, `${target.id} ${key}[${i}]`).toBe(w === null);
            // random draws from Math.random in OpenRocket.
            if (v === null || w === null || e.symbol === 'AJ') return;
            tally.points++;
            if (Object.is(v, w)) {
              tally.exact++;
              return;
            }
            const rel = Math.abs(v - w) / Math.max(Math.abs(w), Number.MIN_VALUE);
            tally.worst = Math.max(tally.worst, rel);
            const band = REPLAY_BANDS[e.symbol];
            if (band === undefined || rel > band) off.push(`${target.id} ${key}[${i}]: ${v} against ${w}`);
          });
          replayed.set(`${target.id} ${e.symbol}`, tally);
        });
      }
    }
    expect(off.slice(0, 10)).toEqual([]);
  });

  it('records each series at the points OpenRocket does, with the types the branch has from the same points', () => {
    // Every one is flown.
    expect(theirs.expressions?.map((e) => e.symbol)).toEqual(options.expressions.map((e) => e.symbol));
    expect(mine.expressions).toEqual(theirs.expressions);
    // Each has values, but AF, whose range runs backward.
    const first = mine.series as unknown as Record<string, (number | null)[]>;
    const empty = FLOWN.filter((e) => !first[`$${e.symbol}`]?.some((v) => v !== null)).map((e) => e.symbol);
    expect(empty).toEqual(['AF']);
    const a = branchesOf(mine);
    const b = branchesOf(theirs);
    expect(a.length).toBe(b.length);
    a.forEach((mineSeries, k) => {
      const ms = mineSeries as unknown as Record<string, (number | null)[] | undefined>;
      const ts = b[k] as unknown as Record<string, (number | null)[] | undefined>;
      const keys = (x: Record<string, unknown>) => Object.keys(x).filter((key) => key.startsWith('$'));
      expect(keys(ms)).toEqual(keys(ts));
      // The points without a value, and each part's first point, where the two flights have as many points.
      const nulls = (v: (number | null)[] | undefined) => (v ?? []).flatMap((x, i) => (x === null ? [i] : []));
      if (ms.time?.length === ts.time?.length) {
        samePoints++;
        for (const e of FLOWN) {
          const x = ms[`$${e.symbol}`] ?? [];
          const y = ts[`$${e.symbol}`] ?? [];
          const finite = y.filter((v): v is number => v !== null);
          const range = Math.max(...finite) - Math.min(...finite) || Math.max(...finite.map(Math.abs)) || 1;
          let worst = 0;
          x.forEach((v, i) => {
            const w = y[i] ?? null;
            if (v !== null && w !== null) worst = Math.max(worst, Math.abs(v - w) / range);
          });
          const was = flightWorst.get(e.symbol);
          if (!was || worst > was.value) flightWorst.set(e.symbol, { value: worst, where: `${id} branch ${k}` });
          expect(worst, `$${e.symbol} on branch ${k}, of its range`).toBeLessThanOrEqual(FLIGHT_BAND);
        }
        expect(nulls(ms.$POSTED)).toEqual(nulls(ts.$POSTED));
        for (const [bit] of STORED_PROBES) {
          expect(nulls(ms[probeKey(bit)]), `stored ${bit}`).toEqual(nulls(ts[probeKey(bit)]));
        }
      }
    });
  });

  it('a summary flight records the same series', () => {
    const summary = setUp(buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' }), s).flight({
      ...options,
      series: 'summary',
    });
    const full = mine.series as unknown as Record<string, unknown>;
    const part = summary.series as unknown as Record<string, unknown>;
    for (const e of FLOWN) expect(part[`$${e.symbol}`]).toEqual(full[`$${e.symbol}`]);
  });
});

describe('where the TeaVM builds part from java.lang.Math (engine-astra/DIVERGENCE.md)', () => {
  const s = scenarios.find((x) => x.id === 'a-simple-model-rocket')!;
  const fly = (expressions: CustomExpression[]) => {
    engine().reset();
    const options = { ...s.flight, series: 'full' as const, expressions };
    const theirs = setUp(engine().build(s.tree), s);
    const mine = setUp(buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' }), s);
    return { theirs: () => theirs.simulate(options), mine: () => mine.flight(options) };
  };
  const first = (r: FlightResult, symbol: string) =>
    (r.series as unknown as Record<string, (number | null)[]>)[`$${symbol}`]?.[0];

  it('rounds a half toward positive infinity and a NaN to 0, and the hyperbolic tangent of a large value is 1', () => {
    const list = [expr('RA', 'round(-2.5)'), expr('TA', 'tanh(1000)'), expr('RN', 'round(0/0)')];
    expect(checkExpressions(list)[2]).toEqual({ symbol: null, expression: 'formula' });
    expect(astraCheck(list)[2]).toEqual({ symbol: null, expression: null });
    const { theirs, mine } = fly(list);
    const or = theirs();
    const astra = mine();
    expect([first(or, 'RA'), first(or, 'TA')]).toEqual([-3, null]);
    expect([first(astra, 'RA'), first(astra, 'TA'), first(astra, 'RN')]).toEqual([-2, 1, 0]);
  });

  it('a NaN rounded in flight fails the TeaVM flight', () => {
    const { theirs, mine } = fly([expr('N', 'round(dt*0/0)')]);
    expect(theirs).toThrow('cannot be converted to a BigInt');
    expect(first(mine(), 'N')).toBe(0);
  });
});

// The batch's expression figures: astra's kernel reduces them as it flies, OpenRocket's batch reduces each flight's
// series (batchBySimulating). They differ as the flights do: each difference is taken of the range OpenRocket's series
// spans in that flight.
const BATCH_REDUCTIONS: readonly ExpressionReduction[] = ['max', 'min', 'final', 'apogee'];
const BATCH_SAMPLES = [{}, { windAverage: 4, randomSeed: 3 }, { windAverage: 8, windStdDeviation: 1, randomSeed: 9 }];
/**
 * How far a figure may be from OpenRocket's, of its series' range, per sample, each the largest measured over all four
 * turns below, rounded up, every one on tube-fin-rocket: calm, 4.4e-6 (the yaw moment's mean, last value, as far as
 * that flight's own series differ); at 4 m/s, 1.5e-7 (the same mean, smallest value); at 8 m/s with gusts the flights'
 * events land a share of a step apart (DIVERGENCE.md) and a figure moves with them: the time step's last and largest
 * value 0.18 of its range, the yaw moment's mean at apogee 0.085, the rest 0.06 or less.
 */
const BATCH_BANDS: readonly number[] = [5e-6, 2e-7, 0.2];
/** Per reduction and expression: the largest difference of the series' range, and where. */
const batchWorst = new Map<string, { value: number; where: string }>();

afterAll(() => {
  for (const [k, w] of [...batchWorst].sort((a, b) => b[1].value - a[1].value)) {
    console.info(`batch ${k}: ${w.value.toExponential(2)} of the range (${w.where})`);
  }
});

describe.each(DESIGNS)("batch figures against OpenRocket's on %s", (id) => {
  const s = scenarios.find((x) => x.id === id)!;
  // Each sample's OpenRocket series, which every turn reads its ranges from.
  const flown = new Map<number, Record<string, (number | null)[]>>();
  const seriesOf = (j: number) => {
    const have = flown.get(j);
    if (have) return have;
    engine().reset();
    const flight = setUp(engine().build(s.tree), s).simulate({
      ...s.flight,
      ...BATCH_SAMPLES[j],
      series: 'summary',
      expressions: FLOWN,
    });
    const series = flight.series as unknown as Record<string, (number | null)[]>;
    flown.set(j, series);
    return series;
  };
  // Four turns: each expression reduced every way per design.
  it.each(BATCH_REDUCTIONS.map((r, shift) => [r, shift] as const))(
    'every expression reduced by turns, from %s',
    (_r, shift) => {
      const expressions: BatchExpression[] = FLOWN.map((e, i) => ({
        ...e,
        reduction: BATCH_REDUCTIONS[(i + shift) % BATCH_REDUCTIONS.length]!,
      }));
      const request = { base: s.flight, samples: BATCH_SAMPLES, metrics: [], expressions };
      const mine = astraBackend.runBatch(setUp(astraBackend.build(s.tree), s), request);
      engine().reset();
      const theirs = batchBySimulating(setUp(engine().build(s.tree), s), request);
      BATCH_SAMPLES.forEach((_sample, j) => {
        const a = mine[j]!;
        const b = theirs[j]!;
        if (!('figures' in a) || !('figures' in b)) throw new Error(`${id} sample ${j} failed`);
        const series = seriesOf(j);
        expressions.forEach((e, k) => {
          const x = a.expressions![k] ?? null;
          const y = b.expressions![k] ?? null;
          expect(x === null, `${id} sample ${j} ${e.symbol} ${e.reduction}`).toBe(y === null);
          if (x === null || y === null || e.symbol === 'AJ') return;
          const finite = (series[`$${e.symbol}`] ?? []).filter((v): v is number => v !== null);
          const range = Math.max(...finite) - Math.min(...finite) || Math.max(...finite.map(Math.abs)) || 1;
          const off = Math.abs(x - y) / range;
          expect(off, `${id} sample ${j} ${e.reduction} ${e.symbol}`).toBeLessThanOrEqual(BATCH_BANDS[j]!);
          const key = `sample ${j}: ${e.reduction} ${e.symbol}`;
          const was = batchWorst.get(key);
          if (!was || off > was.value) batchWorst.set(key, { value: off, where: `${id} sample ${j}` });
        });
      });
    },
  );
});

// The computation time is wall-clock in both engines: two runs of one engine already disagree, so no test holds astra's
// to OpenRocket's (engine-astra/DIVERGENCE.md). What is checked is what OpenRocket's means: seconds since the flight
// began (SimulationStatus.storeData), which every branch counts from (the copy constructor shares the start).
describe("the computation time: astra's own clock", () => {
  it('reads seconds from near zero, never decreasing within a branch, and expressions of it are finite', () => {
    const s = scenarios.find((x) => x.id === 'two-stage-high-power-rocket')!;
    const mine = setUp(buildAstraDesign(s.tree, { kernel, lengthUnit: () => 'cm' }), s);
    const options = { ...s.flight, series: 'full' as const, expressions: [expr('TC', 'tc'), expr('TD', 'tc*2+1')] };
    const before = performance.now();
    const r = mine.flight(options);
    const elapsed = (performance.now() - before) / 1000;
    const branches = branchesOf(r);
    expect(branches.length).toBeGreaterThan(1);
    branches.forEach((b, k) => {
      const series = b as unknown as Record<string, (number | null)[]>;
      const tc = series.$TC!.filter((v): v is number => v !== null);
      const td = series.$TD!.filter((v): v is number => v !== null);
      expect(tc.length, `branch ${k}`).toBeGreaterThan(0);
      expect(td).toEqual(tc.map((v) => v * 2 + 1));
      for (const v of tc) {
        expect(Number.isFinite(v)).toBe(true);
        // Seconds: the whole flight took `elapsed` seconds, which a reading in milliseconds would pass.
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(elapsed);
      }
      for (let i = 1; i < tc.length; i++) expect(tc[i]!).toBeGreaterThanOrEqual(tc[i - 1]!);
    });
    // The first branch's first point is stored before the first step.
    const first = (branches[0] as unknown as Record<string, (number | null)[]>).$TC!.find((v) => v !== null)!;
    expect(first).toBeLessThan(elapsed / 2);
  });
});
