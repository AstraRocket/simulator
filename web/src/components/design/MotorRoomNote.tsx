import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ComponentNode } from '../../engine/types';
import { useWorkspaceStore } from '../../state/store';
import { useUnits } from '../../prefs/useUnits';
import { partLabel } from '../../i18n/format';
import { motorRoom } from '../../services/design/motorBlocked';

/**
 * Under a motor mount's motor fields: how long a motor it has room for, estimated from the parts ahead of the seat,
 * and what stops it. The motor picker's fit filter uses the same figure.
 */
export function MotorRoomNote({ node }: { node: ComponentNode }) {
  const { t } = useTranslation();
  const u = useUnits();
  const tree = useWorkspaceStore((s) => s.tree);
  const id = node.motorMount === true ? node.id : undefined;
  const room = useMemo(() => (id ? motorRoom(tree, id) : null), [tree, id]);
  if (!room) return null;
  const length = u.fmtSym('motorDimensions', room.lengthM);
  return (
    <p className="mt-1 text-[11px] leading-snug text-ink-faint">
      {room.limitedBy
        ? t('prop.motorRoom', { length, part: partLabel(t, room.limitedBy) })
        : t('prop.motorRoomOpen', { length })}
    </p>
  );
}
