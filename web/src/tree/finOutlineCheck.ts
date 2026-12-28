import type { ComponentNode } from '../engine/types';
import { finPointsWithRoot, type FinParent } from './finPlanform';

type P = [number, number];

function segmentsCross(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): boolean {
  const cross = (ox: number, oy: number, px: number, py: number) => ox * py - oy * px;
  const d1 = cross(d[0] - c[0], d[1] - c[1], a[0] - c[0], a[1] - c[1]);
  const d2 = cross(d[0] - c[0], d[1] - c[1], b[0] - c[0], b[1] - c[1]);
  const d3 = cross(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1]);
  const d4 = cross(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1]);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  // Touching counts too, or a figure-8 outline extrudes into a non-manifold pinch.
  const within = (p: [number, number], q: [number, number], r: [number, number]) =>
    Math.min(p[0], r[0]) <= q[0] &&
    q[0] <= Math.max(p[0], r[0]) &&
    Math.min(p[1], r[1]) <= q[1] &&
    q[1] <= Math.max(p[1], r[1]);
  if (d1 === 0 && within(c, a, d)) return true;
  if (d2 === 0 && within(c, b, d)) return true;
  if (d3 === 0 && within(a, c, b)) return true;
  if (d4 === 0 && within(a, d, b)) return true;
  return false;
}

/** Grid-bucketed, so an outline of many thousand points is judged in about linear time. */
export function isSimplePolygon(pts: [number, number][]): boolean {
  const n = pts.length;
  if (n < 3) return false;
  // Checked explicitly: the collinear cases below depend on exact floating-point zeros.
  const seen = new Set<string>();
  for (const [x, y] of pts) {
    const key = `${x},${y}`;
    if (seen.has(key)) return false;
    seen.add(key);
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const cells = Math.max(1, Math.ceil(Math.sqrt(n)));
  const cw = (maxX - minX) / cells || 1;
  const ch = (maxY - minY) / cells || 1;
  const cellX = (x: number) => Math.min(cells - 1, Math.floor((x - minX) / cw));
  const cellY = (y: number) => Math.min(cells - 1, Math.floor((y - minY) / ch));
  const grid = new Map<number, number[]>();
  const testedBy = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    const x0 = cellX(Math.min(a[0], b[0]));
    const x1 = cellX(Math.max(a[0], b[0]));
    const y0 = cellY(Math.min(a[1], b[1]));
    const y1 = cellY(Math.max(a[1], b[1]));
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const key = cx * cells + cy;
        const bucket = grid.get(key);
        if (!bucket) {
          grid.set(key, [i]);
          continue;
        }
        for (const j of bucket) {
          if (testedBy[j] === i) continue;
          testedBy[j] = i;
          // Adjacent edges share an endpoint.
          if (i - j === 1 || (j === 0 && i === n - 1)) continue;
          if (segmentsCross(a, b, pts[j]!, pts[(j + 1) % n]!)) return false;
        }
        bucket.push(i);
      }
    }
  }
  return true;
}

// A point typed twice in a row is one corner: the seated outline has no edge between them.
function collapseRepeats(pts: readonly P[]): P[] {
  const same = (a: P, b: P) => Math.abs(a[0] - b[0]) <= 1e-12 && Math.abs(a[1] - b[1]) <= 1e-12;
  const out: P[] = [];
  for (const p of pts) if (!out.length || !same(out[out.length - 1]!, p)) out.push(p);
  while (out.length > 1 && same(out[0]!, out[out.length - 1]!)) out.pop();
  return out;
}

// Relative to the outline's size, so a model rocket's fin and a large one are judged alike.
function hasArea(pts: readonly P[]): boolean {
  let twice = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[(i + 1) % pts.length]!;
    twice += x0 * y1 - x1 * y0;
    minX = Math.min(minX, x0);
    maxX = Math.max(maxX, x0);
    minY = Math.min(minY, y0);
    maxY = Math.max(maxY, y0);
  }
  const size = Math.max(maxX - minX, maxY - minY);
  return Math.abs(twice) / 2 > 1e-9 * size * size;
}

/**
 * Whether a fin can be cut or printed: its outline as seated on the body, root included, must enclose an area
 * without touching or crossing itself. The STL, DXF and PDF templates share this rule.
 */
export function cuttableFin(fin: ComponentNode, parent: FinParent): boolean {
  const seated = finPointsWithRoot(fin, parent);
  if (!seated) return true;
  const pts = collapseRepeats(seated);
  return pts.length >= 3 && hasArea(pts) && isSimplePolygon(pts);
}
