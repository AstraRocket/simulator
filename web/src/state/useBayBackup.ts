import { useEffect, useRef } from 'react';
import i18n from '../i18n';
import { useWorkspaceStore, selectDesignName } from './store';
import { confirm } from './confirmStore';
import { hasBayRecords } from '../services/flight/recoveryBays';
import { bayCopyOf, forgetBaysUnlessUsed, rememberBays, restoreBays, savedBays } from '../services/storage/bayStore';

// Typing a new name passes through every prefix; only the name it settles on is kept.
const FORGET_AFTER_MS = 2000;

// Desktop OpenRocket drops the bay element on save, so a browser copy restores it.
export function useBayBackup(): void {
  const tree = useWorkspaceStore((s) => s.tree);
  const name = useWorkspaceStore(selectDesignName);
  const loadedMeta = useWorkspaceStore((s) => s.loadedMeta);
  const written = useRef('');
  // The name this design's records were last kept under, and the load they belong to.
  const kept = useRef<{ name: string; loadedMeta: typeof loadedMeta } | null>(null);
  // Names this design has left, by a rename or by clearing every record.
  const left = useRef(new Set<string>());

  useEffect(() => {
    const has = hasBayRecords(tree);
    const prev = kept.current;
    // A new load is a different design: the copy it left behind is still its own.
    if (prev && prev.loadedMeta === loadedMeta && (prev.name !== name || !has)) left.current.add(prev.name);
    if (!has) {
      kept.current = null;
      written.current = '';
    } else {
      left.current.delete(name);
      kept.current = { name, loadedMeta };
      const stamp = `${name}\n${JSON.stringify(bayCopyOf(tree))}`;
      if (stamp !== written.current) {
        written.current = stamp;
        void rememberBays(name, tree);
      }
    }
    if (!left.current.size) return;
    const timer = setTimeout(() => {
      const s = useWorkspaceStore.getState();
      const current = selectDesignName(s);
      const stillHas = hasBayRecords(s.tree);
      for (const gone of left.current) {
        if (gone === current && stillHas) continue;
        void forgetBaysUnlessUsed(gone, s.activeDesignId);
      }
      left.current.clear();
    }, FORGET_AFTER_MS);
    return () => clearTimeout(timer);
  }, [tree, name, loadedMeta]);

  useEffect(() => {
    if (!loadedMeta) return;
    const s = useWorkspaceStore.getState();
    if (hasBayRecords(s.tree)) return;
    const designName = selectDesignName(s);
    let live = true;
    void (async () => {
      const copy = await savedBays(designName);
      if (!live || !copy) return;
      const fits = restoreBays(useWorkspaceStore.getState().tree, copy).restored;
      if (!fits) return;
      // Asked, not assumed: another design with this name and these tube sizes matches too.
      const yes = await confirm({
        title: i18n.t('recoveryBays.askTitle'),
        message: i18n.t('recoveryBays.ask', { n: fits, name: designName }),
        confirmLabel: i18n.t('recoveryBays.askConfirm'),
        cancelLabel: i18n.t('recoveryBays.askCancel'),
      });
      if (!live) return;
      const now = useWorkspaceStore.getState();
      if (now.loadedMeta !== loadedMeta || hasBayRecords(now.tree)) return;
      if (!yes) {
        void forgetBaysUnlessUsed(designName, now.activeDesignId);
        return;
      }
      const { tree: restored, restored: count } = restoreBays(now.tree, copy);
      if (!count) return;
      // Not an undo step: it completes the load, as the file would have had desktop kept it.
      useWorkspaceStore.setState({
        tree: restored,
        loadedMeta: {
          ...loadedMeta,
          notes: [...loadedMeta.notes, { key: 'recoveryBays.restored', values: { n: count } }],
        },
      });
    })();
    return () => {
      live = false;
    };
  }, [loadedMeta]);
}
