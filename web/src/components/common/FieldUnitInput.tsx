import type { FieldUnit } from '../../prefs/useUnits';
import { NumberInput } from './NumberInput';

/**
 * A number box in a field's own unit that holds SI, so a unit change converts what is shown rather than relabeling
 * it. `toSi`, not `fromUi`: it applies the quantity's entry limits. Null while empty.
 */
export function FieldUnitInput({
  fu,
  value,
  onChange,
  stepSi,
  label,
  withPlaceholder = false,
  className,
}: {
  fu: FieldUnit;
  value: number | null;
  onChange: (si: number | null) => void;
  /** The step, in SI. */
  stepSi: number;
  /** Names the box; the unit symbol is added. */
  label: string;
  withPlaceholder?: boolean;
  className: string;
}) {
  const named = `${label} (${fu.sym})`;
  return (
    <NumberInput
      value={value === null ? null : fu.toUi(value)}
      onChange={(ui) => onChange(fu.toSi(ui))}
      min={0}
      step={fu.step(stepSi)}
      {...(withPlaceholder ? { placeholder: named } : {})}
      ariaLabel={named}
      className={className}
    />
  );
}
