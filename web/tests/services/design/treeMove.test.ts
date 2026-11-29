import { describe, it, expect } from 'vitest';
import type { RocketTree } from '../../../src/engine/openRocketEngine';
import { dropPlace, moveNodeTo } from '../../../src/services/design/treeMove';
import { findNode, findParent } from '../../../src/services/design/treeEdit';

const makeTree = (): RocketTree =>
  ({
    components: [
      {
        id: 's1',
        type: 'stage',
        children: [
          { id: 'n1', type: 'nosecone' },
          {
            id: 'b1',
            type: 'bodytube',
            children: [
              { id: 'm1', type: 'innertube', motorMount: true, children: [{ id: 'k1', type: 'engineblock' }] },
              { id: 'f1', type: 'trapezoidfinset' },
              { id: 'p1', type: 'parachute', drogue: true },
            ],
          },
        ],
      },
      {
        id: 's2',
        type: 'stage',
        children: [
          {
            id: 'b2',
            type: 'bodytube',
            children: [{ id: 'p2', type: 'parachute', drogue: true }],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const kids = (tree: RocketTree, id: string) => (findNode(tree, id)!.children ?? []).map((c) => c.id);

describe('dropPlace', () => {
  it('puts a part beside the row it is dropped on', () => {
    expect(dropPlace(makeTree(), 'p1', 'm1', 'before')).toEqual({ parentId: 'b1', index: 0 });
    expect(dropPlace(makeTree(), 'p1', 'm1', 'after')).toEqual({ parentId: 'b1', index: 1 });
  });

  it('puts a part last or first inside a row that can hold it', () => {
    expect(dropPlace(makeTree(), 'p1', 'b2', 'inside')).toEqual({ parentId: 'b2', index: 1 });
    expect(dropPlace(makeTree(), 'p1', 'b2', 'first')).toEqual({ parentId: 'b2', index: 0 });
  });

  it('refuses a parent that cannot hold the part', () => {
    expect(dropPlace(makeTree(), 'f1', 'n1', 'inside')).toBeNull();
    expect(dropPlace(makeTree(), 'n1', 'm1', 'after')).toBeNull();
  });

  it('refuses the part itself and its own subtree', () => {
    expect(dropPlace(makeTree(), 'b1', 'b1', 'inside')).toBeNull();
    expect(dropPlace(makeTree(), 'm1', 'k1', 'after')).toBeNull();
  });

  it('reorders stages at the top level', () => {
    expect(dropPlace(makeTree(), 's2', 's1', 'before')).toEqual({ parentId: null, index: 0 });
  });
});

describe('moveNodeTo', () => {
  it('moves the part with everything inside it, keeping their ids', () => {
    const next = moveNodeTo(makeTree(), 'm1', { parentId: 'b2', index: 0 });
    expect(kids(next, 'b2')).toEqual(['m1', 'p2']);
    expect(kids(next, 'm1')).toEqual(['k1']);
    expect(kids(next, 'b1')).toEqual(['f1', 'p1']);
  });

  it('reorders within one parent, counting the place the part left', () => {
    expect(kids(moveNodeTo(makeTree(), 'm1', { parentId: 'b1', index: 3 }), 'b1')).toEqual(['f1', 'p1', 'm1']);
    expect(kids(moveNodeTo(makeTree(), 'p1', { parentId: 'b1', index: 0 }), 'b1')).toEqual(['p1', 'm1', 'f1']);
  });

  it('returns the same tree when the part would land where it is', () => {
    const tree = makeTree();
    expect(moveNodeTo(tree, 'f1', { parentId: 'b1', index: 1 })).toBe(tree);
    expect(moveNodeTo(tree, 'f1', { parentId: 'b1', index: 2 })).toBe(tree);
  });

  it('reorders stages', () => {
    const next = moveNodeTo(makeTree(), 's2', { parentId: null, index: 0 });
    expect(next.components.map((c) => c.id)).toEqual(['s2', 's1']);
  });

  it('drops the drogue flag when the stage it lands in already has a drogue', () => {
    const next = moveNodeTo(makeTree(), 'p1', { parentId: 'b2', index: 1 });
    expect(findParent(next, 'p1')!.id).toBe('b2');
    expect(findNode(next, 'p1')!['drogue']).toBeUndefined();
    expect(findNode(next, 'p2')!['drogue']).toBe(true);
  });

  it('keeps the drogue flag within its own stage', () => {
    const next = moveNodeTo(makeTree(), 'p1', { parentId: 'b1', index: 0 });
    expect(findNode(next, 'p1')!['drogue']).toBe(true);
  });
});
