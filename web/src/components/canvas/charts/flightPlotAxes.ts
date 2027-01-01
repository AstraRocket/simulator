import { niceStep } from '../../../prefs/units';

// Desktop's `PlotConfiguration`: the same fit, score and order of trial, so automatic axes land where desktop's do.

const BONUS_FIRST_TYPE_ON_FIRST_AXIS = 1;
const BONUS_FIRST_AXIS_HAS_ZERO = 2;
const BONUS_COMMON_ZERO = 40;
const BONUS_ONLY_ONE_AXIS = 50;
const INCLUDE_ZERO_DISTANCE = 0.3;

/** 0 is the left axis, 1 the right. */
export type Side = 0 | 1;

/** One variable's smallest and largest value as displayed; NaN when it has none. */
export interface Extent {
  min: number;
  max: number;
}

/** An axis with nothing on it is NaN to NaN. */
export type AxisRange = Extent;

const bound = (a: AxisRange, v: number) => {
  if (v < a.min || Number.isNaN(a.min)) a.min = v;
  if (v > a.max || Number.isNaN(a.max)) a.max = v;
};

/** `MathUtil.equals`. */
function same(a: number, b: number): boolean {
  const e = 1e-8;
  return Math.abs(b) < e / 2 ? Math.abs(a) < e / 2 : Math.abs(a - b) < e * Math.abs(b);
}

const holdsZero = (a: AxisRange) => a.min <= 0 && a.max >= 0;

function fit(extents: readonly Extent[], sides: readonly Side[]): [AxisRange, AxisRange] {
  const axes: [AxisRange, AxisRange] = [
    { min: NaN, max: NaN },
    { min: NaN, max: NaN },
  ];
  extents.forEach((e, i) => {
    const a = axes[sides[i]!];
    bound(a, e.min);
    bound(a, e.max);
  });
  for (const a of axes) {
    if (same(a.min, a.max)) {
      bound(a, a.min - 1);
      bound(a, a.max + 1);
    }
    const extra = (a.max - a.min) * 0.03;
    bound(a, a.min - extra);
    bound(a, a.max + extra);
    if (Math.min(Math.abs(a.min), Math.abs(a.max)) <= (a.max - a.min) * INCLUDE_ZERO_DISTANCE) bound(a, 0);
  }
  return axes;
}

/** Stretches the right axis until both zeros are level. */
function levelZeros([left, right]: [AxisRange, AxisRange]): [AxisRange, AxisRange] {
  const r = { ...right };
  if (holdsZero(left) && holdsZero(right)) {
    const zeroL = -left.min / (left.max - left.min);
    const zeroR = -right.min / (right.max - right.min);
    if (zeroL > zeroR) bound(r, -right.max * (zeroL / (1 - zeroL)));
    else bound(r, right.min * (-1 / zeroL + 1));
  }
  return [left, r];
}

/** The two axes' ranges. Where leveling the zeros would need an endless axis, they stay apart. */
export function fitAxes(extents: readonly Extent[], sides: readonly Side[]): [AxisRange, AxisRange] {
  const plain = fit(extents, sides);
  const level = levelZeros(plain);
  const endless = [level[1].min, level[1].max].some((v) => Math.abs(v) === Infinity);
  return endless ? plain : level;
}

function goodness(extents: readonly Extent[], sides: readonly Side[]): number {
  const axes = levelZeros(fit(extents, sides));
  const [left, right] = axes;
  let g = 0;
  extents.forEach((e, i) => {
    if (Number.isNaN(e.min) || Number.isNaN(e.max) || same(e.min, e.max)) return;
    const a = axes[sides[i]!];
    g += Math.sqrt(Math.max(0, (e.max - e.min) / (a.max - a.min))) * 100;
  });
  if (sides[0] === 0) g += BONUS_FIRST_TYPE_ON_FIRST_AXIS;
  if (holdsZero(left)) g += BONUS_FIRST_AXIS_HAS_ZERO;
  if (holdsZero(left) && holdsZero(right)) g += BONUS_COMMON_ZERO;
  if (Number.isNaN(left.min) || Number.isNaN(right.min)) g += BONUS_ONLY_ONE_AXIS;
  return g;
}

/** Settles each `null` side. The first of equal scores wins, with the earlier variables tried on the left first. */
export function assignSides(extents: readonly Extent[], wanted: readonly (Side | null)[]): Side[] {
  const open = wanted.flatMap((s, i) => (s == null ? [i] : []));
  let best: Side[] | null = null;
  let bestScore = NaN;
  for (let n = 0; n < 2 ** open.length; n++) {
    const sides = wanted.map((s): Side => s ?? 0);
    open.forEach((at, i) => {
      sides[at] = ((n >> (open.length - 1 - i)) & 1) as Side;
    });
    const score = goodness(extents, sides);
    if (!best || (Number.isFinite(score) && (!Number.isFinite(bestScore) || score > bestScore))) {
      best = sides;
      bestScore = score;
    }
  }
  return best ?? [];
}

export interface Ticks {
  values: number[];
  digits: number;
}

/** Round values inside `lo`..`hi`, about `count` of them, and the decimals they need. */
export function axisTicks(lo: number, hi: number, count: number): Ticks {
  if (!(hi > lo) || !Number.isFinite(hi - lo)) return { values: [], digits: 0 };
  const step = niceStep((hi - lo) / Math.max(1, count));
  const values: number[] = [];
  for (let k = Math.ceil(lo / step - 1e-9); k <= Math.floor(hi / step + 1e-9); k++) values.push(k * step || 0);
  return { values, digits: Math.min(12, Math.max(0, -Math.floor(Math.log10(step) + 1e-9))) };
}
