/** Pixels. A column's resting width, and the most it can use: its longest entry or header. */
export interface ColumnNeed {
  key: string;
  min: number;
  cap: number;
}

/**
 * Widths for the fixed-layout columns in `box` pixels, leaving `slackMin` for the slack column.
 * Room past the resting widths goes to each column in proportion to what it still lacks, so a
 * column already wide enough takes none; whatever is left over falls to the slack column.
 * A box too narrow for the resting widths shrinks every column alike, none below `floor`
 * (or its own resting width, if that is less), so the table stays inside its box.
 */
export function fitWidths(cols: ColumnNeed[], box: number, slackMin: number, floor: number): Record<string, number> {
  const base = cols.reduce((sum, c) => sum + c.min, 0);
  const avail = box - slackMin;
  if (avail < base) {
    const low = (c: ColumnNeed) => Math.min(c.min, floor);
    const lows = cols.reduce((sum, c) => sum + low(c), 0);
    const give = base - lows;
    const keep = give > 0 ? Math.max(0, Math.min(1, (avail - lows) / give)) : 0;
    return Object.fromEntries(cols.map((c) => [c.key, Math.floor(low(c) + (c.min - low(c)) * keep)]));
  }
  const lack = (c: ColumnNeed) => Math.max(0, c.cap - c.min);
  const want = cols.reduce((sum, c) => sum + lack(c), 0);
  const share = want > 0 ? Math.min(1, (avail - base) / want) : 0;
  return Object.fromEntries(cols.map((c) => [c.key, Math.floor(c.min + lack(c) * share)]));
}

/** `w-36` is 9rem in Tailwind: the column's resting width, in rem. */
export function remOfWidthClass(w: string | undefined): number | null {
  const m = /(?:^|\s)w-(\d+(?:\.\d+)?)(?:\s|$)/.exec(w ?? '');
  return m ? Number(m[1]) / 4 : null;
}
