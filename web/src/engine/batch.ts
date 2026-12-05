import { errorMessage } from '../services/app/errorMessage';
import type { EngineDesign } from './contract';
import type {
  BatchExpression,
  BatchRequest,
  BatchSummary,
  ExpressionReduction,
  FlightResult,
  SimulationOptions,
} from './types';

/** A sample's flight as a batch flies it: over the base, in summary mode, with the batch's expressions and no others. */
function batchSampleOptions(request: BatchRequest, sample: SimulationOptions): SimulationOptions {
  const expressions = request.expressions ?? [];
  return {
    ...request.base,
    ...sample,
    series: 'summary',
    expressions: expressions.length > 0 ? expressions.map(({ reduction: _r, ...e }) => e) : undefined,
  };
}

/** MathUtil.EPSILON and MathUtil.equals: relative, absolute near zero. */
const EPSILON = 1e-8;
function equals(a: number, b: number): boolean {
  const absb = Math.abs(b);
  if (absb < EPSILON / 2) return Math.abs(a) < EPSILON / 2;
  return Math.abs(a - b) < EPSILON * absb;
}

/** One reduction over a series' finite values; the apogee's over the point `apogee` (-1 for none). */
function reduce(values: readonly (number | null)[], reduction: ExpressionReduction, apogee: number): number | null {
  if (reduction === 'apogee') {
    const v = apogee >= 0 ? values[apogee] : null;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  }
  let figure = Number.NaN;
  for (const v of values) {
    if (v === null || !Number.isFinite(v)) continue;
    if (
      reduction === 'final' ||
      Number.isNaN(figure) ||
      (reduction === 'max' && v > figure) ||
      (reduction === 'min' && v < figure)
    ) {
      figure = v;
    }
  }
  return Number.isNaN(figure) ? null : figure;
}

/**
 * The batch's expression figures from a flight: each requested expression's series in the first branch reduced, null
 * for one that did not fly (a fault, or a repeated symbol, which only its first use can have) or has no finite value.
 * The apogee is the first point whose altitude equals the branch's highest (DataBranch's running maximum) within
 * MathUtil.EPSILON, as FlightData.calculateInterestingValues finds it.
 */
function reduceExpressions(result: FlightResult, expressions: readonly BatchExpression[]): (number | null)[] {
  const series = result.series as unknown as Record<string, readonly (number | null)[] | undefined>;
  const altitude = result.series.altitude ?? [];
  let highest = Number.NaN;
  for (const a of altitude) if (Number.isNaN(highest) || a > highest) highest = a;
  const apogee = altitude.findIndex((a) => equals(a, highest));
  // The engines key a series by the symbol as java.lang.String.trim leaves it.
  const symbols = expressions.map((e) => javaTrim(e.symbol));
  return expressions.map((e, i) => {
    const values = series[`$${symbols[i]}`];
    return symbols.indexOf(symbols[i]!) === i && values !== undefined ? reduce(values, e.reduction, apogee) : null;
  });
}

/** java.lang.String.trim: the characters at or below a space, from both ends. */
function javaTrim(s: string): string {
  let start = 0;
  let end = s.length;
  while (start < end && s.charCodeAt(start) <= 0x20) start++;
  while (end > start && s.charCodeAt(end - 1) <= 0x20) end--;
  return s.slice(start, end);
}

/** `runBatch` for a backend with no batch runner of its own: one full simulation per sample, summaries kept. */
export function batchBySimulating(design: EngineDesign, request: BatchRequest): BatchSummary[] {
  const expressions = request.expressions ?? [];
  return request.samples.map((sample) => {
    try {
      const result = design.simulate(batchSampleOptions(request, sample));
      const figures: Partial<Record<(typeof request.metrics)[number], number | null>> = {};
      for (const metric of request.metrics) figures[metric] = result.summary[metric] ?? null;
      return expressions.length > 0 ? { figures, expressions: reduceExpressions(result, expressions) } : { figures };
    } catch (e) {
      return { error: errorMessage(e) };
    }
  });
}

/**
 * A batch split into at most `parts` chunks, near equal in size, for workers to fly apart; mergeBatchChunks puts their
 * results back in sample order. The samples are dealt out in turn (chunk k flies samples k, k + parts, ...), so a
 * sweep whose flights grow longer or shorter along the list loads every chunk alike. A sample's `rogersKbf` stays set
 * on the design for the samples after it, so each sample that sets none is given the one an earlier sample left, and
 * a chunk flown on a fresh design flies each sample as one run would.
 */
export function batchChunks(request: BatchRequest, parts: number): BatchRequest[] {
  const n = request.samples.length;
  const count = Math.max(1, Math.min(Math.floor(parts), n));
  let carried: boolean | undefined;
  const samples = request.samples.map((sample) => {
    const own = { ...request.base, ...sample }.rogersKbf;
    if (own !== undefined) carried = own;
    return own === undefined && carried !== undefined ? { ...sample, rogersKbf: carried } : sample;
  });
  const chunks: BatchRequest[] = [];
  for (let k = 0; k < count && k < n; k++) {
    chunks.push({ ...request, samples: samples.filter((_, i) => i % count === k) });
  }
  return chunks;
}

/** batchChunks' chunks' results, each in its chunk's order, back in the order of the samples they were dealt from. */
export function mergeBatchChunks<T>(results: readonly (readonly T[])[]): T[] {
  const count = results.length;
  const merged: T[] = [];
  for (let k = 0; k < count; k++) {
    const chunk = results[k]!;
    for (let j = 0; j < chunk.length; j++) merged[j * count + k] = chunk[j]!;
  }
  return merged;
}
