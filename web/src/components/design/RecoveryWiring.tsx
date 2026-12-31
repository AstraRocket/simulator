import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceStore } from '../../state/store';
import { updateNode } from '../../services/design/treeEdit';
import {
  altimeters,
  CHARGE_ALTIMETER_KEY,
  deviceWiring,
  isChargeRole,
  MOTOR_CHOICE,
  withDeviceRole,
  type DeviceWiring,
} from '../../services/flight/recoveryCharges';
import { pickDeviceCharge } from '../../services/flight/recoveryBays';
import { SelectRow } from '../common/SelectRow';
import { PropSection } from './PropSection';
import { backupOnly, useChargeChoices } from './useChargeChoices';
import { backupNamed } from '../../i18n/format';

type Part = { id: string; name: string; backup?: boolean; role?: 'drogue' | 'main' | null };

/** One of the design's parts, picked by id: None, then the parts by name. */
export function PartSelect({
  label,
  value,
  options,
  disabled = false,
  width = 'min-w-0 flex-1',
  onChange,
}: {
  label: string;
  value: string | null;
  options: readonly Part[];
  disabled?: boolean;
  width?: string;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <SelectRow<string>
      label={label}
      value={value ?? ''}
      onChange={onChange}
      disabled={disabled || !options.length}
      width={width}
    >
      <option value="">{t('ejectionBay.wiredNone')}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {backupNamed(t, o.name, o.backup, o.role)}
        </option>
      ))}
    </SelectRow>
  );
}

/**
 * One device's charges and the units that fire them. The links live on the charges, so this, the charge's own
 * properties, the unit's and the Bays view all edit the same ones.
 */
function DeviceRows({ wiring }: { wiring: DeviceWiring }) {
  const { t } = useTranslation();
  const tree = useWorkspaceStore((s) => s.tree);
  const applyTreeAction = useWorkspaceStore((s) => s.applyTreeAction);
  const charges = useChargeChoices();
  const units = useMemo(() => altimeters(tree), [tree]);
  return (
    <>
      {([false, true] as const).map((backup) => {
        const held = backup ? wiring.backup : wiring.primary;
        const motor = backup ? wiring.backupMotor : wiring.primaryMotor;
        const chargeId = held?.nodeId ?? (motor ? MOTOR_CHOICE : null);
        // A backup slot lists backup parts only; the motor's charge is not offered twice.
        const offered = backup ? backupOnly(charges, chargeId) : charges;
        return (
          <div key={String(backup)} className="space-y-2">
            <PartSelect
              label={t(backup ? 'ejectionBay.backup' : 'ejectionBay.primary')}
              value={chargeId}
              options={backup && wiring.primaryMotor ? offered.filter((c) => c.id !== MOTOR_CHOICE) : offered}
              onChange={(id) => applyTreeAction((tr) => pickDeviceCharge(tr, wiring.deviceId, backup, id || null))}
            />
            <PartSelect
              label={t('prop.firedBy')}
              value={held?.altimeterId ?? null}
              options={backup ? backupOnly(units, held?.altimeterId ?? null) : units}
              disabled={!held}
              onChange={(id) =>
                held &&
                applyTreeAction((tr) => updateNode(tr, held.nodeId, { [CHARGE_ALTIMETER_KEY]: id || undefined }))
              }
            />
          </div>
        );
      })}
    </>
  );
}

/**
 * On a parachute or streamer: whether it is its stage's drogue or main, the same choice the stage's Drogue device and
 * Main device make, and the charges that deploy it. A device with no role in its stage has the role choice alone.
 */
export function DeviceWiringSection({ deviceId }: { deviceId: string }) {
  const { t } = useTranslation();
  const tree = useWorkspaceStore((s) => s.tree);
  const applyTreeAction = useWorkspaceStore((s) => s.applyTreeAction);
  const wiring = useMemo(() => deviceWiring(tree).find((w) => w.deviceId === deviceId), [tree, deviceId]);
  return (
    <PropSection title={t('prop.deployedBy')}>
      <SelectRow<string>
        label={t('prop.deviceRole')}
        value={wiring?.role ?? ''}
        onChange={(v) => isChargeRole(v) && applyTreeAction((tr) => withDeviceRole(tr, deviceId, v))}
        width="min-w-0 flex-1"
      >
        {!wiring && <option value="">{t('ejectionBay.wiredNone')}</option>}
        <option value="drogue">{t('charges.role_drogue')}</option>
        <option value="main">{t('charges.role_main')}</option>
      </SelectRow>
      <p className="text-[11px] leading-snug text-ink-faint">{t('prop.deviceRoleHint')}</p>
      {wiring && <DeviceRows wiring={wiring} />}
      {wiring && <p className="text-[11px] leading-snug text-ink-faint">{t('prop.wiringHint')}</p>}
    </PropSection>
  );
}

/** On a stage: every device of its recovery plan with its charges and units. */
export function StageWiringSection({ stageId }: { stageId: string }) {
  const { t } = useTranslation();
  const tree = useWorkspaceStore((s) => s.tree);
  const all = useMemo(() => deviceWiring(tree, stageId), [tree, stageId]);
  if (!all.length) return null;
  return (
    <PropSection title={t('prop.recoveryWiring')}>
      {all.map((w) => (
        <div key={w.deviceId} className="space-y-2">
          <h4 className="text-xs font-semibold text-ink-soft">
            {t(`charges.role_${w.role}`)} · {w.deviceName}
          </h4>
          <DeviceRows wiring={w} />
        </div>
      ))}
      <p className="text-[11px] leading-snug text-ink-faint">{t('prop.wiringHint')}</p>
    </PropSection>
  );
}
