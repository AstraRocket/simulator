// The tree's Cut/Copy clipboard, in localStorage so every tab of the app pastes what any tab copied.
// Decals and materials need nothing extra: decal images sit in the origin-wide decal store, and a part holds its own materials.
import type { ComponentNode } from '../../engine/openRocketEngine';
import { isRecord } from '../app/numbers';
import { readLocalJson, writeLocalJson } from './localPref';
import { nsKey } from './storageKeys';

const KEY = nsKey('clipboard:part');

function isPartTree(v: unknown): v is ComponentNode {
  if (!isRecord(v) || typeof v['type'] !== 'string' || typeof v['id'] !== 'string') return false;
  const kids = v['children'];
  return kids === undefined || (Array.isArray(kids) && kids.every(isPartTree));
}

const isEntry = (v: unknown): v is { part: ComponentNode } => isRecord(v) && isPartTree(v['part']);

export function readPartClipboard(): ComponentNode | null {
  return readLocalJson<{ part: ComponentNode } | null>(KEY, isEntry, null)?.part ?? null;
}

/** False when storage refused it (blocked or full); the copy still pastes in this tab. */
export function writePartClipboard(part: ComponentNode): boolean {
  return writeLocalJson(KEY, { part });
}

/** Calls back when another tab copies or cuts a part. */
export function onPartClipboard(listener: (part: ComponentNode | null) => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) listener(readPartClipboard());
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
