// @vitest-environment jsdom
// What an .ork carries of mmrocket-sim's parts and of a booster's nozzle exit, read back as written; and a fairing saved
// with only the older single shape, read, shown and flown as that shape.
import { beforeAll, describe, expect, it } from 'vitest';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { exportOrk } from '../../../src/services/files/orkExport';
import { importOrk } from '../../../src/services/files/orkImport';
import { FIELDS } from '../../../src/services/design/componentFields';
import { fieldValue } from '../../../src/services/design/fieldRange';
import { astraHelpers } from '../../../src/engine/astra/design';
import type { AstraKernel } from '../../../src/engine/astra/kernel';
import { withFairingEnds } from '../../../src/tree/fairingEnds';
import { sharedAstraKernel } from '../../testing/astraKernel';

const tube = (children: ComponentNode[]): ComponentNode => ({
  type: 'bodytube',
  id: 'tube',
  name: 'Body',
  length: 0.4,
  outerRadius: 0.02,
  thickness: 0.001,
  children,
});

const tree = (bodyChildren: ComponentNode[], more: ComponentNode[] = []): RocketTree => ({
  components: [
    {
      type: 'stage',
      id: 's',
      name: 'Sustainer',
      children: [
        { type: 'nosecone', id: 'n', name: 'Nose', length: 0.1, aftRadius: 0.02, thickness: 0.001, shape: 'ogive' },
        tube([...bodyChildren, ...more]),
      ],
    },
  ],
});

const find = (t: RocketTree | undefined, type: string): ComponentNode | undefined => {
  const walk = (nodes: ComponentNode[]): ComponentNode | undefined => {
    for (const n of nodes) {
      if (n.type === type) return n;
      const hit = walk(n.children ?? []);
      if (hit) return hit;
    }
    return undefined;
  };
  return t ? walk(t.components) : undefined;
};

let kernel: AstraKernel;
beforeAll(async () => {
  kernel = await sharedAstraKernel();
});
const withAttachmentCarriers = (t: RocketTree): RocketTree => astraHelpers.attachmentCarriers(kernel, t);

const roundTrip = (t: RocketTree) => importOrk(exportOrk({ name: 'Trip', tree: t })).tree;

describe("mmrocket-sim's parts in an .ork", () => {
  it('reads back a protuberance and a fairing as written', () => {
    const back = roundTrip(
      tree([
        {
          type: 'protuberance',
          id: 'p',
          name: 'Raceway',
          dragClass: 'plate',
          width: 0.02,
          height: 0.01,
          length: 0.06,
          count: 3,
          plateAngle: 0.5,
          cdFrontal: 0.4,
          mass: 0.01,
        },
        {
          type: 'fairing',
          id: 'f',
          name: 'Fairing',
          length: 0.08,
          width: 0.025,
          height: 0.02,
          fairingForeShape: 'streamlined',
          fairingAftShape: 'box',
          mass: 0.03,
        },
      ]),
    );
    expect(find(back, 'protuberance')).toMatchObject({
      dragClass: 'plate',
      count: 3,
      plateAngle: 0.5,
      cdFrontal: 0.4,
      mass: 0.01,
    });
    expect(find(back, 'fairing')).toMatchObject({ fairingForeShape: 'streamlined', fairingAftShape: 'box' });
  });

  it("reads back a booster's nozzle exit diameter, as a stage's", () => {
    const booster: ComponentNode = {
      type: 'parallelstage',
      id: 'b',
      name: 'Booster',
      instanceCount: 2,
      radiusOffset: 0.03,
      nozzleExitDiameter: 0.012,
      children: [{ type: 'bodytube', id: 'bt', name: 'Pod', length: 0.1, outerRadius: 0.01, thickness: 0.001 }],
    };
    expect(find(roundTrip(tree([], [booster])), 'parallelstage')?.['nozzleExitDiameter']).toBe(0.012);
  });

  it("reads back a booster marked nozzle off, written as mmrocket-sim's exit of 0", () => {
    const booster: ComponentNode = {
      type: 'parallelstage',
      id: 'b',
      name: 'Booster',
      instanceCount: 2,
      radiusOffset: 0.03,
      nozzleOff: true,
      children: [{ type: 'bodytube', id: 'bt', name: 'Pod', length: 0.1, outerRadius: 0.01, thickness: 0.001 }],
    };
    const back = find(roundTrip(tree([], [booster])), 'parallelstage');
    expect(back?.['nozzleOff']).toBe(true);
    expect(back?.['nozzleExitDiameter']).toBeUndefined();
  });

  it('writes a typed exit, not the 0, for a booster with both', () => {
    const booster: ComponentNode = {
      type: 'parallelstage',
      id: 'b',
      name: 'Booster',
      instanceCount: 2,
      radiusOffset: 0.03,
      nozzleOff: true,
      nozzleExitDiameter: 0.012,
      children: [{ type: 'bodytube', id: 'bt', name: 'Pod', length: 0.1, outerRadius: 0.01, thickness: 0.001 }],
    };
    const back = find(roundTrip(tree([], [booster])), 'parallelstage');
    expect(back?.['nozzleExitDiameter']).toBe(0.012);
    expect(back?.['nozzleOff']).toBeUndefined();
  });
});

describe('a fairing saved with only the older single shape', () => {
  const legacy: ComponentNode = { type: 'fairing', id: 'f', name: 'Fairing', fairingShape: 'streamlined' };

  it('is cleaned to that shape on both ends, which it shows and flies', () => {
    const cleaned = withFairingEnds(tree([legacy]));
    const fairing = find(cleaned, 'fairing')!;
    expect(fairing['fairingShape']).toBeUndefined();
    const fore = FIELDS['fairing']!.find((f) => f.key === 'fairingForeShape')!;
    const aft = FIELDS['fairing']!.find((f) => f.key === 'fairingAftShape')!;
    expect([fieldValue(fairing, fore), fieldValue(fairing, aft)]).toEqual(['streamlined', 'streamlined']);
    // Streamlined both ends: a 0.3-length ramp at each end of the strake the flight builds.
    const carrier = find(withAttachmentCarriers(cleaned), 'freeformfinset')!;
    expect(carrier['points']).toEqual([
      [0, 0],
      [0.3 * 0.08, 0.02],
      [0.08 - 0.3 * 0.08, 0.02],
      [0.08, 0],
    ]);
  });
});
