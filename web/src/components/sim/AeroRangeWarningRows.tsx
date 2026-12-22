import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AeroRangeFinding } from '../../services/flight/aeroTables';
import { WARNING_ROW, WARNING_TONE } from './warningTone';
import { aeroRangeWarningText } from './aeroRangeWarningText';

export function AeroRangeWarningRows({
  findings,
  action,
}: {
  findings: readonly AeroRangeFinding[];
  /** What a row offers at its end, such as Acknowledge. */
  action?: (finding: AeroRangeFinding) => ReactNode;
}) {
  const { t } = useTranslation();
  return findings.map((f) => (
    <li key={`aero-${f.kind}-${f.quantity}`} className={`${WARNING_ROW} ${WARNING_TONE.NORMAL}`}>
      <span aria-hidden>⚠</span>
      <span className="min-w-0 flex-1">
        <span className="font-medium">{aeroRangeWarningText(f, t)}</span>
        <span className="mt-1 block font-normal leading-snug">{t('sim.aeroRangeHelp')}</span>
      </span>
      {action?.(f)}
    </li>
  ));
}
