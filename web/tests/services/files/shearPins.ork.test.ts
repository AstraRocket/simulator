// @vitest-environment jsdom
// A shear pin object through a saved `.ork`: its own tag, under a type desktop OpenRocket knows.
import { describe, expect, it } from 'vitest';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { exportOrk } from '../../../src/services/files/orkExport';
import { importOrk } from '../../../src/services/files/orkImport';
import { ejectionBay } from '../../../src/services/flight/ejectionBay';
import { walkNodes } from '../../../src/tree/treeWalk';

const at = (offset: number) => ({ method: 'top', offset });

const tree = (pins: object): RocketTree =>
  ({
    components: [
      {
        type: 'stage',
        id: 's',
        name: 'Sustainer',
        children: [
          {
            type: 'bodytube',
            id: 'tube',
            name: 'Tube',
            length: 0.6,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [
              { id: 'main', type: 'parachute', name: 'Main', length: 0.05, position: at(0.1) },
              {
                id: 'p',
                type: 'masscomponent',
                name: 'Pins',
                mass: 0.001,
                length: 0.01,
                radius: 0.005,
                position: at(0),
                ...pins,
              },
            ],
          },
        ],
      },
    ],
  }) as unknown as RocketTree;

const save = (t: RocketTree) => exportOrk({ name: 'Trip', tree: t } as never);
const named = (t: RocketTree, name: string): ComponentNode =>
  [...walkNodes(t.components)].find((n) => n.name === name)!;
const pinEl = (xml: string) => {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return [...doc.querySelectorAll('masscomponent')].find(
    (e) => e.querySelector(':scope > name')?.textContent === 'Pins',
  )!;
};

describe('a shear pin object in a saved .ork', () => {
  const full = tree({
    massComponentType: 'shearpin',
    pinCount: 4,
    pinSize: '4-40',
    pinForce: 250,
    pinRingDiameter: 0.076,
  });

  it('is written as a plain mass component with a shearpins tag', () => {
    const el = pinEl(save(full));
    expect(el.querySelector(':scope > masscomponenttype')!.textContent).toBe('masscomponent');
    const tag = el.querySelector(':scope > shearpins')!;
    expect(tag.querySelector('count')!.textContent).toBe('4');
    expect(tag.querySelector('size')!.textContent).toBe('4-40');
    expect(Number(tag.querySelector('strength')!.textContent)).toBe(250);
    expect(Number(tag.querySelector('ringdiameter')!.textContent)).toBe(0.076);
    expect(el.querySelectorAll(':scope > shearpins').length).toBe(1);
  });

  it('leaves out a strength and a ring that were not typed', () => {
    const tag = pinEl(save(tree({ massComponentType: 'shearpin', pinCount: 2 }))).querySelector(':scope > shearpins')!;
    expect(tag.querySelector('count')!.textContent).toBe('2');
    expect(tag.querySelector('size')!.textContent).toBe('2-56');
    expect(tag.querySelector('strength')).toBeNull();
    expect(tag.querySelector('ringdiameter')).toBeNull();
  });

  it('comes back as the pin object it was, and the bay has its pins', () => {
    const back = importOrk(save(full)).tree;
    expect(named(back, 'Pins')).toMatchObject({
      massComponentType: 'shearpin',
      pinCount: 4,
      pinSize: '4-40',
      pinForce: 250,
      pinRingDiameter: 0.076,
    });
    expect(ejectionBay(back, named(back, 'Main').id!)!.pins).toMatchObject({ count: 4, size: null, forceN: 250 });
    // Saved again, the tag is written once.
    expect(pinEl(save(back)).querySelectorAll(':scope > shearpins').length).toBe(1);
  });

  it('gives no tag to any other mass object, whatever it is called', () => {
    const xml = save(tree({ name: 'Pins' }));
    expect(pinEl(xml).querySelector(':scope > shearpins')).toBeNull();
    expect(named(importOrk(xml).tree, 'Pins')['massComponentType']).toBeUndefined();
  });
});
