import { useTranslation } from 'react-i18next';
import type { ComponentNode } from '../../engine/types';
import { useWorkspaceStore, selectConfig } from '../../state/store';
import { useMmrocketInUse } from './useMmrocketInUse';
import { useUnits } from '../../prefs/useUnits';
import { publishedExit } from '../../services/motors/nozzleExits';
import { motorName } from '../../services/motors/motorName';
import { stageNozzleMotors } from '../../services/motors/stageNozzleMotors';

/**
 * Under a blank stage nozzle exit, while the MMRocket model is in use on Astra: the exit each of the stage's motors
 * flies instead, and whose published figure it is, so a filled-in number is never mistaken for one the user typed.
 */
export function PublishedNozzleNote({ node }: { node: ComponentNode }) {
  const { t } = useTranslation();
  const u = useUnits();
  const config = useWorkspaceStore(selectConfig);
  const tree = useWorkspaceStore((s) => s.tree);
  const inUse = useMmrocketInUse();
  const typed = typeof node.nozzleExitDiameter === 'number' && node.nozzleExitDiameter > 0;
  if (!inUse || typed) return null;
  const motors = stageNozzleMotors(tree, config, node);
  if (!motors.length) return null;
  return (
    <div className="mt-1 space-y-0.5 text-[11px] leading-snug text-ink-faint">
      <p>{t('prop.publishedNozzleHint')}</p>
      <ul className="list-disc pl-4">
        {motors.map((spec, i) => {
          const found = publishedExit(spec);
          const motor = motorName(spec);
          if (!found) return <li key={i}>{t('prop.publishedNozzleNone', { motor })}</li>;
          const values = { motor, exit: u.fmtSym('motorDimensions', found.exit), maker: found.manufacturer };
          return (
            <li key={i}>
              {found.part
                ? t('prop.publishedNozzleRow', { ...values, part: found.part })
                : t('prop.publishedNozzleRowNoPart', values)}
              {found.confidence !== 'high' && ` ${t('prop.publishedNozzleUncertain')}`}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
