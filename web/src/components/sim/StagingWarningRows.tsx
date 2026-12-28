import { useTranslation } from 'react-i18next';
import type { StagingFinding } from '../../services/flight/stagingTriggers';
import { stagingHelp, stagingText } from './useStagingFindings';
import { WARNING_ROW, WARNING_TONE } from './warningTone';

export function StagingWarningRows({ findings }: { findings: readonly StagingFinding[] }) {
  const { t } = useTranslation();
  return findings.map((f) => (
    <li key={`staging-${f.kind}-${f.part.id as string}`} className={`${WARNING_ROW} ${WARNING_TONE.HIGH}`}>
      <span aria-hidden>⚠</span>
      <span className="min-w-0">
        <span className="font-semibold">{`${t('sim.warningHigh')} `}</span>
        <span className="font-medium">{stagingText(f, t)}</span>
        <span className="mt-1 block font-normal leading-snug">{stagingHelp(f, t)}</span>
      </span>
    </li>
  ));
}
