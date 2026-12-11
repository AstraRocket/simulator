import { STORAGE_PREFIX, nsKey } from './storageKeys';
import { DECAL_PREFIX, decalsStoredThisSession, removeDecalImages } from './decalStore';
import type { StoredImage, SweepAnswer, SweepReply, SweepRequest } from './decalSweep';

// Removing the decal images nothing names any more. The worker reads IndexedDB; this side adds what only the page can
// read, and removes. Another tab's undo history and unsaved import are invisible from here, so nothing is removed
// while another tab of the app is open.

const TAB_LOCK = nsKey('tab');
const LAST_SWEEP = nsKey('decalSweep:last');
const SWEEP_EVERY_MS = 24 * 60 * 60 * 1000;
const SWEEP_TIMEOUT_MS = 120_000;

let tabHeld: Promise<void> | null = null;

const locks = (): LockManager | null =>
  typeof navigator !== 'undefined' && 'locks' in navigator ? navigator.locks : null;

/** Held for the life of the page, so another tab can tell this one is open. */
function holdTabLock(): void {
  const lm = locks();
  if (tabHeld || !lm) return;
  tabHeld = new Promise<void>((granted) => {
    void lm.request(TAB_LOCK, { mode: 'shared' }, () => {
      granted();
      return new Promise<never>(() => {});
    });
  });
}

/** Whether another tab of the app is open; null when this browser cannot tell. */
export async function otherTabsOpen(): Promise<boolean | null> {
  const lm = locks();
  if (!lm) return null;
  holdTabLock();
  await tabHeld;
  const { held = [] } = await lm.query();
  return held.filter((l) => l.name === TAB_LOCK).length > 1;
}

/** localStorage, which a worker cannot read: the images that fell back there, and every other value as text. */
function localEntries(): { images: StoredImage[]; texts: string[] } {
  const images: StoredImage[] = [];
  const texts: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(`${STORAGE_PREFIX}:`)) continue;
      const value = localStorage.getItem(key) ?? '';
      if (key.startsWith(DECAL_PREFIX)) images.push({ hash: key.slice(DECAL_PREFIX.length), size: value.length });
      else texts.push(value);
    }
  } catch {
    /* no localStorage: nothing there to name an image */
  }
  return { images, texts };
}

function sweepInWorker(ask: SweepRequest): Promise<SweepAnswer> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./decalSweepWorker.ts', import.meta.url), { type: 'module' });
    const done = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error('The decal sweep timed out'));
    }, SWEEP_TIMEOUT_MS);
    worker.onmessage = (e: MessageEvent<SweepReply>) => {
      done();
      if (e.data.ok) resolve(e.data.answer);
      else reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      done();
      reject(new Error(e.message || 'The decal sweep worker failed'));
    };
    worker.postMessage(ask);
  });
}

export interface UnusedDecals {
  hashes: string[];
  /** Bytes they take, near enough: base64 is four characters for three bytes. */
  bytes: number;
}

/**
 * The stored images nothing names: not a stored design, journal, saved part or clipboard, nor `live`, the text of
 * what this tab holds in memory (the open design, its undo history). Null where there is no worker.
 */
export async function findUnusedDecals(live: readonly string[]): Promise<UnusedDecals | null> {
  if (typeof Worker === 'undefined') return null;
  const local = localEntries();
  const answer = await sweepInWorker({
    decalPrefix: DECAL_PREFIX,
    fallbackImages: local.images,
    keep: decalsStoredThisSession(),
    texts: [...local.texts, ...live],
  });
  if (import.meta.env.DEV) {
    console.info(
      `decal sweep: ${answer.unused.length} of ${answer.stored} images unused, ${answer.scanned} values read, ${answer.ms} ms`,
    );
  }
  return {
    hashes: answer.unused.map((u) => u.hash),
    bytes: Math.round(answer.unused.reduce((n, u) => n + u.size, 0) * 0.75),
  };
}

/** Removes them, unless another tab has opened since they were found. Answers how many went. */
export async function removeUnusedDecals(found: UnusedDecals): Promise<number> {
  if ((await otherTabsOpen()) === true) return 0;
  return (await removeDecalImages(found.hashes)).length;
}

/**
 * Once a day at most, when the browser is idle and no other tab is open: finds and removes the unused images. A
 * browser that cannot tell whether another tab is open is left to the button in Settings.
 */
export function sweepDecalsWhenIdle(live: () => readonly string[]): void {
  holdTabLock();
  const run = async () => {
    let last: number;
    try {
      last = Number(localStorage.getItem(LAST_SWEEP)) || 0;
    } catch {
      return;
    }
    if (Date.now() - last < SWEEP_EVERY_MS) return;
    if ((await otherTabsOpen()) !== false) return;
    const found = await findUnusedDecals(live());
    if (!found) return;
    if (found.hashes.length) await removeUnusedDecals(found);
    try {
      localStorage.setItem(LAST_SWEEP, String(Date.now()));
    } catch {
      /* it runs again next load */
    }
  };
  const start = () => void run().catch(() => {});
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(start, { timeout: 30_000 });
  } else setTimeout(start, 10_000);
}
