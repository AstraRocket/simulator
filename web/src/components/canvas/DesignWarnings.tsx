import { useWarningAcks } from '../../state/useWarningAcks';
import { useMemo } from 'react';
import { useLauncherT } from '../common/useLauncher';
import { useUnits } from '../../prefs/useUnits';
import { useWorkspaceStore } from '../../state/store';
import { componentName, kernelComponentName, warningText } from '../../services/app/warningText';
import { treeRecoveryDensityOutliers } from '../../services/design/recoveryDensity';
import { tooWideMotors } from '../../services/design/motorWidth';
import { blockedMotors } from '../../services/design/motorBlocked';
import { bayMisfits, type BayMisfit } from '../../services/design/bayFit';
import { hairlineTubeFins } from '../../services/design/requiredComponent';
import { fmtNum } from '../../i18n/format';
import { importNoteText } from '../../services/files/importNote';
import { engineAckItem, isAcknowledged, type AckItem } from '../../services/app/warningAck';
import { AckButton, AcknowledgedFold } from '../common/WarningAck';

/** A warning's words, and what acknowledging it would record. */
interface Entry {
  text: string;
  ack: AckItem | null;
}

/** A warning with no figure to compare: it comes back when it reads differently. */
const plain = (id: string, text: string): Entry => ({ text, ack: { id, level: 1, value: null, margin: 0, text } });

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
  const misfits = useMemo(() => bayMisfits(tree), [tree]);
  const sizeNotes = useWorkspaceStore((s) => s.sizeNotes);
  const dismissSizeNote = useWorkspaceStore((s) => s.dismissSizeNote);
  const { acks, acknowledge, unacknowledge } = useWarningAcks();
  const changed = sizeNotes.map((n) => importNoteText(n, t));
  const entries: Entry[] = [
    ...(kernel ?? []).map((message) => ({
      text: warningText(message, t, (q, si) => u.fmtSym(q, si)),
      ack: engineAckItem('design', { message }),
    })),
    ...outliers.map(({ node, material, density }) => {
      const quantity = material === 'surface' ? 'surfaceDensity' : 'lineDensity';
      const text = t(material === 'surface' ? 'design.surfaceDensityOutlier' : 'design.lineDensityOutlier', {
        part: componentName(kernelComponentName(node), t),
        density: u.fmt(quantity, density),
        unit: u.sym(quantity),
      });
      return plain(`design:density:${node.id as string}`, text);
    }),
    ...wide.map(({ node, designation, diameter, bore }) => {
      const text = t('design.motorTooWide', {
        part: componentName(kernelComponentName(node), t),
        motor: designation,
        diameter: fmtNum(diameter, 1),
        bore: fmtNum(bore, 1),
      });
      // Worse by more than half a millimeter over the bore brings it back.
      const ack = {
        id: `design:wide:${node.id as string}:${designation}`,
        level: 1,
        value: diameter - bore,
        margin: 0.5,
      };
      return { text, ack: { ...ack, text } };
    }),
    ...blocked.map(({ node, designation, blocker, overlapM, behind }) => {
      // Behind the mount, how far the motor's front reaches says nothing: a shorter motor sticks out just as far.
      const text = t(behind ? 'design.motorBlockedBehind' : 'design.motorBlocked', {
        part: componentName(kernelComponentName(node), t),
        motor: designation,
        blocker: componentName(kernelComponentName(blocker), t),
        overlap: u.fmtSym('length', overlapM),
      });
      // Meters: half a millimeter further into the part brings it back.
      const id = `design:blocked:${node.id as string}:${designation}:${blocker.id as string}`;
      return { text, ack: { id, level: 1, value: overlapM, margin: 0.0005, text } };
    }),
    ...misfits.map((m) => {
      const { text, id, value } = misfitText(m);
      // Meters: half a millimeter further out brings it back.
      return { text, ack: { id, level: 1, value, margin: 0.0005, text } };
    }),
    ...hairlineFins.map((part) =>
      plain(
        `design:thin:${part.id as string}`,
        t('design.tubeFinTooThin', { part: componentName(kernelComponentName(part), t) }),
      ),
    ),
  ];
  function misfitText(m: BayMisfit): { text: string; id: string; value: number } {
    const part = componentName(kernelComponentName(m.node), t);
    const key = `design:bay:${m.kind}:${m.node.id as string}`;
    switch (m.kind) {
      case 'wide':
        return {
          text: t('design.packedTooWide', {
            part,
            parent: componentName(kernelComponentName(m.parent), t),
            diameter: u.fmtSym('length', m.diameterM),
            bore: u.fmtSym('length', m.boreM),
          }),
          id: key,
          value: m.diameterM - m.boreM,
        };
      case 'past':
        return {
          text: t('design.packedPastEnd', {
            part,
            parent: componentName(kernelComponentName(m.parent), t),
            over: u.fmtSym('length', m.overM),
          }),
          id: key,
          value: m.overM,
        };
      case 'overlap':
        return {
          text: t('design.packedOverlaps', {
            part,
            blocker: componentName(kernelComponentName(m.blocker), t),
            overlap: u.fmtSym('length', m.overlapM),
          }),
          id: `${key}:${m.blocker.id as string}`,
          value: m.overlapM,
        };
    }
  }
  const count = entries.length + changed.length;
  if (!count) return null;
  const isFolded = (e: Entry) => !!e.ack && isAcknowledged(acks, e.ack);
  const shown = entries.filter((e) => !isFolded(e));
  const folded = entries.flatMap((e) => (e.ack && isFolded(e) ? [{ id: e.ack.id, text: e.text }] : []));

  return (
    <section
      aria-label={t('design.warnings', { count })}
      className="mx-3 mb-2 rounded-xl bg-warn-500/10 p-3 ring-1 ring-warn-400/30"
    >
      <div className="mb-1.5 text-[10px] uppercase tracking-wide text-warn-200">{t('design.warnings', { count })}</div>
      <ul className="space-y-1">
        {shown.map(({ text, ack }, i) => (
          <li key={`${text}-${i}`} className="flex gap-2 text-xs text-warn-200">
            <span aria-hidden>⚠</span>
            <span className="min-w-0 flex-1">{text}</span>
            {ack && <AckButton onClick={() => acknowledge(ack)} />}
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
        <AcknowledgedFold className="text-warn-200" items={folded} onRestore={unacknowledge} />
      </ul>
    </section>
  );
}
