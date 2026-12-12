import { nsKey } from '../../../src/services/storage/storageKeys';
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LibraryWorkspaceStore, type Workspace } from '../../../src/services/storage/workspaceStore';
import { DesignLibrary, setDesignLibrary } from '../../../src/services/storage/designLibrary';
import { LocalStorageKeyValueStore, type KeyValueStore } from '../../../src/services/storage/keyValueStore';

class FakeKv implements KeyValueStore {
  readonly map = new Map<string, string>();
  full = false;
  async get(k: string) {
    return this.map.get(k) ?? null;
  }
  async set(k: string, v: string) {
    if (this.full) return false;
    this.map.set(k, v);
    return true;
  }
  async remove(k: string) {
    this.map.delete(k);
  }
  async update(k: string, fn: (raw: string | null) => string | null) {
    const next = fn(await this.get(k));
    if (next === null) {
      await this.remove(k);
      return true;
    }
    return await this.set(k, next);
  }
}

const UNLOAD_KEY = nsKey('designs:unload');

const journalKeys = (): string[] => {
  const out: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith(`${UNLOAD_KEY}:`)) out.push(k);
  }
  return out;
};
const putJournal = (id: string | null, w: unknown, over: object = {}) =>
  localStorage.setItem(
    `${UNLOAD_KEY}:${id ?? 'pending'}`,
    JSON.stringify({ id, w, tab: 'other-tab', t: Date.now(), ...over }),
  );
const anyJournal = (): string | null => {
  const keys = journalKeys();
  expect(keys.length).toBeLessThanOrEqual(1);
  return keys.length ? localStorage.getItem(keys[0]!) : null;
};

const ws = (name: string): Workspace =>
  ({
    version: 3,
    tree: { components: [{ id: 'n1', name }] },
    sims: [{ id: 's1', name: 'Sim 1', configId: 'c1', result: null }],
    configs: [{ id: 'c1', name: null, motors: {} }],
    activeId: 's1',
    loadedMeta: null,
  }) as unknown as Workspace;

const nameOf = (w: Workspace | null) =>
  (w?.tree as unknown as { components: { name: string }[] } | undefined)?.components[0]?.name;

let kv: FakeKv;
let lib: DesignLibrary;
let store: LibraryWorkspaceStore;
beforeEach(() => {
  localStorage.clear();
  kv = new FakeKv();
  lib = new DesignLibrary(kv);
  setDesignLibrary(lib);
  store = new LibraryWorkspaceStore();
});

describe('unload journal', () => {
  it('does not overwrite the stored design with a journal of the wrong shape', async () => {
    await store.save(ws('precious'));
    const loaded = await store.load();
    expect(nameOf(loaded)).toBe('precious');

    const activeId = kv.map.get(nsKey('designs:active'))!;
    putJournal(activeId, { ...ws('from-a-newer-build'), version: 4 });

    const again = await new LibraryWorkspaceStore().load();
    expect(nameOf(again)).toBe('precious');
    expect(anyJournal()).toBeNull();
  });

  it('survives an unload the debounced save never reached', async () => {
    await store.save(ws('saved'));
    await store.load(); // learn the active id

    store.saveSync(ws('edited-at-the-last-moment'));

    const fresh = new LibraryWorkspaceStore();
    expect(nameOf(await fresh.load())).toBe('edited-at-the-last-moment');
  });

  it('folds the journal into the design and clears it', async () => {
    await store.save(ws('saved'));
    await store.load();
    store.saveSync(ws('pending'));

    await new LibraryWorkspaceStore().load();
    expect(anyJournal()).toBeNull();
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('pending');
  });

  it('keeps the journal when folding it in fails, rather than losing the edit', async () => {
    await store.save(ws('saved'));
    await store.load();
    store.saveSync(ws('precious'));

    kv.full = true;
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('precious');
    expect(anyJournal()).not.toBeNull();
  });

  it('does NOT replay a journal belonging to a different design', async () => {
    const a = await lib.create('A', ws('a'));
    const b = await lib.create('B', ws('b')); // create() makes B active

    putJournal(a.id, ws('a-unsaved'));

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('b');
    expect(nameOf(await lib.read(b.id))).toBe('b');
    expect(anyJournal()).not.toBeNull();
    expect(nameOf(await new LibraryWorkspaceStore().openActive(a.id))).toBe('a-unsaved');
    expect(anyJournal()).toBeNull();
  });

  it('drops a journal whose design is gone', async () => {
    const a = await lib.create('A', ws('a'));
    await lib.create('B', ws('b'));
    putJournal(a.id, ws('a-unsaved'));
    await lib.remove(a.id);

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('b');
    expect(anyJournal()).toBeNull();
  });

  it('uses the stored design when there is no journal', async () => {
    await store.save(ws('durable'));
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('durable');
  });

  it('drops cached flight results from the journal, as the async save does', async () => {
    await store.save(ws('heavy'));
    await store.load();
    const heavy = ws('heavy');
    (heavy.sims[0] as unknown as { result: unknown }).result = { series: new Array(1000).fill(0) };

    store.saveSync(heavy);
    const journal = JSON.parse(anyJournal()!) as { w: Workspace };
    expect(journal.w.sims[0]!.result).toBeNull();
  });
});

describe('unload journal written before the first save', () => {
  it('replays it into a NEW design instead of discarding the work', async () => {
    const kv = new FakeKv();
    setDesignLibrary(new DesignLibrary(kv));
    const store = new LibraryWorkspaceStore();

    store.saveSync(ws('typed-before-first-autosave'));
    expect(anyJournal()).not.toBeNull();

    const loaded = await new LibraryWorkspaceStore().load();
    expect(loaded).not.toBeNull();
    expect(loaded!.tree.components[0]!.name).toBe('typed-before-first-autosave');

    expect(await new DesignLibrary(kv).list()).toHaveLength(1);
    expect(anyJournal()).toBeNull();
  });

  it('drops the journal once the first create lands with newer work', async () => {
    const kv = new FakeKv();
    setDesignLibrary(new DesignLibrary(kv));
    const store = new LibraryWorkspaceStore();

    store.saveSync(ws('at-the-hide'));
    await store.save(ws('typed-after-coming-back'));
    // No pagehide: the session ends here.

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('typed-after-coming-back');
    expect(await new DesignLibrary(kv).list()).toHaveLength(1);
  });

  it('keeps the journal and opens its work when the create is refused', async () => {
    const kv = new FakeKv();
    setDesignLibrary(new DesignLibrary(kv));
    new LibraryWorkspaceStore().saveSync(ws('typed-before-first-autosave'));

    kv.full = true;
    const loaded = await new LibraryWorkspaceStore().load();
    expect(nameOf(loaded)).toBe('typed-before-first-autosave');
    expect(anyJournal()).not.toBeNull();

    kv.full = false;
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('typed-before-first-autosave');
    expect(await new DesignLibrary(kv).list()).toHaveLength(1);
    expect(anyJournal()).toBeNull();
  });

  it('clears the journal even when it cannot be replayed', async () => {
    const kv = new FakeKv();
    setDesignLibrary(new DesignLibrary(kv));
    putJournal(null, { version: 99 });

    await new LibraryWorkspaceStore().load();

    expect(anyJournal()).toBeNull();
  });
});

describe('unload journal of a design started while another was open', () => {
  const start = async () => {
    await store.save(ws('previous'));
    await store.load();
    const previous = kv.map.get(nsKey('designs:active'))!;
    store.setActiveId(null);
    store.setPendingName('Imported Name');
    return previous;
  };

  it('replays it into a new design rather than reopening the previous one', async () => {
    const previous = await start();
    store.saveSync(ws('new-design'));

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('new-design');
    const list = await lib.list();
    expect(list).toHaveLength(2);
    expect(list.find((m) => m.id !== previous)!.name).toBe('Imported Name');
    expect(kv.map.get(nsKey('designs:active'))).not.toBe(previous);
    expect(nameOf(await lib.read(previous))).toBe('previous');
    expect(anyJournal()).toBeNull();
  });

  it('does not create it twice when the tab’s own create landed after the journal', async () => {
    await start();
    const saving = store.save(ws('new-design'));
    store.saveSync(ws('new-design-edited'));
    await saving;

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('new-design-edited');
    expect(await lib.list()).toHaveLength(2);
    expect(anyJournal()).toBeNull();
  });
});

describe('a journal older than the stored design', () => {
  it('is dropped, not replayed over the newer save', async () => {
    await store.save(ws('newer'));
    const loaded = await store.load();
    expect(nameOf(loaded)).toBe('newer');
    const activeId = kv.map.get(nsKey('designs:active'))!;

    putJournal(activeId, ws('stale-unload'), { t: Date.now() - 60_000 });

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('newer');
    expect(nameOf(await lib.read(activeId!))).toBe('newer');
    expect(anyJournal()).toBeNull();
  });

  it('is replayed when it is newer', async () => {
    await store.save(ws('saved'));
    await store.load();
    const activeId = kv.map.get(nsKey('designs:active'))!;

    putJournal(activeId, ws('newer-unload'), { t: Date.now() + 1000 });
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('newer-unload');
  });

  it('saveSync stamps the journal', () => {
    const before = Date.now();
    store.saveSync(ws('x'));
    const j = JSON.parse(anyJournal()!) as { t?: number };
    expect(j.t).toBeGreaterThanOrEqual(before);
  });
});

describe.each([
  ['IndexedDB', () => new FakeKv() as KeyValueStore],
  ['localStorage', () => new LocalStorageKeyValueStore() as KeyValueStore],
])('a stale tab’s unload journal (%s tier)', (_tier, makeKv) => {
  let tabA: LibraryWorkspaceStore;
  let tabB: LibraryWorkspaceStore;
  let id: string;
  const later = () => vi.setSystemTime(Date.now() + 1000);
  afterEach(() => vi.useRealTimers());
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    localStorage.clear();
    lib = new DesignLibrary(makeKv());
    setDesignLibrary(lib);
    await new LibraryWorkspaceStore().save(ws('original'));
    id = (await lib.activeId())!;
    tabA = new LibraryWorkspaceStore();
    tabB = new LibraryWorkspaceStore();
    expect(nameOf(await tabA.load())).toBe('original');
    expect(nameOf(await tabB.load())).toBe('original');
  });

  it('is not replayed over a newer save from the other tab (pagehide)', async () => {
    later();
    await tabB.save(ws('newer-from-b'));
    later();
    tabA.saveSync(ws('original'));

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('newer-from-b');
    expect(nameOf(await lib.read(id))).toBe('newer-from-b');
    expect(anyJournal()).toBeNull();
  });

  it('is not replayed over it when the tab is hidden (save and journal together)', async () => {
    later();
    await tabB.save(ws('newer-from-b'));
    later();
    const saving = tabA.save(ws('original'));
    tabA.saveSync(ws('original'));
    await expect(saving).rejects.toThrow('conflict');

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('newer-from-b');
  });

  it('is not replayed over a save the other tab makes after it', async () => {
    later();
    tabA.saveSync(ws('stale-a'));
    later();
    await tabB.save(ws('newer-from-b'));

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('newer-from-b');
  });

  it('is still replayed for a single tab with unsaved edits', async () => {
    later();
    tabA.saveSync(ws('unsaved-in-a'));

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('unsaved-in-a');
    expect(nameOf(await lib.read(id))).toBe('unsaved-in-a');
  });

  it('is replayed when the tab’s own save commits after it', async () => {
    later();
    const saving = tabA.save(ws('debounced'));
    tabA.saveSync(ws('typed-after-the-debounce'));
    later();
    await saving;

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('typed-after-the-debounce');
  });

  it('is dropped once a later save of the tab lands, so a crash does not roll it back', async () => {
    later();
    tabA.saveSync(ws('at-the-hide'));
    later();
    await tabA.save(ws('typed-after-coming-back'));
    // No pagehide: the session ends here.

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('typed-after-coming-back');
  });

  it('is replayed after the tab’s own earlier saves', async () => {
    later();
    await tabA.save(ws('saved-by-a'));
    later();
    await tabA.save(ws('saved-again'));
    later();
    tabA.saveSync(ws('unsaved-in-a'));

    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('unsaved-in-a');
  });
});

describe('a library that cannot be read at boot', () => {
  class FlakyKv extends FakeKv {
    broken = false;
    override async get(k: string) {
      return this.broken ? null : await super.get(k);
    }
    async getChecked(k: string) {
      if (this.broken) throw new Error('IndexedDB read failed');
      return await super.get(k);
    }
  }

  it('keeps the journal, opens its work, and does not let this session overwrite it', async () => {
    const flaky = new FlakyKv();
    const flakyLib = new DesignLibrary(flaky);
    setDesignLibrary(flakyLib);
    const a = await flakyLib.create('A', ws('saved'));
    putJournal(a.id, ws('unsaved'));

    flaky.broken = true;
    setDesignLibrary(new DesignLibrary(flaky));
    const session = new LibraryWorkspaceStore();
    expect(nameOf(await session.load())).toBe('unsaved');
    expect(JSON.parse(anyJournal()!).id).toBe(a.id);
    session.saveSync(ws('default-rocket'));
    expect(nameOf(JSON.parse(anyJournal()!).w)).toBe('unsaved');

    flaky.broken = false;
    setDesignLibrary(new DesignLibrary(flaky));
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('unsaved');
  });

  it('opens empty when there is no journal to keep', async () => {
    const flaky = new FlakyKv();
    setDesignLibrary(new DesignLibrary(flaky));
    flaky.broken = true;
    await expect(new LibraryWorkspaceStore().load()).resolves.toBeNull();
  });
});

describe('unload journals of two tabs on different designs', () => {
  it('keeps both, replaying each into its own design', async () => {
    const tabA = new LibraryWorkspaceStore();
    await tabA.save(ws('a'));
    await tabA.load();
    const a = kv.map.get(nsKey('designs:active'))!;
    const tabB = new LibraryWorkspaceStore();
    tabB.setActiveId(null);
    await tabB.save(ws('b'));
    const b = (await lib.list()).find((m) => m.id !== a)!.id;

    tabA.saveSync(ws('a-unsaved'));
    tabB.saveSync(ws('b-unsaved'));

    await lib.setActive(a);
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('a-unsaved');
    expect(nameOf(await new LibraryWorkspaceStore().openActive(b))).toBe('b-unsaved');
    expect(nameOf(await lib.read(a))).toBe('a-unsaved');
    expect(nameOf(await lib.read(b))).toBe('b-unsaved');
    expect(journalKeys()).toEqual([]);
  });
});

describe('a journal of what the design already holds', () => {
  it('is dropped without re-stamping the design', async () => {
    const tab = new LibraryWorkspaceStore();
    await tab.save(ws('x'));
    await tab.load();
    const id = kv.map.get(nsKey('designs:active'))!;
    const saving = tab.save(ws('edited'));
    tab.saveSync(ws('edited'));
    await saving;
    const stamped = (await lib.list()).find((m) => m.id === id)!.updatedAt;

    await new Promise((r) => setTimeout(r, 5));
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('edited');
    expect((await lib.list()).find((m) => m.id === id)!.updatedAt).toBe(stamped);
    expect(journalKeys()).toEqual([]);
  });
});

describe('after a degraded boot held the boot journal', () => {
  class BrokenKv extends FakeKv {
    broken = false;
    override async get(k: string) {
      return this.broken ? null : await super.get(k);
    }
    async getChecked(k: string) {
      if (this.broken) throw new Error('IndexedDB read failed');
      return await super.get(k);
    }
  }

  it('journals the next design the user opens, and still keeps the boot journal', async () => {
    const broken = new BrokenKv();
    const bootLib = new DesignLibrary(broken);
    setDesignLibrary(bootLib);
    const a = await bootLib.create('A', ws('saved'));
    putJournal(a.id, ws('unsaved'));

    broken.broken = true;
    setDesignLibrary(new DesignLibrary(broken));
    const session = new LibraryWorkspaceStore();
    expect(nameOf(await session.load())).toBe('unsaved');

    session.setActiveId(null);
    session.saveSync(ws('new-design'));
    const names = journalKeys().map((k) => nameOf(JSON.parse(localStorage.getItem(k)!).w));
    expect(names.sort()).toEqual(['new-design', 'unsaved']);
  });
});

describe('an index read that fails once at boot', () => {
  // The active pointer and its check read fine; the read that sorts journals into kept and stale fails.
  class OnceKv extends FakeKv {
    indexReads = 0;
    failAt = -1;
    override async get(k: string) {
      try {
        return await this.getChecked(k);
      } catch {
        return null;
      }
    }
    async getChecked(k: string) {
      if (k === nsKey('designs:index') && this.indexReads++ === this.failAt) throw new Error('IndexedDB read failed');
      return await super.get(k);
    }
  }

  it("keeps another design's journal instead of dropping it as stale", async () => {
    const once = new OnceKv();
    const onceLib = new DesignLibrary(once);
    setDesignLibrary(onceLib);
    const a = await onceLib.create('A', ws('a'));
    const b = await onceLib.create('B', ws('b'));
    await onceLib.setActive(a.id);
    putJournal(b.id, ws('b-unsaved'));

    once.indexReads = 0;
    once.failAt = 1;
    expect(nameOf(await new LibraryWorkspaceStore().load())).toBe('a');
    expect(journalKeys()).toEqual([`${UNLOAD_KEY}:${b.id}`]);

    once.failAt = -1;
    expect(nameOf(await new LibraryWorkspaceStore().openActive(b.id))).toBe('b-unsaved');
  });
});

describe('a journal replay racing another tab', () => {
  it("leaves the other tab's save that lands during the replay, and drops the journal", async () => {
    const a = await lib.create('A', ws('saved'));
    putJournal(a.id, ws('journal'));

    // Another tab saves between the replay's stamp check and its write (the read of the stored blob is between).
    const other = new DesignLibrary(kv);
    const racing = new (class extends DesignLibrary {
      raced = false;
      override async read(id: string) {
        const out = await super.read(id);
        if (!this.raced) {
          this.raced = true;
          await new Promise((r) => setTimeout(r, 2));
          await other.write(id, 'A', ws('other-tab'), 'tab-b');
        }
        return out;
      }
    })(kv);
    setDesignLibrary(racing);

    expect(nameOf(await new LibraryWorkspaceStore().openActive(a.id))).toBe('other-tab');
    expect(nameOf(await lib.read(a.id))).toBe('other-tab');
    expect(journalKeys()).toEqual([]);
  });
});
