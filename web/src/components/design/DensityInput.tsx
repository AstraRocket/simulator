import { useTranslation } from 'react-i18next';
import type { FieldUnit } from '../../prefs/useUnits';
import type { MaterialType } from '../../services/materials/materialTypes';
import { FieldUnitInput } from '../common/FieldUnitInput';
import { DENSITY_LABEL } from './materialUnits';

/** A material's density box. `value` is SI; null while empty. */
export function DensityInput({
  type,
  fu,
  value,
  onChange,
  withPlaceholder = false,
  className,
}: {
  type: MaterialType;
  fu: FieldUnit;
  value: number | null;
  onChange: (si: number | null) => void;
  withPlaceholder?: boolean;
  className: string;
}) {
  const { t } = useTranslation();
  return (
    <FieldUnitInput
      fu={fu}
      value={value}
      onChange={onChange}
      stepSi={10}
      label={t(DENSITY_LABEL[type])}
      withPlaceholder={withPlaceholder}
      className={className}
    />
  );
}
