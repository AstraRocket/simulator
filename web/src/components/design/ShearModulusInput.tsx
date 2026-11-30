import { useTranslation } from 'react-i18next';
import { useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import { FieldUnitInput } from '../common/FieldUnitInput';
import { UnitChip } from '../common/UnitChip';

const SCOPE = unitScope('material', 'shearModulus');

/** Desktop's `CustomMaterialDialog` field, bulk materials only. `value` is in Pa; null while empty. */
export function ShearModulusInput({
  value,
  onChange,
  className,
}: {
  value: number | null;
  onChange: (pa: number | null) => void;
  className: string;
}) {
  const { t } = useTranslation();
  const fu = useUnits().at(SCOPE, 'shearModulus');
  return (
    <div className="flex items-center gap-2">
      <FieldUnitInput
        fu={fu}
        value={value}
        onChange={onChange}
        stepSi={1e9}
        label={t('material.shearModulus')}
        withPlaceholder
        className={className}
      />
      <UnitChip quantity="shearModulus" scope={SCOPE} />
    </div>
  );
}
