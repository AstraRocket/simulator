import { fmtUpTo } from '../../i18n/format';
import type { AeroRangeFinding } from '../../services/flight/aeroTables';

const TABLE: Record<AeroRangeFinding['kind'], string> = { drag: 'sims.dragTable', stability: 'sims.stabilityTable' };

export function aeroRangeWarningText(
  f: AeroRangeFinding,
  t: (key: string, vars?: Record<string, unknown>) => string,
): string {
  const digits = f.quantity === 'mach' ? 2 : 1;
  return t(f.quantity === 'mach' ? 'sim.aeroRangeMach' : 'sim.aeroRangeAoa', {
    table: t(TABLE[f.kind]),
    max: fmtUpTo(f.max, digits),
    flown: fmtUpTo(f.flown, digits),
  });
}
