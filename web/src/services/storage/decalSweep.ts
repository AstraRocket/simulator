import { DB_NAME, DB_VERSION, STORE, createStore } from './idbSchema';

// Which stored decal images nothing names any more. Runs in the decal sweep worker, so it touches only IndexedDB: the
// page sends what lives where a worker cannot read (localStorage and its own memory) as text.
//
// A design names an image by its hash, and a hash is 20-odd base36 characters, so an image counts as used when its
// hash appears anywhere in a stored value. That reads every value whatever its shape or version, and a false match
// only keeps an image, never loses one.

export interface SweepRequest {
  /** `nsKey('decal:')`: the stored images' key prefix. */
  decalPrefix: string;
  /** Images held in localStorage (a write IndexedDB refused), which the worker cannot list. */
  fallbackImages: StoredImage[];
  /** Never removed: images this tab stored this session, which an import may not have named yet. */
  keep: string[];
  /** Everything else that can name an image and that the worker cannot read: localStorage values, the open design,
   *  its undo history and the clipboard. */
  texts: string[];
}

export interface StoredImage {
  hash: string;
  /** Characters stored, which is what the image costs. */
  size: number;
}

export interface SweepAnswer {
  unused: StoredImage[];
  /** How many images were stored in all. */
  stored: number;
  /** Values read, for the timing line. */
  scanned: number;
  ms: number;
}

export type SweepReply = { ok: true; answer: SweepAnswer } | { ok: false; error: string };

/** A flight's results hold no appearance, and they are the largest values stored. */
const holdsNoDesign = (key: string): boolean => key.endsWith(':results');

/** Drops each candidate `text` names. */
export function dropNamed(candidates: Map<string, number>, text: string): void {
  for (const hash of candidates.keys()) if (text.includes(hash)) candidates.delete(hash);
}

function request<T>(req: IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

// One short transaction per read: a long read-only one would hold the page's writes (autosave) until it ended.
async function read<T>(db: IDBDatabase, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return await request<T>(run(db.transaction(STORE, 'readonly').objectStore(STORE)));
}

export function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => createStore(req.result);
    req.onsuccess = () => {
      const db = req.result;
      // Yield to the page's own upgrade.
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error('indexedDB.open failed'));
    req.onblocked = () => reject(new Error('IndexedDB blocked'));
  });
}

export async function findUnused(db: IDBDatabase, ask: SweepRequest): Promise<SweepAnswer> {
  const start = Date.now();
  const keys = (await read<IDBValidKey[]>(db, (s) => s.getAllKeys())).filter((k): k is string => typeof k === 'string');
  const candidates = new Map<string, number>();
  for (const key of keys) {
    if (!key.startsWith(ask.decalPrefix)) continue;
    const value = await read<unknown>(db, (s) => s.get(key));
    candidates.set(key.slice(ask.decalPrefix.length), typeof value === 'string' ? value.length : 0);
  }
  for (const img of ask.fallbackImages) candidates.set(img.hash, Math.max(img.size, candidates.get(img.hash) ?? 0));
  const stored = candidates.size;
  for (const hash of ask.keep) candidates.delete(hash);
  for (const text of ask.texts) {
    if (!candidates.size) break;
    dropNamed(candidates, text);
  }
  let scanned = 0;
  for (const key of keys) {
    if (!candidates.size) break;
    if (key.startsWith(ask.decalPrefix) || holdsNoDesign(key)) continue;
    const value = await read<unknown>(db, (s) => s.get(key));
    scanned++;
    if (typeof value === 'string') dropNamed(candidates, value);
  }
  return {
    unused: [...candidates].map(([hash, size]) => ({ hash, size })),
    stored,
    scanned,
    ms: Date.now() - start,
  };
}
