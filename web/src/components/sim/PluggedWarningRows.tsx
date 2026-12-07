import { useTranslation } from 'react-i18next';
import type { PluggedDependent } from '../../services/flight/pluggedCharges';
import { pluggedValues, pluggedWarningText } from './usePluggedFindings';
import { WARNING_ROW, WARNING_TONE } from './warningTone';

export function PluggedWarningRows({ findings }: { findings: readonly PluggedDependent[] }) {
  const { t } = useTranslation();
  return findings.map((f) => (
    <li key={`plugged-${f.kind}-${f.part.id as string}`} className={`${WARNING_ROW} ${WARNING_TONE.HIGH}`}>
      <span aria-hidden>⚠</span>
      <span className="min-w-0">
        <span className="font-semibold">{`${t('sim.warningHigh')} `}</span>
        <span className="font-medium">{pluggedWarningText(f, t)}</span>
        <span className="mt-1 block font-normal leading-snug">
          {t(f.kind === 'device' ? 'sim.pluggedDeviceHelp' : 'sim.pluggedIgnitionHelp', pluggedValues(f, t))}
        </span>
      </span>
    </li>
  ));
}
