import { useTranslation } from 'react-i18next';
import type { ComponentNode, MotorSpec } from '../../engine/types';
import { useWorkspaceStore, selectConfig } from '../../state/store';
import { useMmrocketInUse } from './useMmrocketInUse';
import { useUnits } from '../../prefs/useUnits';
import { publishedExit } from '../../services/motors/nozzleExits';
import { motorName } from '../../services/motors/motorName';
import { stageNozzleMotors } from '../../services/motors/stageNozzleMotors';

const ownExit = (spec: MotorSpec): number | null =>
  spec.nozzleExitDiameter !== undefined && spec.nozzleExitDiameter > 0
    ? Math.min(spec.nozzleExitDiameter, spec.diameter)
    : null;

/**
 * Under a blank stage nozzle exit: the exit each of the stage's motors flies instead, so a filled-in number is never
 * mistaken for one the user typed. A motor's own exit (the motor dialog's, or the file's) flies on any model; without
 * one, the MMRocket model on Astra flies the maker's published exit, and whose it is is named. A stage marked
 * `nozzleOff` flies none of them on the MMRocket model, and the note says so.
 */
export function PublishedNozzleNote({ node }: { node: ComponentNode }) {
  const { t } = useTranslation();
  const u = useUnits();
  const config = useWorkspaceStore(selectConfig);
  const tree = useWorkspaceStore((s) => s.tree);
  const inUse = useMmrocketInUse();
  const typed = typeof node.nozzleExitDiameter === 'number' && node.nozzleExitDiameter > 0;
  if (typed) return null;
  const noteClass = 'mt-1 space-y-0.5 text-[11px] leading-snug text-ink-faint';
  if (inUse && node.nozzleOff === true) {
    return (
      <div className={noteClass}>
        <p>{t('prop.nozzleOffNote')}</p>
      </div>
    );
  }
  const motors = stageNozzleMotors(tree, config, node);
  const anyOwn = motors.some((spec) => ownExit(spec) !== null);
  if (!motors.length || (!inUse && !anyOwn)) return null;
  const hint = !anyOwn ? 'prop.publishedNozzleHint' : inUse ? 'prop.ownNozzleHintMmrocket' : 'prop.ownNozzleHint';
  return (
    <div className={noteClass}>
      <p>{t(hint)}</p>
      <ul className="list-disc pl-4">
        {motors.map((spec, i) => {
          const motor = motorName(spec);
          const own = ownExit(spec);
          if (own !== null)
            return <li key={i}>{t('prop.ownNozzleRow', { motor, exit: u.fmtSym('motorDimensions', own) })}</li>;
          if (!inUse) return <li key={i}>{t('prop.ownNozzleNone', { motor })}</li>;
          const found = publishedExit(spec);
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
