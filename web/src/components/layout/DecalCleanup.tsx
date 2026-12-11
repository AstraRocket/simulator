import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { confirm } from '../../state/confirmStore';
import { liveDecalTexts } from '../../state/decalSweep';
import { findUnusedDecals, otherTabsOpen, removeUnusedDecals } from '../../services/storage/decalCleanup';
import { appName } from '../../services/app/appInfo';
import { errorMessage } from '../../services/app/errorMessage';
import { fmtMb } from '../../i18n/format';
import { StatusLine } from '../common/StatusLine';

/** Settings ▸ General: removes the stored decal images nothing names, after saying how many and how much. */
export function DecalCleanup() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setStatus(t('settings.decalCleanupBusy'));
    try {
      if ((await otherTabsOpen()) === true) {
        setStatus(t('settings.decalCleanupOtherTabs', { app: appName() }));
        return;
      }
      const found = await findUnusedDecals(liveDecalTexts());
      if (!found) {
        setStatus(t('settings.decalCleanupUnsupported'));
        return;
      }
      if (!found.hashes.length) {
        setStatus(t('settings.decalCleanupNone'));
        return;
      }
      const ok = await confirm({
        title: t('settings.decalCleanup'),
        message: t('settings.decalCleanupConfirm', {
          n: found.hashes.length,
          mb: fmtMb(found.bytes),
          app: appName(),
        }),
        confirmLabel: t('settings.decalCleanupConfirmLabel'),
        danger: true,
      });
      if (!ok) {
        setStatus(null);
        return;
      }
      const removed = await removeUnusedDecals(found);
      setStatus(
        removed
          ? t('settings.decalCleanupDone', { n: removed })
          : t('settings.decalCleanupOtherTabs', { app: appName() }),
      );
    } catch (e) {
      setStatus(t('settings.decalCleanupFailed', { reason: errorMessage(e) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1">
      <button
        onClick={() => void run()}
        disabled={busy}
        className="w-full rounded-lg bg-raised px-3 py-1.5 text-xs font-medium text-ink-soft ring-1 ring-line/10 hover:bg-elevated disabled:opacity-50"
      >
        {t('settings.decalCleanup')}
      </button>
      <p className="text-[11px] leading-snug text-ink-faint">{t('settings.decalCleanupHint')}</p>
      <StatusLine tone="muted" size="fine">
        {status}
      </StatusLine>
    </div>
  );
}
