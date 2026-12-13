import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../../src/engine/simClient', async (orig) => ({
  ...(await orig<typeof import('../../src/engine/simClient')>()),
  simulateInWorker: vi.fn(),
}));

import { useWorkspaceStore, workspaceSnapshot } from '../../src/state/store';
import { findNode } from '../../src/tree/findParts';
import { migrateWorkspace } from '../../src/services/storage/workspaceMigrate';
import type { ComponentNode, RocketTree } from '../../src/engine/types';

const s = () => useWorkspaceStore.getState();
const n = (o: object) => o as unknown as ComponentNode;
const part = (id: string) => findNode(s().tree, id)!;

const coupled = (): RocketTree =>
  ({
    name: 'T',
    components: [
      n({
        type: 'stage',
        id: 's1',
        name: 'S',
        children: [
          n({
            type: 'bodytube',
            id: 'body',
            length: 0.3,
            outerRadius: 0.02,
            thickness: 0.001,
            children: [
              n({
                type: 'tubecoupler',
                id: 'cpl',
                length: 0.05,
                outerRadiusAuto: true,
                outerRadius: 0.019,
                thickness: 0.003,
                position: { method: 'bottom', offset: 0 },
              }),
            ],
          }),
        ],
      }),
    ],
  }) as RocketTree;

const load = (tree: RocketTree) => {
  const stored = JSON.parse(JSON.stringify({ ...workspaceSnapshot(s()), tree }));
  s().hydrate(migrateWorkspace(stored)!);
};

beforeEach(() => {
  s().resetWorkspace();
  load(coupled());
});

describe('size notes from an edit', () => {
  it('stores the settled size, notes it, and Undo brings the old value back', () => {
    s().setSelectedId('body');
    s().patchSelected({ outerRadius: 0.002 });
    s().commitEdit();
    expect(part('cpl')['thickness']).toBe(part('cpl')['outerRadius']);
    expect(s().sizeNotes.map((x) => [x.id, x.rule])).toEqual([['cpl', 'R1']]);
    s().undo();
    expect(part('cpl')['thickness']).toBe(0.003);
    expect(part('body')['outerRadius']).toBe(0.02);
  });

  it('keeps no size another part passed through while a value is typed', () => {
    s().setSelectedId('body');
    // Typing 25 mm passes through 2 mm.
    s().patchSelected({ outerRadius: 0.002 });
    expect(part('cpl')['thickness']).toBeCloseTo(0.001, 12);
    expect(s().sizeNotes).toHaveLength(1);
    s().patchSelected({ outerRadius: 0.025 });
    s().commitEdit();
    expect(part('cpl')['thickness']).toBe(0.003);
    expect(s().sizeNotes).toEqual([]);
  });

  it('settles a tree action and keeps the note until it is dismissed', () => {
    s().scaleDesign(0.1, 'part', {});
    expect(s().sizeNotes).toEqual([]);
    s().setSelectedId('body');
    s().scaleDesign(0.1, 'part');
    expect(s().sizeNotes.map((x) => x.id)).toEqual(['cpl']);
    s().addPartToTree('bulkhead');
    expect(s().sizeNotes.map((x) => x.id)).toEqual(['cpl']);
    s().dismissSizeNote(0);
    expect(s().sizeNotes).toEqual([]);
  });
});

describe('size notes on load', () => {
  it('settles a saved design that breaks a rule, and notes it', () => {
    const broken = coupled();
    const cpl = findNode(broken, 'cpl')!;
    cpl['outerRadius'] = 0.002;
    findNode(broken, 'body')!['outerRadius'] = 0.003;
    load(broken);
    expect(part('cpl')['thickness']).toBe(part('cpl')['outerRadius']);
    expect(s().sizeNotes.map((x) => x.rule)).toEqual(['R1']);
  });

  it('settles a rail button saved before its parts were settled', () => {
    const tree = coupled();
    findNode(tree, 'body')!.children!.push(
      n({
        type: 'railbutton',
        id: 'rb',
        outerDiameter: 0.006,
        innerDiameter: 0.008,
        height: 0.01,
        baseHeight: 0.009,
        flangeHeight: 0.002,
      }),
    );
    load(tree);
    expect(part('rb')['innerDiameter']).toBe(0.006);
    expect(part('rb')['flangeHeight']).toBeCloseTo(0.001, 15);
  });

  it('notes nothing for a design that holds', () => {
    expect(s().sizeNotes).toEqual([]);
  });
});
