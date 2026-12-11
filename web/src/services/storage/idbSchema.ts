import { STORAGE_PREFIX } from './storageKeys';

// The one IndexedDB database every store shares. The page and the decal sweep worker both open it, so both create it
// the same way: a connection that created it without the store would leave every later open at this version without one.

export const DB_NAME = STORAGE_PREFIX;
export const DB_VERSION = 1;
export const STORE = 'kv';

export function createStore(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
}
