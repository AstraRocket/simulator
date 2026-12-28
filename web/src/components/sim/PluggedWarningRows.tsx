import { useTranslation } from 'react-i18next';
import type { PluggedDependent } from '../../services/flight/pluggedCharges';
import { pluggedValues, pluggedWarningText } from './usePluggedFindings';
import { HighWarningRow } from './HighWarningRow';

export function PluggedWarningRows({ findings }: { findings: readonly PluggedDependent[] }) {
  const { t } = useTranslation();
  return findings.map((f) => (
    <HighWarningRow
      key={`plugged-${f.kind}-${f.part.id as string}`}
      text={pluggedWarningText(f, t)}
      help={t(f.kind === 'device' ? 'sim.pluggedDeviceHelp' : 'sim.pluggedIgnitionHelp', pluggedValues(f, t))}
    />
  ));
}
