import { byLabel } from '../common/byLabel';
import { useTranslation } from 'react-i18next';
import { useEngineStore } from '../../state/engineStore';
import { fmtUpTo, withUnit } from '../../i18n/format';
import { str } from '../../tree/nodeProps';
import { KERNEL_FINISHES } from '../../tree/kernelDefaults';
import {
  finishPatch,
  MAX_ROUGHNESS_UM,
  roughnessOf,
  roughnessPatch,
  roughnessUm,
} from '../../services/design/roughness';
import { SelectRow } from '../common/SelectRow';
import { NumberField, type CommitEditProps } from './DimensionFields';

const CUSTOM = 'custom';

/** A part's finish and, on the Astra engine, the only one that flies it, a roughness of its own. */
export function FinishFields({ node, onCommitChange }: CommitEditProps) {
  const { t } = useTranslation();
  const onAstra = useEngineStore((s) => s.backend) === 'astra';
  const typed = roughnessOf(node) !== undefined;
  const finish = str(node, 'finish', 'normal');
  const um = roughnessUm(node);
  const unit = t('units.micrometer');
  return (
    <>
      <SelectRow
        label={t('prop.finish')}
        value={onAstra && typed ? CUSTOM : finish}
        onChange={(v) => onCommitChange(v === CUSTOM ? roughnessPatch(um) : finishPatch(v))}
        width="min-w-0 flex-1"
      >
        {byLabel([...KERNEL_FINISHES, ...(onAstra ? [CUSTOM] : [])], (f) =>
          f === CUSTOM ? t('prop.finishCustom') : t(`finish.${f}`),
        ).map(([f, text]) => (
          <option key={f} value={f}>
            {text}
          </option>
        ))}
      </SelectRow>
      {onAstra && typed && (
        <NumberField
          label={t('prop.roughness')}
          unit={unit}
          value={um}
          step={1}
          min={0}
          max={MAX_ROUGHNESS_UM}
          onChange={(v) => onCommitChange(roughnessPatch(v))}
        />
      )}
      {typed && (
        <p className="text-[11px] text-ink-faint">
          {onAstra
            ? t('prop.roughnessHint', { finish: t(`finish.${finish}`) })
            : t('prop.roughnessAstraOnly', { roughness: withUnit(fmtUpTo(um, 3), unit) })}
        </p>
      )}
    </>
  );
}
