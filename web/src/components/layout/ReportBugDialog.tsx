import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { saveBugReport, writeBugReport, type ReportFile } from '../../services/bugReport/bugReport';
import { DISCORD_BUG_REPORT_URL, DISCORD_INVITE_URL, NEW_ISSUE_URL } from '../../services/app/discord';
import { pageBackendPref } from '../../engine/backend';
import { useEngineStore } from '../../state/engineStore';
import { useWorkspaceStore } from '../../state/store';
import { fireAction } from '../../state/fireAction';
import { Check } from '../common/Check';
import { Dialog } from '../common/Dialog';
import { DialogButton, DialogActions } from '../common/DialogButton';

const link = 'text-accent-400 underline';

// How to report a bug: join the Discord server, then report it in the bug report channel with a bug report file
// (services/bugReport/bugReport.ts), or attach the file to a GitHub issue. Either way the file is shown in full
// first, and nothing is saved until the user confirms. A link can't carry the file, so reporting opens the channel
// and saves the file, and the user drags it in. A design goes as its own .ork file, the same one Export ▸ OpenRocket
// saves, never inside this one.
export function ReportBugDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const [withOrk, setWithOrk] = useState(true);
  // Export ▸ OpenRocket's own condition: a design the engine has built.
  const canSaveOrk = useWorkspaceStore((s) => !!s.info);
  const saveOrk = useWorkspaceStore((s) => s.saveOrk);
  // The file being looked over, and whether confirming it goes on to Discord.
  const [file, setFile] = useState<ReportFile | null>(null);
  const [toDiscord, setToDiscord] = useState(false);

  function review(report: boolean) {
    setFailed(false);
    try {
      const { phase, backend, error } = useEngineStore.getState();
      const { tab, view } = useWorkspaceStore.getState();
      setToDiscord(report);
      setFile(
        writeBugReport({ engine: { preference: pageBackendPref(), backend, phase, error }, view: `${tab}/${view}` }),
      );
    } catch (e) {
      console.error('bug report not written', e);
      setFailed(true);
    }
  }

  // The channel opens first, in the click itself, or the browser blocks the new tab; the save needs no click.
  function confirm() {
    if (!file) return;
    if (toDiscord) window.open(DISCORD_BUG_REPORT_URL, '_blank', 'noopener,noreferrer');
    void saveBugReport(file);
    // Without the preview images, which only file browsers show.
    if (withOrk && canSaveOrk) fireAction(saveOrk());
    setFile(null);
  }

  return (
    <>
      <Dialog id="report-bug" title={t('bugReport.title')} onClose={onClose} size="md" layout="pad" expandable={false}>
        <div className="space-y-3 text-sm leading-relaxed text-ink-soft">
          <p>{t('bugReport.join')}</p>
          <p>{t('bugReport.report')}</p>
          <p className="text-xs text-ink-faint">{t('bugReport.file')}</p>
          <Check
            align="start"
            checked={withOrk && canSaveOrk}
            disabled={!canSaveOrk}
            onChange={setWithOrk}
            label={t('bugReport.withOrk')}
            hint={t('bugReport.withOrkHint')}
          />
          <p className="text-xs text-ink-faint">
            {t('bugReport.github')}{' '}
            <a href={NEW_ISSUE_URL} target="_blank" rel="noopener noreferrer" className={link}>
              {t('bugReport.githubLink')}
            </a>
          </p>
          {failed && (
            <p role="alert" className="text-danger-400">
              {t('bugReport.failed')}{' '}
              <a href={DISCORD_BUG_REPORT_URL} target="_blank" rel="noopener noreferrer" className={link}>
                {t('bugReport.openChannel')}
              </a>
            </p>
          )}
        </div>
        <DialogActions>
          <DialogButton onClick={() => review(false)}>{t('bugReport.saveButton')}</DialogButton>
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-raised px-4 py-2 text-sm font-medium text-ink ring-1 ring-line/10 hover:bg-elevated"
          >
            {t('bugReport.joinButton')}
          </a>
          <DialogButton variant="primary" onClick={() => review(true)}>
            {t('bugReport.reportButton')}
          </DialogButton>
        </DialogActions>
      </Dialog>
      {/* What is in the file, word for word, before anything is saved. */}
      {file && (
        <Dialog
          id="report-bug-review"
          title={t('bugReport.reviewTitle')}
          onClose={() => setFile(null)}
          layer="over"
          layout="pad"
          size="lg"
          expandable={false}
        >
          <p className="text-sm leading-relaxed text-ink-soft">
            {t(toDiscord ? 'bugReport.reviewReport' : 'bugReport.reviewSave')}
          </p>
          <pre
            // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- scrolls, so it must take focus
            tabIndex={0}
            aria-label={t('bugReport.reviewTitle')}
            className="mt-2 max-h-[50vh] overflow-auto whitespace-pre-wrap break-all rounded bg-raised px-2 py-1 font-mono text-[11px] text-ink-soft select-text"
          >
            {file.text}
          </pre>
          <DialogActions>
            <DialogButton onClick={() => setFile(null)}>{t('common.cancel')}</DialogButton>
            <DialogButton variant="primary" onClick={confirm}>
              {t(toDiscord ? 'bugReport.confirmReport' : 'bugReport.confirmSave')}
            </DialogButton>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
