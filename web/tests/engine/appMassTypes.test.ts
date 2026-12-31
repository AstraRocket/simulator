import { describe, expect, it } from 'vitest';
import { withEngineMassTypes } from '../../src/engine/appMassTypes';
import type { RocketTree } from '../../src/engine/types';

const tree = (mass: object) =>
  ({
    components: [
      { id: 's', type: 'stage', children: [{ id: 't', type: 'bodytube', children: [{ id: 'm', ...mass }] }] },
    ],
  }) as unknown as RocketTree;

describe('a shear pin object on its way to an engine', () => {
  it('is a plain mass component with its mass, and the design keeps its type', () => {
    const design = tree({ type: 'masscomponent', massComponentType: 'shearpin', mass: 0.002, pinCount: 3 });
    const pin = withEngineMassTypes(design).components[0]!.children![0]!.children![0]!;
    expect(pin).toMatchObject({ massComponentType: 'masscomponent', mass: 0.002 });
    expect(design.components[0]!.children![0]!.children![0]!['massComponentType']).toBe('shearpin');
  });

  it('is the same tree when the design has none', () => {
    const plain = tree({ type: 'masscomponent', massComponentType: 'altimeter' });
    expect(withEngineMassTypes(plain)).toBe(plain);
  });
});
