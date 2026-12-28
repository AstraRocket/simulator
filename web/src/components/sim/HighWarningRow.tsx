import { useTranslation } from 'react-i18next';
import { WARNING_ROW, WARNING_TONE } from './warningTone';

/** A high warning the app reads from the flight itself: its sentence, and the help under it. */
export function HighWarningRow({ text, help }: { text: string; help: string }) {
  const { t } = useTranslation();
  return (
    <li className={`${WARNING_ROW} ${WARNING_TONE.HIGH}`}>
      <span aria-hidden>⚠</span>
      <span className="min-w-0">
        <span className="font-semibold">{`${t('sim.warningHigh')} `}</span>
        <span className="font-medium">{text}</span>
        <span className="mt-1 block font-normal leading-snug">{help}</span>
      </span>
    </li>
  );
}
