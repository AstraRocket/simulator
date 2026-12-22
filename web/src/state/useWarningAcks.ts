import { useWorkspaceStore } from './store';

/** What the open design has acknowledged, and the two ways to change it. */
export function useWarningAcks() {
  const acks = useWorkspaceStore((s) => s.warningAcks);
  const acknowledge = useWorkspaceStore((s) => s.acknowledgeWarning);
  const unacknowledge = useWorkspaceStore((s) => s.unacknowledgeWarning);
  return { acks, acknowledge, unacknowledge };
}
