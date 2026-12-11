import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { STORAGE_PREFIX, nsKey } from '../../../src/services/storage/storageKeys';
import { IndexedDbKeyValueStore, __resetIdbForTests } from '../../../src/services/storage/idbKeyValueStore';
import { LocalStorageKeyValueStore, type KeyValueStore } from '../../../src/services/storage/keyValueStore';
import { dropNamed, findUnused, openDb, type SweepRequest } from '../../../src/services/storage/decalSweep';

const DECAL = nsKey('decal:');

// No localStorage in Node: the IndexedDB store's fallback must never be reached here.
class NoFallback extends LocalStorageKeyValueStore implements KeyValueStore {
  override get = () => Promise.resolve(null);
  override set = () => Promise.resolve(false);
  override remove = () => Promise.resolve();
}

let kv: IndexedDbKeyValueStore;

beforeEach(async () => {
  await __resetIdbForTests();
  await new Promise<void>((res) => {
    const req = indexedDB.deleteDatabase(STORAGE_PREFIX);
    req.onsuccess = req.onerror = req.onblocked = () => res();
  });
  kv = new IndexedDbKeyValueStore(new NoFallback());
});

const ask = (over: Partial<SweepRequest> = {}): SweepRequest => ({
  decalPrefix: DECAL,
  fallbackImages: [],
  keep: [],
  texts: [],
  ...over,
});

const design = (...hashes: string[]) =>
  JSON.stringify({
    tree: { components: hashes.map((hash) => ({ appearance: { decal: { name: 'decals/a.png', hash } } })) },
  });

async function sweep(request: SweepRequest) {
  const db = await openDb();
  try {
    return await findUnused(db, request);
  } finally {
    db.close();
  }
}

const unusedOf = async (request: SweepRequest) => (await sweep(request)).unused.map((u) => u.hash).sort();

describe('the decal sweep', () => {
  it('finds the images no stored value names, and keeps the ones a design, a saved part or a journal names', async () => {
    for (const h of ['aaaa1', 'bbbb2', 'cccc3', 'dddd4']) await kv.set(DECAL + h, `image/png;${'x'.repeat(8)}`);
    await kv.set(nsKey('designs:one'), design('aaaa1'));
    await kv.set(nsKey('parts:custom'), JSON.stringify([{ node: { appearance: { decal: { hash: 'bbbb2' } } } }]));
    const found = await sweep(ask({ texts: [design('cccc3')] }));
    expect(found.unused.map((u) => u.hash)).toEqual(['dddd4']);
    expect(found.stored).toBe(4);
    expect(found.unused[0]!.size).toBe('image/png;'.length + 8);
  });

  it('never reports an image this tab stored this session, which an import may not have named yet', async () => {
    await kv.set(DECAL + 'fresh1', 'image/png;x');
    expect(await unusedOf(ask({ keep: ['fresh1'] }))).toEqual([]);
  });

  it('counts the images that fell back to localStorage, which the page lists for it', async () => {
    await kv.set(nsKey('designs:one'), design('local1'));
    const found = await sweep(
      ask({
        fallbackImages: [
          { hash: 'local1', size: 10 },
          { hash: 'local2', size: 20 },
        ],
      }),
    );
    expect(found.unused).toEqual([{ hash: 'local2', size: 20 }]);
  });

  it('does not read flight results, which hold no appearance', async () => {
    await kv.set(DECAL + 'only1', 'image/png;x');
    await kv.set(nsKey('designs:one:results'), JSON.stringify({ note: 'only1' }));
    expect(await unusedOf(ask())).toEqual(['only1']);
  });

  it('reports nothing when nothing is stored', async () => {
    await kv.set(nsKey('designs:one'), design('aaaa1'));
    expect((await sweep(ask())).unused).toEqual([]);
  });

  it('creates the store when it is first to open the database, so the page can still use it', async () => {
    (await openDb()).close();
    expect(await kv.set(nsKey('designs:one'), 'x')).toBe(true);
    expect(await kv.get(nsKey('designs:one'))).toBe('x');
  });
});

describe('dropNamed', () => {
  it('drops each candidate the text names, anywhere in it', () => {
    const c = new Map([
      ['abc', 1],
      ['def', 2],
    ]);
    dropNamed(c, '{"x":{"hash":"def"}}');
    expect([...c.keys()]).toEqual(['abc']);
  });
});
