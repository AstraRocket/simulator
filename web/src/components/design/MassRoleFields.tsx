import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ComponentNode } from '../../engine/types';
import { useWorkspaceStore } from '../../state/store';
import { updateNode } from '../../services/design/treeEdit';
import {
  ALTIMETER_BACKUP_KEY,
  altimeters,
  CHARGE_ALTIMETER_KEY,
  CHARGE_DEVICE_KEY,
  CHARGE_ORDER_KEY,
  CHARGE_ROLE_KEY,
  chargeDevices,
  deviceRoles,
  isAltimeter,
  isCharge,
  isChargeRole,
  UNIT_ROLE_KEY,
  withChargeDevice,
  withChargeRole,
} from '../../services/flight/recoveryCharges';
import { Check } from '../common/Check';
import { PartSelect } from './RecoveryWiring';
import { backupOnly } from './useChargeChoices';
import { SelectRow } from '../common/SelectRow';
import { NumberRow } from '../common/NumberRow';
import { QNum } from '../sim/QNum';
import { useUnits } from '../../prefs/useUnits';
import { EJECTION_FIELD_LIMITS } from '../../services/flight/ejectionCharge';
import {
  isShearPins,
  PIN_COUNT_KEY,
  PIN_FORCE_KEY,
  PIN_RING_KEY,
  PIN_SIZE_KEY,
  PIN_SIZES,
  PIN_STRENGTH_N,
  pinCountOf,
  pinRingDiameter,
  pinSizeOf,
  type PinSize,
} from '../../services/flight/ejectionBay';

/**
 * What a mass object's type makes it in the recovery wiring, set on the part itself so nothing is read from a name:
 * an altimeter or flight computer can be the backup unit, and a deployment charge says whether it is the backup, the
 * device it deploys and the unit that fires it. The Bays view edits the same links. A shear pin object says how many
 * pins, their size and the ring they sit on, which is where a bay gets its pins.
 */
export function MassRoleFields({ node }: { node: ComponentNode }) {
  const { t } = useTranslation();
  const tree = useWorkspaceStore((s) => s.tree);
  const applyTreeAction = useWorkspaceStore((s) => s.applyTreeAction);
  const devices = useMemo(() => chargeDevices(tree), [tree]);
  const units = useMemo(() => altimeters(tree), [tree]);
  const roles = useMemo(() => deviceRoles(tree), [tree]);
  const id = node.id;
  if (typeof id !== 'string') return null;
  const set = (patch: Partial<ComponentNode>) => applyTreeAction((tr) => updateNode(tr, id, patch));

  if (isAltimeter(node)) {
    return (
      <div className="space-y-2">
        <Check
          checked={node[ALTIMETER_BACKUP_KEY] === true}
          onChange={(on) => set({ [ALTIMETER_BACKUP_KEY]: on ? true : undefined })}
          label={t('prop.backupUnit')}
          align="start"
        />
        <SelectRow<string>
          label={t('prop.unitRole')}
          value={isChargeRole(node[UNIT_ROLE_KEY]) ? node[UNIT_ROLE_KEY] : ''}
          onChange={(v) => set({ [UNIT_ROLE_KEY]: v || undefined })}
          width="min-w-0 flex-1"
        >
          <option value="">{t('prop.unitRoleBoth')}</option>
          <option value="drogue">{t('charges.role_drogue')}</option>
          <option value="main">{t('charges.role_main')}</option>
        </SelectRow>
      </div>
    );
  }
  if (isShearPins(node)) return <PinFields node={node} set={set} />;
  if (!isCharge(node)) return null;
  const device = node[CHARGE_DEVICE_KEY];
  const unit = node[CHARGE_ALTIMETER_KEY];
  const tag = node[CHARGE_ROLE_KEY];
  const unitId = typeof unit === 'string' && units.some((a) => a.id === unit) ? unit : null;
  return (
    <div className="space-y-2">
      <Check
        checked={node[CHARGE_ORDER_KEY] === 'backup'}
        onChange={(on) => set({ [CHARGE_ORDER_KEY]: on ? 'backup' : 'primary' })}
        label={t('prop.backupCharge')}
        align="start"
      />
      <SelectRow<string>
        label={t('prop.unitRole')}
        value={(typeof device === 'string' && roles.get(device)) || (isChargeRole(tag) ? tag : '')}
        onChange={(v) => applyTreeAction((tr) => withChargeRole(tr, id, isChargeRole(v) ? v : null))}
        width="min-w-0 flex-1"
      >
        <option value="">{t('ejectionBay.wiredNone')}</option>
        <option value="drogue">{t('charges.role_drogue')}</option>
        <option value="main">{t('charges.role_main')}</option>
      </SelectRow>
      <PartSelect
        label={t('prop.chargeDeploys')}
        value={typeof device === 'string' && devices.some((d) => d.id === device) ? device : null}
        options={devices}
        onChange={(v) => applyTreeAction((tr) => withChargeDevice(tr, id, v || null))}
      />
      <PartSelect
        label={t('prop.chargeWiredTo')}
        value={unitId}
        options={node[CHARGE_ORDER_KEY] === 'backup' ? backupOnly(units, unitId) : units}
        onChange={(v) => set({ [CHARGE_ALTIMETER_KEY]: v || undefined })}
      />
      <p className="text-[11px] leading-snug text-ink-faint">{t('prop.chargeHint')}</p>
    </div>
  );
}

const positive = (v: unknown): number | null => (typeof v === 'number' && v > 0 ? v : null);

function PinFields({ node, set }: { node: ComponentNode; set: (patch: Partial<ComponentNode>) => void }) {
  const { t } = useTranslation();
  const u = useUnits();
  const tree = useWorkspaceStore((s) => s.tree);
  const size = pinSizeOf(node);
  // The airframe's outside is the ring until one is typed.
  const outsideM = useMemo(() => pinRingDiameter(tree, { ...node, [PIN_RING_KEY]: undefined }), [tree, node]);
  return (
    <div className="space-y-2">
      <NumberRow
        label={t('ejectionTool.pinCount')}
        unit={<span aria-hidden className="inline-block min-w-10" />}
        {...EJECTION_FIELD_LIMITS.pinCount}
        commitOnBlur
        value={pinCountOf(node)}
        onChange={(v) => set({ [PIN_COUNT_KEY]: v == null ? 0 : Math.round(v) })}
      />
      <SelectRow<PinSize>
        label={t('bays.pinSize')}
        value={size}
        onChange={(v) => set({ [PIN_SIZE_KEY]: v })}
        width="min-w-0 flex-1"
      >
        {PIN_SIZES.map((z) => (
          <option key={z} value={z}>{`#${z}`}</option>
        ))}
      </SelectRow>
      <QNum
        label={t('ejectionTool.pinForce')}
        field="bayPinForce"
        digits={1}
        kind="force"
        u={u}
        {...EJECTION_FIELD_LIMITS.pinForce}
        commitOnBlur
        placeholderSi={PIN_STRENGTH_N[size]}
        value={positive(node[PIN_FORCE_KEY])}
        onChange={(v) => set({ [PIN_FORCE_KEY]: v ?? undefined })}
      />
      <QNum
        label={t('prop.pinRing')}
        field="pinRing"
        kind="length"
        u={u}
        stepSi={0.001}
        minSi={0.001}
        commitOnBlur
        placeholderSi={outsideM > 0 ? outsideM : undefined}
        value={positive(node[PIN_RING_KEY])}
        onChange={(v) => set({ [PIN_RING_KEY]: v ?? undefined })}
      />
    </div>
  );
}
