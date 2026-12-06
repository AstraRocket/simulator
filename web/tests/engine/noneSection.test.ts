import { describe, expect, it } from 'vitest';
import { withoutNoneSections } from '../../src/engine/noneSection';
import type { RocketTree } from '../../src/engine/types';

const tree = (fins: object, extra: object = {}) =>
  ({
    components: [{ id: 's', type: 'stage', children: [{ id: 'f', type: 'trapezoidfinset', ...fins }] }],
    ...extra,
  }) as unknown as RocketTree;

describe("the Design tab's no-section choice on its way to an engine", () => {
  it('drops a none section and keeps a named one', () => {
    const out = withoutNoneSections(tree({ airfoilSection: 'none', airfoilLeDiamond: 0.002 }));
    const fins = out.components[0]!.children![0]!;
    expect('airfoilSection' in fins).toBe(false);
    expect(fins['airfoilLeDiamond']).toBe(0.002);
    const named = tree({ airfoilSection: 'naca' });
    expect(withoutNoneSections(named)).toBe(named);
  });

  it('leaves a malformed tree for the engine to refuse', () => {
    const odd = { components: 'nope' } as unknown as RocketTree;
    expect(withoutNoneSections(odd)).toBe(odd);
    const badKids = {
      components: [{ id: 's', type: 'stage', children: 'nope', airfoilSection: 'none' }],
    } as unknown as RocketTree;
    expect(withoutNoneSections(badKids).components[0]!.children).toBe('nope');
  });
});
