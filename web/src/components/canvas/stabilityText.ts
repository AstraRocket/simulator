import {
  stabilityState,
  stabilityVerdictKey,
  type StabilityBands,
  type StabilityState,
} from '../../services/flight/simReport.js';
import { fmtCalibers, fmtPercent } from '../../i18n/format';
import type { Units } from '../../prefs/useUnits';

export const STABILITY_GLYPH: Record<StabilityState, string> = {
  under: '⚠',
  marginal: '△',
  over: '△',
  ok: '✓',
};

export function marginText(
  cal: number,
  pct: number | null,
  t: (key: string) => string,
  bands: StabilityBands,
): { state: StabilityState; glyph: string; figures: string; text: string } | null {
  const state = stabilityState(cal, bands);
  if (!state || pct == null || !Number.isFinite(pct)) return null;
  const glyph = STABILITY_GLYPH[state];
  const figures = `${fmtCalibers(cal, t)} · ${fmtPercent(pct, 1)}`;
  return { state, glyph, figures, text: `${glyph} ${figures} (${t(stabilityVerdictKey(cal, bands))})` };
}

/** "CG · 412 mm": the marker's name and its station from the nose tip. */
export function stationLabel(
  t: (key: string) => string,
  u: Pick<Units, 'fmtSym'>,
  which: 'cg' | 'cp',
  x: number,
): string {
  return `${t(`schematic.${which}`)} · ${u.fmtSym('length', x)}`;
}
