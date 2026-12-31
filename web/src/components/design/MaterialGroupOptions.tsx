import { useTranslation } from 'react-i18next';
import { byLabel } from '../common/byLabel';
import { groupLabel } from './materialUnits';

/** The choices of a material group list, in the order of their labels on screen. */
export function MaterialGroupOptions({ groups }: { groups: string[] }) {
  const { t } = useTranslation();
  return (
    <>
      {byLabel(groups, (g) => groupLabel(t, g)).map(([g, text]) => (
        <option key={g} value={g}>
          {text}
        </option>
      ))}
    </>
  );
}
