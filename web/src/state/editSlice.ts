import type { StateCreator } from 'zustand';
import { withChargeRoles } from '../services/flight/recoveryCharges';
import { scalePart, scaleRocket, type ScaleOptions, type ScaleScope } from '../services/design/scaleRocket';
import type { RocketTree, ComponentNode, ComponentType as PartType } from '../engine/types';
import { findNode } from '../tree/findParts';
import {
  patchChangesNode,
  updateNodeDraft,
  removeNode,
  addPart,
  addStage,
  moveNode,
  setStageDrogue,
  setStageMain,
  sizeNotesOf,
  syncDerived,
} from '../services/design/treeEdit';
import { withSizeNotes, type SizeNote } from '../services/design/sizeRules';
import { canRemove, duplicateNode, pasteNode, type PastePlace } from '../services/design/clipboard';
import { moveNodeTo } from '../services/design/treeMove';
import { writePartClipboard } from '../services/storage/partClipboard';
import { withFilletDefault } from '../services/design/filletDefault';
import {
  documentMaterialsOf,
  withDocumentMaterial,
  withDocumentMaterials,
  type DocumentMaterial,
} from '../services/materials/documentMaterials';
import { reconcileConfigs, followMountIgnition } from '../services/flight/flightConfigs';
import { loadSettings } from '../services/storage/settings';
import { defaultMaterialPatch } from '../services/design/materialSlots';
import type { WorkspaceState } from './store';

// Only types from './store': store.ts calls `createEditSlice` while still loading.
export interface EditSlice {
  scaleDesign: (factor: number, scope?: ScaleScope, options?: ScaleOptions) => void;
  setSelectedId: (id: string | null) => void;
  patchSelected: (patch: Partial<ComponentNode>) => void;
  applyTreeAction: (change: (tree: RocketTree, origins: Map<string, string>) => RocketTree) => void;
  /** `null` deviceId means single deployment. */
  setStageDrogue: (stageId: string, deviceId: string | null) => void;
  setStageMain: (stageId: string, deviceId: string) => void;
  removeSelected: () => void;
  copySelected: () => void;
  cutSelected: () => void;
  pasteClipboard: () => void;
  duplicateSelected: () => void;
  addPartToTree: (type: PartType) => void;
  addStageToTree: () => void;
  moveSelected: (dir: -1 | 1) => void;
  /** A drag in the tree: the part and its subtree, selected where they land. */
  movePart: (id: string, place: PastePlace) => void;
  updateDesignMeta: (
    patch: Partial<
      Pick<
        RocketTree,
        | 'name'
        | 'designer'
        | 'kitName'
        | 'comment'
        | 'revision'
        | 'designType'
        | 'kitManufacturer'
        | 'kitPartNumber'
        | 'revisionLog'
        | 'baseDragHack'
      >
    >,
  ) => void;
  addDocumentMaterial: (m: DocumentMaterial) => void;
}

/** An open panel edit: the tree it last stored, the same edit before the size rules, and the notes before it began. */
export interface EditDraft {
  stored: RocketTree;
  draft: RocketTree;
  notesBefore: readonly SizeNote[];
}

interface EditSliceShared {
  beginEdit: () => void;
  recordStep: () => void;
  commitTree: (next: RocketTree, extra?: Partial<WorkspaceState>, origins?: ReadonlyMap<string, string>) => boolean;
  /** Null outside a panel edit, or once anything else changed the tree. */
  editDraft: () => EditDraft | null;
  setEditDraft: (draft: EditDraft) => void;
}

export const createEditSlice =
  ({
    beginEdit,
    recordStep,
    commitTree,
    editDraft,
    setEditDraft,
  }: EditSliceShared): StateCreator<WorkspaceState, [], [], EditSlice> =>
  (set, get) => {
    const setDocumentMaterials = (change: (list: DocumentMaterial[]) => DocumentMaterial[]) => {
      const { tree } = get();
      const list = documentMaterialsOf(tree);
      const next = change(list);
      if (next.length === list.length && next.every((m, i) => m === list[i])) return;
      // Its own step: folded into an open field edit, Undo would revert both.
      recordStep();
      set((s) => ({ tree: withDocumentMaterials(s.tree, next) }));
    };
    // Bumps `selectionSeq` so a re-picked id still scrolls and focuses.
    const commitSelecting = (next: RocketTree, selectedId: string, origins?: ReadonlyMap<string, string>) =>
      commitTree(next, { selectedId, selectionSeq: get().selectionSeq + 1 }, origins);

    return {
      scaleDesign: (factor, scope = 'rocket', options = {}) => {
        const { tree, selectedId } = get();
        if (scope !== 'rocket') {
          if (!selectedId) return;
          commitTree(syncDerived(scalePart(tree, selectedId, factor, scope === 'subtree', options)));
          return;
        }
        // Scaling bypasses `treeEdit`, so it re-resolves derived radii itself.
        commitTree(syncDerived(scaleRocket(tree, factor, options)), { selectedId: null });
      },
      setSelectedId: (selectedId) => set((s) => ({ selectedId, selectionSeq: s.selectionSeq + 1 })),
      patchSelected: (edit) => {
        const { selectedId, tree, configs } = get();
        if (!selectedId) return;
        // A fillet added here starts as epoxy rather than desktop's Cardboard.
        const patch = withFilletDefault(findNode(tree, selectedId), edit);
        // Otherwise a clamped keystroke costs a kernel rebuild and an empty undo step.
        if (!patchChangesNode(tree, selectedId, patch)) return;
        beginEdit();
        // Each keystroke edits the draft, so a size other parts pass through on the way is not kept.
        const open = editDraft();
        const { tree: next, draft } = updateNodeDraft(open?.draft ?? tree, selectedId, patch);
        const notesBefore = open?.notesBefore ?? get().sizeNotes;
        setEditDraft({ stored: next, draft, notesBefore });
        const touchesMounts = 'motorMount' in patch;
        const reconciled = touchesMounts ? reconcileConfigs(next, configs) : configs;
        const touchesIgnition = 'ignitionEvent' in patch || 'ignitionDelay' in patch;
        const was = findNode(tree, selectedId);
        const now = findNode(next, selectedId);
        set({
          tree: next,
          sizeNotes: withSizeNotes(notesBefore, sizeNotesOf(next)),
          configs: touchesIgnition && was && now ? followMountIgnition(reconciled, selectedId, was, now) : reconciled,
        });
      },
      applyTreeAction: (change) => {
        const origins = new Map<string, string>();
        void commitTree(withChargeRoles(change(get().tree, origins)), {}, origins);
      },
      setStageDrogue: (stageId, deviceId) => commitTree(withChargeRoles(setStageDrogue(get().tree, stageId, deviceId))),
      setStageMain: (stageId, deviceId) => commitTree(withChargeRoles(setStageMain(get().tree, stageId, deviceId))),
      removeSelected: () => {
        const { selectedId, tree } = get();
        if (!selectedId) return;
        commitTree(removeNode(tree, selectedId), { selectedId: null });
      },
      copySelected: () => {
        const { selectedId, tree } = get();
        const node = selectedId ? findNode(tree, selectedId) : null;
        if (!node) return;
        const clipboard = structuredClone(node);
        writePartClipboard(clipboard);
        set({ clipboard });
      },
      cutSelected: () => {
        const { selectedId, tree } = get();
        const node = selectedId ? findNode(tree, selectedId) : null;
        if (!node || !selectedId || !canRemove(tree, selectedId)) return;
        const clipboard = structuredClone(node);
        writePartClipboard(clipboard);
        set({ clipboard });
        commitTree(removeNode(tree, selectedId), { selectedId: null });
      },
      pasteClipboard: () => {
        const { clipboard, tree, selectedId } = get();
        const done = clipboard ? pasteNode(tree, clipboard, selectedId) : null;
        if (done) commitSelecting(done.tree, done.id, done.origins);
      },
      duplicateSelected: () => {
        const { tree, selectedId } = get();
        const done = selectedId ? duplicateNode(tree, selectedId) : null;
        if (done) commitSelecting(done.tree, done.id, done.origins);
      },
      addPartToTree: (type) => {
        const { tree, selectedId } = get();
        const seed = defaultMaterialPatch(type, loadSettings().defaultMaterials) as Partial<ComponentNode>;
        const { tree: next, id } = addPart(tree, type, selectedId, seed);
        commitSelecting(next, id);
      },
      addStageToTree: () => {
        const { tree: next, id } = addStage(get().tree);
        commitSelecting(next, id);
      },
      moveSelected: (dir) => {
        const { selectedId, tree } = get();
        if (!selectedId) return;
        commitTree(moveNode(tree, selectedId, dir));
      },
      movePart: (id, place) => {
        commitSelecting(moveNodeTo(get().tree, id, place), id);
      },
      updateDesignMeta: (patch) => {
        // An absent design type reads as "original", so OK on an unedited dialog records nothing.
        const { tree } = get();
        const differs = (Object.keys(patch) as (keyof typeof patch)[]).some((k) =>
          k === 'designType' ? (patch[k] ?? 'original') !== (tree[k] ?? 'original') : patch[k] !== tree[k],
        );
        if (!differs) return;
        recordStep();
        set((s) => ({ tree: { ...s.tree, ...patch } }));
      },
      addDocumentMaterial: (m) => setDocumentMaterials((list) => withDocumentMaterial(list, m)),
    };
  };
