import { useStabilityBands } from '../../state/useStabilityBands';
import { useTranslation } from 'react-i18next';
import type { StaticInfo } from '../../engine/api';
import { stabilityState, stabilityToneOf } from '../../services/flight/simReport';
import { useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import { marginText } from './stabilityText';
import { NO_VALUE } from '../../i18n/noValue';

export function InfoOverlay({ info }: { info: StaticInfo | null }) {
  const { t } = useTranslation();
  const bands = useStabilityBands();
  const u = useUnits();
  // The Stats tiles' unit chips, so the card and the tiles under it read the same unit.
  const length = u.at(unitScope('stats', 'length'), 'length');
  const mass = u.at(unitScope('stats', 'mass'), 'mass');
  const cg = u.at(unitScope('stats', 'cg'), 'length');
  const cp = u.at(unitScope('stats', 'cp'), 'length');
  if (!info) return null;
  const cal = info.stabilityCalibers;
  const state = stabilityState(cal, bands);
  // The engine's own percent of aerodynamic length (StaticInfo.stabilityPercent), not ours.
  const pct = info.stabilityPercent;
  const margin = marginText(cal, pct, t, bands);
  const rows: [string, React.ReactNode][] = [
    [t('stats.length'), length.fmtSym(info.length)],
    [t('stability.mass'), mass.fmtSym(info.mass)],
    [t('stability.cg'), cg.fmtSym(info.cg)],
    [t('stability.cp'), cp.fmtSym(info.cp)],
    [
      t('stability.onPad'),
      <span className={state ? stabilityToneOf(state) : 'text-ink-muted'}>
        {margin ? `${margin.glyph} ${margin.figures}` : NO_VALUE}
      </span>,
    ],
  ];
  return (
    <div className="pointer-events-none rounded-lg bg-surface/85 px-3 py-2 ring-1 ring-line/10">
      <table className="border-separate border-spacing-x-3 border-spacing-y-0.5">
        <tbody>
          {rows.map(([label, value], i) => (
            <tr key={i}>
              <td className="text-[10px] uppercase tracking-wide text-ink-muted">{label}</td>
              <td className="text-right text-xs font-semibold tabular-nums text-ink-strong">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
