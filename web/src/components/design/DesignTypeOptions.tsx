import { byLabel } from '../common/byLabel';
import { useTranslation } from 'react-i18next';
import { DESIGN_TYPES } from '../../engine/types';

// Keeps an unrecognized imported design-type token selectable so saving can't drop it.
export function DesignTypeOptions({ current }: { current: string }) {
  const { t } = useTranslation();
  const known = (DESIGN_TYPES as readonly string[]).includes(current);
  return (
    <>
      {byLabel(known ? DESIGN_TYPES : [current, ...DESIGN_TYPES], (tk) =>
        tk === current && !known ? tk : t(`config.type_${tk}`),
      ).map(([tk, text]) => (
        <option key={tk} value={tk}>
          {text}
        </option>
      ))}
    </>
  );
}
