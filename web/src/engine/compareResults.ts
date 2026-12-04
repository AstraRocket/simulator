// Compares two engine results. A band loosens a path for a backend allowed to differ (astra against OpenRocket);
// without one the match is exact. Used by the contract scenarios and by the development-only compare backend.

export interface Band {
  /** Absolute tolerance. */
  abs?: number;
  /** Relative tolerance, of the golden value's magnitude. */
  rel?: number;
}

/** First matching pattern wins. A pattern is a path with `*` for any one segment, e.g. `flight.samples.*`. */
export type Bands = readonly (readonly [pattern: string, band: Band])[];

export interface Difference {
  path: string;
  golden: unknown;
  actual: unknown;
}

const EXACT: Band = {};

function bandFor(bands: Bands, path: string): Band {
  for (const [pattern, band] of bands) {
    const p = pattern.split('.');
    const s = path.split('.');
    if (p.length <= s.length && p.every((seg, i) => seg === '*' || seg === s[i])) return band;
  }
  return EXACT;
}

function within(golden: number, actual: number, band: Band): boolean {
  if (golden === actual) return true;
  const slack = Math.max(band.abs ?? 0, (band.rel ?? 0) * Math.abs(golden));
  return Math.abs(golden - actual) <= slack;
}

/** Both sides as JSON would carry them, so NaN and Infinity read as null on either side. */
const asJson = (v: unknown): unknown => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function compareResults(golden: unknown, actual: unknown, bands: Bands = []): Difference[] {
  const out: Difference[] = [];
  const walk = (g: unknown, a: unknown, path: string) => {
    if (typeof g === 'number' && typeof a === 'number') {
      if (!within(g, a, bandFor(bands, path))) out.push({ path, golden: g, actual: a });
      return;
    }
    if (Array.isArray(g) && Array.isArray(a)) {
      if (g.length !== a.length) out.push({ path: `${path}.length`, golden: g.length, actual: a.length });
      for (let i = 0; i < Math.min(g.length, a.length); i++) walk(g[i], a[i], `${path}.${i}`);
      return;
    }
    if (g && a && typeof g === 'object' && typeof a === 'object' && !Array.isArray(g) && !Array.isArray(a)) {
      const keys = new Set([...Object.keys(g), ...Object.keys(a)]);
      for (const k of keys) {
        walk((g as Record<string, unknown>)[k], (a as Record<string, unknown>)[k], path ? `${path}.${k}` : k);
      }
      return;
    }
    if (g !== a) out.push({ path, golden: g, actual: a });
  };
  walk(asJson(golden), asJson(actual), '');
  return out;
}
