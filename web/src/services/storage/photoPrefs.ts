import { photoSettingsMap, readPhotoSettings, type PhotoSettings } from '../design/photoSettings';
import { readLocalJson, writeLocalJson } from './localPref';
import { ON_CHANNEL, nsKey } from './storageKeys';

// Photo Studio's settings belong to the browser, not to a design: every design is shot the same way until they change.
// Kept in desktop's key/value form so the same reader checks them.

const KEY = nsKey('photoStudio');
// Production's settings may still sit under this unprefixed key. Every channel wrote it too, so only production reads it.
// Every save here removes it, so finding it means a tab on an older build saved last: its settings are the newest.
const OLD_KEY = 'astra.photoStudio';

function dropOldKey(): void {
  try {
    localStorage.removeItem(OLD_KEY);
  } catch {
    // Site data blocked: nothing was written under either key.
  }
}

function stored(): Record<string, string> {
  const old = ON_CHANNEL ? null : readLocalJson(OLD_KEY, isMap, null);
  if (!old) return readLocalJson(KEY, isMap, {});
  if (writeLocalJson(KEY, old)) dropOldKey();
  return old;
}

const isMap = (v: unknown): v is Record<string, string> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.values(v as Record<string, unknown>).every((x) => typeof x === 'string');

let current: PhotoSettings | null = null;
const listeners = new Set<() => void>();

export function photoPrefs(): PhotoSettings {
  current ??= readPhotoSettings(stored());
  return current;
}

export function setPhotoPrefs(s: PhotoSettings): void {
  current = s;
  if (writeLocalJson(KEY, photoSettingsMap(s)) && !ON_CHANNEL) dropOldKey();
  for (const cb of listeners) cb();
}

export function subscribePhotoPrefs(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
