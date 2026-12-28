import { useTranslation } from 'react-i18next';
import type { StagingFinding } from '../../services/flight/stagingTriggers';
import { stagingHelp, stagingText } from './useStagingFindings';
import { HighWarningRow } from './HighWarningRow';

export function StagingWarningRows({ findings }: { findings: readonly StagingFinding[] }) {
  const { t } = useTranslation();
  return findings.map((f) => (
    <HighWarningRow
      key={`staging-${f.kind}-${f.part.id as string}`}
      text={stagingText(f, t)}
      help={stagingHelp(f, t)}
    />
  ));
}
