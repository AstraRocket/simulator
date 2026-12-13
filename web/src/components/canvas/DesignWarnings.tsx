import { useMemo } from 'react';
import { useLauncherT } from '../common/useLauncher';
import { useUnits } from '../../prefs/useUnits';
import { useWorkspaceStore } from '../../state/store';
import { componentName, kernelComponentName, warningText } from '../../services/app/warningText';
import { treeRecoveryDensityOutliers } from '../../services/design/recoveryDensity';
import { tooWideMotors } from '../../services/design/motorWidth';
import { blockedMotors } from '../../services/design/motorBlocked';
import { hairlineTubeFins } from '../../services/design/requiredComponent';
import { fmtNum } from '../../i18n/format';
import { importNoteText } from '../../services/files/importNote';

export function DesignWarnings() {
  const t = useLauncherT();
  const u = useUnits();
  const kernel = useWorkspaceStore((s) => s.info?.warningTexts);
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const outliers = useMemo(() => treeRecoveryDensityOutliers(tree), [tree]);
  const wide = useMemo(() => tooWideMotors(tree, configs), [tree, configs]);
  const blocked = useMemo(() => blockedMotors(tree, configs), [tree, configs]);
  const hairlineFins = useMemo(() => hairlineTubeFins(tree), [tree]);
  const sizeNotes = useWorkspaceStore((s) => s.sizeNotes);
  const dismissSizeNote = useWorkspaceStore((s) => s.dismissSizeNote);
  const changed = sizeNotes.map((n) => importNoteText(n, t));
  const texts = [
    ...(kernel ?? []).map((text) => warningText(text, t, (q, si) => u.fmtSym(q, si))),
    ...outliers.map(({ node, material, density }) => {
      const quantity = material === 'surface' ? 'surfaceDensity' : 'lineDensity';
      return t(material === 'surface' ? 'design.surfaceDensityOutlier' : 'design.lineDensityOutlier', {
        part: componentName(kernelComponentName(node), t),
        density: u.fmt(quantity, density),
        unit: u.sym(quantity),
      });
    }),
    ...wide.map(({ node, designation, diameter, bore }) =>
      t('design.motorTooWide', {
        part: componentName(kernelComponentName(node), t),
        motor: designation,
        diameter: fmtNum(diameter, 1),
        bore: fmtNum(bore, 1),
      }),
    ),
    ...blocked.map(({ node, designation, blocker, overlapM, behind }) =>
      // Behind the mount, how far the motor's front reaches says nothing: a shorter motor sticks out just as far.
      t(behind ? 'design.motorBlockedBehind' : 'design.motorBlocked', {
        part: componentName(kernelComponentName(node), t),
        motor: designation,
        blocker: componentName(kernelComponentName(blocker), t),
        overlap: u.fmtSym('length', overlapM),
      }),
    ),
    ...hairlineFins.map((part) => t('design.tubeFinTooThin', { part: componentName(kernelComponentName(part), t) })),
  ];
  const count = texts.length + changed.length;
  if (!count) return null;

  return (
    <section
      aria-label={t('design.warnings', { count })}
      className="mx-3 mb-2 rounded-xl bg-warn-500/10 p-3 ring-1 ring-warn-400/30"
    >
      <div className="mb-1.5 text-[10px] uppercase tracking-wide text-warn-200">{t('design.warnings', { count })}</div>
      <ul className="space-y-1">
        {texts.map((text, i) => (
          <li key={`${text}-${i}`} className="flex gap-2 text-xs text-warn-200">
            <span aria-hidden>⚠</span>
            <span className="min-w-0">{text}</span>
          </li>
        ))}
        {/* A size the cleanup changed stays listed until dismissed; Undo brings the old value back. */}
        {changed.map((text, i) => (
          <li key={`size-${text}-${i}`} className="flex items-start gap-2 text-xs text-warn-200">
            <span aria-hidden>ⓘ</span>
            <span className="min-w-0 flex-1">{text}</span>
            <button
              type="button"
              onClick={() => dismissSizeNote(i)}
              aria-label={t('design.dismissNote')}
              title={t('design.dismissNote')}
              className="shrink-0 rounded px-1 leading-none text-warn-200 hover:bg-warn-500/20"
            >
              <span aria-hidden>×</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
