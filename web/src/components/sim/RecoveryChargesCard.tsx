import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { unitScope } from '../../prefs/units';
import { NO_VALUE } from '../../i18n/noValue';
import { backupNamed, stagePrefixed } from '../../i18n/format';
import { useWorkspaceStore } from '../../state/store';
import { chargeRows } from '../../services/flight/recoveryCharges';
import { engineTree } from '../../services/design/engineTree';
import { useScopedUnit } from '../common/useScopedUnit';
import { CardGroup } from '../common/CardGroup';

export function RecoveryChargesCard() {
  const { t } = useTranslation();
  const tree = useWorkspaceStore((s) => s.tree);
  // A charge in an ignored part does not fly.
  const rows = useMemo(() => chargeRows(engineTree(tree, 'flight')), [tree]);
  const mass = useScopedUnit(unitScope('ejection', 'saved'), 'mass');
  if (!rows.length) return null;

  const grams = (kg: number | null, motor?: boolean) =>
    kg == null ? (motor ? t('charges.motorEjection') : NO_VALUE) : mass.fmt(kg, 2);
  const wired = (name: string | null) => name != null && <div className="text-[11px] text-ink-muted">{name}</div>;
  return (
    <CardGroup title={t('charges.title')}>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[11px] text-ink-muted">
            <th scope="col" className="py-1 font-medium">
              {t('charges.role')}
            </th>
            <th scope="col" className="py-1 font-medium">
              {t('charges.bay')}
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              {t('charges.primary')} {mass.chip(t('charges.primary'))}
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              {t('charges.backup')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.role}:${r.tubeId}`} className="border-t border-line/5">
              <th scope="row" className="py-1 text-left font-medium text-ink">
                {t(`charges.role_${r.role}`)}
              </th>
              <td className="py-1 text-ink-soft">{stagePrefixed(t, r.stageName, r.tubeName || NO_VALUE)}</td>
              <td className="py-1 text-right tabular-nums text-ink">
                {grams(r.primaryKg, r.primaryMotor)}
                {wired(r.primaryAltimeter ? backupNamed(t, r.primaryAltimeter, r.primaryAltimeterBackup) : null)}
              </td>
              <td className="py-1 text-right tabular-nums text-ink">
                {grams(r.backupKg, r.backupMotor)}
                {wired(r.backupAltimeter ? backupNamed(t, r.backupAltimeter, r.backupAltimeterBackup) : null)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </CardGroup>
  );
}
