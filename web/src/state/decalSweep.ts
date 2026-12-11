import { useWorkspaceStore } from './store';

/** What this tab holds that can name a decal image and is not stored yet: the open design, its undo history, the clipboard. */
export function liveDecalTexts(): string[] {
  const s = useWorkspaceStore.getState();
  return [s.tree, s.past, s.future, s.clipboard].map((v) => JSON.stringify(v ?? null));
}
