import { NO_VALUE } from '../../i18n/noValue';

export interface ComparedCell {
  value: string;
  /** From the simulation's own model's, where the two read differently. */
  diff: string | null;
}

/** `v` as text, with its difference from `own`. None where both, or the difference and zero, read the
 * same: under the shown digits it is noise. */
export function comparedCell(
  v: number | null | undefined,
  own: number | null | undefined,
  fmt: (v: number) => string,
): ComparedCell {
  if (v == null) return { value: NO_VALUE, diff: null };
  const differs = own != null && fmt(v) !== fmt(own) && fmt(Math.abs(v - own)) !== fmt(0);
  return { value: fmt(v), diff: differs ? `(${v > own ? '+' : ''}${fmt(v - own)})` : null };
}
