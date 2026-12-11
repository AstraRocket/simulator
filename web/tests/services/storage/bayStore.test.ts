import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  __setBayStoreForTests,
  forgetBaysUnlessUsed,
  rememberBays,
  savedBays,
} from '../../../src/services/storage/bayStore';
import { DesignLibrary, getDesignLibrary, setDesignLibrary } from '../../../src/services/storage/designLibrary';
import type { KeyValueStore } from '../../../src/services/storage/keyValueStore';
import type { Workspace } from '../../../src/services/storage/workspaceStore';
import { updateBay } from '../../../src/services/flight/recoveryBays';
import type { RocketTree } from '../../../src/engine/types';

class FakeKv implements KeyValueStore {
  map = new Map<string, string>();
  async get(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  async set(k: string, v: string) {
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

const rocket = (name: string): RocketTree =>
  ({
    name,
    components: [
      {
        id: 'st',
        type: 'stage',
        name: 'Sustainer',
        children: [
          {
            id: 'upper',
            type: 'bodytube',
            name: 'Upper',
            length: 0.6,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [{ id: 'main', type: 'parachute', name: 'Main', length: 0.05 }],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const withBays = (name: string) => updateBay(rocket(name), 'upper', 'main', { pressurePa: 90000 });

const workspace = (tree: RocketTree): Workspace =>
  ({ version: 3, tree, sims: [], configs: [], activeId: null, loadedMeta: null }) as unknown as Workspace;

describe('dropping a kept bay copy', () => {
  const previous = getDesignLibrary();
  let lib: DesignLibrary;

  beforeEach(async () => {
    __setBayStoreForTests(new FakeKv());
    lib = new DesignLibrary(new FakeKv());
    setDesignLibrary(lib);
    await rememberBays('Falcon', withBays('Falcon'));
  });

  afterEach(() => setDesignLibrary(previous));

  it('drops it when no saved design has that rocket name', async () => {
    await lib.create('Other', workspace(rocket('Hawk')));
    expect(await forgetBaysUnlessUsed('Falcon')).toBe(true);
    expect(await savedBays('Falcon')).toBeNull();
  });

  it('keeps it while another saved design still has that rocket name', async () => {
    await lib.create('Renamed in the library', workspace(rocket('Falcon')));
    expect(await forgetBaysUnlessUsed('Falcon')).toBe(false);
    expect(await savedBays('Falcon')).not.toBeNull();
  });

  it('does not count the open design, whose saved bytes may still carry the name it left', async () => {
    const open = await lib.create('Falcon', workspace(rocket('Falcon')));
    expect(await forgetBaysUnlessUsed('Falcon', open.id)).toBe(true);
    expect(await savedBays('Falcon')).toBeNull();
  });

  it('leaves copies under other names alone', async () => {
    await rememberBays('Hawk', withBays('Hawk'));
    await forgetBaysUnlessUsed('Falcon');
    expect(await savedBays('Hawk')).not.toBeNull();
  });
});
