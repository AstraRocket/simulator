import { nsKey } from '../../src/services/storage/storageKeys';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useWorkspaceStore } from '../../src/state/store';
import { DesignLibrary, setDesignLibrary } from '../../src/services/storage/designLibrary';
import type { KeyValueStore } from '../../src/services/storage/keyValueStore';
import { __setBayStoreForTests, savedBays } from '../../src/services/storage/bayStore';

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

const s = () => useWorkspaceStore.getState();
let kv: FakeKv;

beforeEach(() => {
  kv = new FakeKv();
  setDesignLibrary(new DesignLibrary(kv));
  s().resetWorkspace();
  useWorkspaceStore.setState({ err: null, storageWarning: null });
});

describe('scaleDesign', () => {
  const bodyLength = () => {
    const find = (ns: { type?: string; length?: number; children?: unknown[] }[]): number | undefined => {
      for (const n of ns) {
        if (n.type === 'bodytube') return n.length;
        const hit = find((n.children ?? []) as typeof ns);
        if (hit !== undefined) return hit;
      }
      return undefined;
    };
    return find(s().tree.components as unknown as Parameters<typeof find>[0]);
  };

  it('scales the design and can be undone in one step', () => {
    const before = bodyLength()!;
    s().scaleDesign(2);
    expect(bodyLength()).toBeCloseTo(before * 2, 9);

    s().undo();
    expect(bodyLength()).toBeCloseTo(before, 9);
  });

  it('is a no-op for 1x and for a nonsense factor, leaving the tree identical', () => {
    const tree = s().tree;
    for (const f of [1, 0, -2, NaN]) {
      s().scaleDesign(f);
      expect(s().tree).toBe(tree);
    }
  });

  it('clears the selection, which no longer points at a current node', () => {
    const id = s().tree.components[0]!.id;
    s().setSelectedId(id ?? null);
    s().scaleDesign(2);
    expect(s().selectedId).toBeNull();
  });

  it('re-resolves an automatic neighbor after scaling one part', () => {
    useWorkspaceStore.setState({
      tree: {
        components: [
          {
            type: 'stage',
            id: 'st',
            children: [
              { type: 'bodytube', id: 'bt', length: 0.3, outerRadius: 0.02 },
              { type: 'transition', id: 'tr', length: 0.05, foreRadiusAuto: true, foreRadius: 0.02, aftRadius: 0.01 },
            ],
          },
        ],
      } as unknown as ReturnType<typeof s>['tree'],
      selectedId: 'bt',
    });
    s().scaleDesign(2, 'part');
    const [bt, tr] = s().tree.components[0]!.children! as unknown as Record<string, number>[];
    expect(bt!['outerRadius']).toBeCloseTo(0.04, 12);
    expect(tr!['foreRadius']).toBeCloseTo(0.04, 12);
  });
});

describe('saveDesignAs when storage refuses the write', () => {
  it('raises the storage-full warning instead of resolving silently', async () => {
    kv.full = true;
    await s().saveDesignAs('Doomed');
    expect(s().storageWarning).toBeTruthy();
    expect(await new DesignLibrary(kv).list()).toEqual([]);
  });

  it('creates the design and makes it active when storage cooperates', async () => {
    await s().saveDesignAs('Keeper');
    const list = await new DesignLibrary(kv).list();
    expect(list.map((m) => m.name)).toEqual(['Keeper']);
    expect(s().storageWarning).toBeNull();
  });

  it('writes the flights under the results key, not into the design blob', async () => {
    const result = { summary: { maxAltitude: 321 }, events: [], series: {} };
    useWorkspaceStore.setState({ sims: s().sims.map((x) => ({ ...x, result: result as never })) });
    await s().saveDesignAs('With flights');
    const [meta] = await new DesignLibrary(kv).list();
    const blob = [...kv.map.entries()].find(([k]) => k.endsWith(`designs:${meta!.id}`))![1];
    // The field, not the bare digits: a random UUID could contain "321".
    expect(blob).not.toContain('"maxAltitude"');
    const stored = [...kv.map.entries()].find(([k]) => k.endsWith(`designs:${meta!.id}:results`));
    expect(stored?.[1]).toContain('"maxAltitude":321');
  });
});

describe('deleteDesign', () => {
  it('resets the workspace when the OPEN design is deleted', async () => {
    await s().saveDesignAs('Open one');
    await s().refreshDesigns();
    const id = s().activeDesignId!;
    expect(id).toBeTruthy();

    const treeBefore = s().tree;
    await s().deleteDesign(id);

    expect(await new DesignLibrary(kv).list()).toEqual([]);
    expect(s().activeDesignId).toBeNull();
    expect(s().tree).not.toBe(treeBefore);
  });

  it('leaves the workspace alone when a DIFFERENT design is deleted', async () => {
    await s().saveDesignAs('Other');
    await s().refreshDesigns();
    const other = s().activeDesignId!;
    await s().saveDesignAs('Open one');
    await s().refreshDesigns();
    const openId = s().activeDesignId!;

    const treeBefore = s().tree;
    await s().deleteDesign(other);

    expect(s().activeDesignId).toBe(openId);
    expect(s().tree).toBe(treeBefore);
  });

  describe("the rocket's kept recovery bay copy", () => {
    const named = (name: string) => useWorkspaceStore.setState({ tree: { ...s().tree, name } });
    const keep = async (name: string, bays: FakeKv) =>
      bays.set(
        nsKey('recoveryBays:') + name,
        JSON.stringify({ '0:Body': { size: '1x1', bays: { main: { tests: [] } } } }),
      );

    it('is dropped with the last design that has that rocket name', async () => {
      const bays = new FakeKv();
      __setBayStoreForTests(bays);
      await keep('Falcon', bays);
      named('Falcon');
      await s().saveDesignAs('Falcon');
      const falcon = s().activeDesignId!;
      named('Hawk');
      await s().saveDesignAs('Hawk');

      await s().deleteDesign(falcon);
      await vi.waitFor(async () => expect(await savedBays('Falcon')).toBeNull());
    });

    it('is kept while another saved design has that rocket name', async () => {
      const bays = new FakeKv();
      __setBayStoreForTests(bays);
      await keep('Falcon', bays);
      named('Falcon');
      await s().saveDesignAs('First');
      const first = s().activeDesignId!;
      await s().saveDesignAs('Second');
      named('Hawk');
      await s().saveDesignAs('Hawk');

      await s().deleteDesign(first);
      await new Promise((r) => setTimeout(r, 20));
      expect(await savedBays('Falcon')).not.toBeNull();
    });
  });
});

describe('newWorkspace', () => {
  it('starts a blank design once the user confirms', async () => {
    await s().saveDesignAs('Existing');
    await s().refreshDesigns();
    s().addSim();
    const simsBefore = s().sims.length;

    const { useConfirmStore } = await import('../../src/state/confirmStore');
    const run = s().newWorkspace();
    await Promise.resolve();
    useConfirmStore.getState().settle(true);
    await run;

    expect(s().sims).toHaveLength(1);
    expect(simsBefore).toBeGreaterThan(1);
    expect(s().activeDesignId).toBeNull();
  });

  it('changes nothing when the user declines', async () => {
    s().addSim();
    const before = s().sims.length;

    const { useConfirmStore } = await import('../../src/state/confirmStore');
    const run = s().newWorkspace();
    await Promise.resolve();
    useConfirmStore.getState().settle(false);
    await run;

    expect(s().sims).toHaveLength(before);
  });
});

describe('exportComponent', () => {
  it('reports a format the component cannot produce, rather than failing mutely', async () => {
    const stageId = s().tree.components[0]!.id!;
    await s().exportComponent(stageId, 'stl');
    expect(s().err).toBeTruthy();
  });

  it('surfaces a thrown exporter error', async () => {
    vi.resetModules();
    await s().exportComponent('no-such-node', 'stl');
    expect(s().err).toBeTruthy();
  });
});
