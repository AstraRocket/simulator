import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceStore } from '../../state/store';
import { chargeParts, MOTOR_CHOICE } from '../../services/flight/recoveryCharges';

type Part = { id: string; name: string; backup?: boolean; role?: 'drogue' | 'main' | null };

/**
 * What a device's primary or backup can be: the design's charge parts and the motor's ejection charge, by name. The
 * motor's is not a part: as the primary it is the device's deployment event, as the backup a mark on the device.
 */
export function useChargeChoices(): Part[] {
  const { t } = useTranslation();
  const tree = useWorkspaceStore((s) => s.tree);
  return useMemo(
    () =>
      [...chargeParts(tree), { id: MOTOR_CHOICE, name: t('charges.motorEjection') }].sort((x, y) =>
        x.name.localeCompare(y.name),
      ),
    [tree, t],
  );
}

/**
 * What a backup slot offers: the parts marked as backup, and the motor's ejection charge where the list has it. The
 * one already held stays listed whatever its mark, so a slot never shows None over a link that is there.
 */
export function backupOnly<T extends Part>(parts: readonly T[], held: string | null): T[] {
  return parts.filter((p) => p.backup === true || p.id === MOTOR_CHOICE || p.id === held);
}
