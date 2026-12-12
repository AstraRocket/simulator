import { describe, expect, it } from 'vitest';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { withKernelEnds } from '../../../src/services/design/autoRadius';
import { syncDerived } from '../../../src/services/design/treeEdit';
import { tubeFinWall } from '../../../src/tree/tubefins';

const design = (body: Record<string, unknown>, fins: Record<string, unknown>): RocketTree =>
  ({
    name: 'R',
    components: [
      {
        id: 's',
        type: 'stage',
        children: [
          {
            id: 'body',
            type: 'bodytube',
            length: 0.3,
            outerRadius: 0.0125,
            ...body,
            children: [{ id: 'fins', type: 'tubefinset', finCount: 6, length: 0.05, ...fins }],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const finsOf = (tree: RocketTree): ComponentNode => tree.components[0]!.children![0]!.children![0]!;

describe('a tube fin wall taken from its body tube stays short of its own radius', () => {
  it('derives 1.9 mm under a 3 mm body wall on 2 mm fins', () => {
    expect(finsOf(syncDerived(design({ thickness: 0.003 }, { outerRadius: 0.002 })))['thickness']).toBeCloseTo(
      0.0019,
      12,
    );
  });

  it('keeps the fins on a filled body tube hollow', () => {
    const fins = finsOf(syncDerived(design({ filled: true }, { outerRadiusAuto: true })));
    expect(fins['thickness']).toBeCloseTo((fins['outerRadius'] as number) - 0.0001, 12);
  });

  it('stores the wall on load, so the engine is sent it rather than deriving a rod', () => {
    expect(finsOf(withKernelEnds(design({ filled: true }, { outerRadius: 0.002 })))['thickness']).toBeCloseTo(
      0.0019,
      12,
    );
  });

  it('reads the same wall for a set not yet synced', () => {
    const body = { type: 'bodytube', filled: true } as unknown as ComponentNode;
    expect(tubeFinWall({ type: 'tubefinset' } as unknown as ComponentNode, body, 0.002)).toBeCloseTo(0.0019, 12);
  });

  it('reads a stated wall as stored, which the cleanup holds to the radius', () => {
    const body = { type: 'bodytube', filled: true } as unknown as ComponentNode;
    expect(tubeFinWall({ type: 'tubefinset', thickness: 0.005 } as unknown as ComponentNode, body, 0.002)).toBe(0.005);
  });
});
