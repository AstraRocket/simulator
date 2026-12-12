import { useWorkspaceStore } from './store';
import { useConfirmStore } from './confirmStore';
import { usePromptStore } from './promptStore';
import { jobRunning } from './runSlice';
import { unchangedSinceWrite } from './writtenWorkspace';
import { savingFile } from '../services/files/saveFile';
import { holdingWork } from './holdsWork';

// Open dialogs count: an import can be waiting on one mid-action. So does a save, from the dialog to the last write,
// and a dialog draft or a recording (holdsWork.ts).
export function workInProgress(): boolean {
  return (
    jobRunning(useWorkspaceStore.getState()) ||
    savingFile() ||
    useConfirmStore.getState().request !== null ||
    usePromptStore.getState().request !== null ||
    holdingWork()
  );
}

/**
 * What a reload this tab did not ask for would take away: the above, the undo history, an edit not
 * yet stored, or a save that is failing. The active-design pointer is shared, so a reloaded tab can
 * also come back on another tab's design.
 */
export function reloadLosesWork(): boolean {
  const s = useWorkspaceStore.getState();
  return (
    workInProgress() ||
    s.past.length > 0 ||
    s.future.length > 0 ||
    s.storageNotices.save !== null ||
    !unchangedSinceWrite(s)
  );
}
