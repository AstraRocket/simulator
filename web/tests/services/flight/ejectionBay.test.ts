import { describe, expect, it } from 'vitest';
import { ejectionBay, PIN_STRENGTH_N } from '../../../src/services/flight/ejectionBay';
import { uiToSi } from '../../../src/prefs/units';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';
import { KERNEL_DEFAULTS } from '../../../src/tree/kernelDefaults';

const LBF = uiToSi('force', 'lbf', 1);
const at = (offset: number) => ({ method: 'top', offset });

function rocket(inside: ComponentNode[] = [], noseShoulder = 0.05): RocketTree {
  return {
    components: [
      {
        id: 'st',
        type: 'stage',
        children: [
          {
            id: 'nose',
            type: 'nosecone',
            length: 0.2,
            aftRadius: 0.04,
            shoulderLength: noseShoulder,
            shoulderRadius: 0.039,
          },
          {
            id: 'tube',
            type: 'bodytube',
            name: 'Upper',
            length: 0.6,
            outerRadius: 0.04,
            thickness: 0.001,
            children: [{ id: 'chute', type: 'parachute', length: 0.05, position: at(0.1) }, ...inside],
          },
        ],
      },
    ],
  } as unknown as RocketTree;
}

function held(inside: ComponentNode[] = [], holderToo: ComponentNode[] = []): RocketTree {
  const tree = rocket(inside);
  const tube = (tree.components[0]!.children ?? [])[1]!;
  const [chute, ...rest] = tube.children ?? [];
  tube.children = [
    {
      id: 'holder',
      type: 'innertube',
      length: 0.2,
      outerRadius: 0.035,
      position: at(0.05),
      children: [{ ...chute!, position: at(0.05) }, ...holderToo],
    } as never,
    ...rest,
  ];
  return tree;
}

describe('a recovery device kept in an inner tube', () => {
  it('is in the body tube around the inner tube, which does not close the bay', () => {
    const bay = ejectionBay(held([{ id: 'bh', type: 'bulkhead', length: 0.01, position: at(0.3) } as never]), 'chute')!;
    expect(bay.tubeId).toBe('tube');
    expect(bay.boreM).toBeCloseTo(0.078, 12);
    expect(bay.lengthM).toBeCloseTo(0.25, 12);
  });

  it('reads closures and pins kept inside the inner tube too', () => {
    const bay = ejectionBay(
      held(
        [],
        [
          { id: 'bh', type: 'bulkhead', length: 0.01, position: at(0.15) } as never,
          {
            id: 'p',
            type: 'masscomponent',
            name: 'Pins',
            massComponentType: 'shearpin',
            pinCount: 4,
            pinSize: '4-40',
            position: at(0),
          } as never,
        ],
      ),
      'chute',
    )!;
    // Holder at 25 cm from the tip, so its bulkhead starts at 40 cm; the shoulder ends at 25.
    expect(bay.lengthM).toBeCloseTo(0.15, 12);
    expect(bay.pins).toMatchObject({ count: 4, size: '4-40', from: 'Pins' });
  });

  it('has no bay when no body tube is above it', () => {
    const tree = rocket();
    const stage = tree.components[0]!;
    stage.children = [
      ...(stage.children ?? []),
      {
        id: 'pod',
        type: 'innertube',
        length: 0.2,
        children: [{ id: 'loose', type: 'streamer', length: 0.05 }],
      } as never,
    ];
    expect(ejectionBay(tree, 'loose')).toBeNull();
  });
});

describe("a recovery device's bay", () => {
  it('runs from the nose shoulder to the first bulkhead aft of the device', () => {
    const bay = ejectionBay(
      rocket([{ id: 'bh', type: 'bulkhead', length: 0.01, position: at(0.3) } as never]),
      'chute',
    )!;
    expect(bay.tubeName).toBe('Upper');
    expect(bay.boreM).toBeCloseTo(0.078, 12);
    // Shoulder ends 25 cm from the tip; the bulkhead starts at 50 cm.
    expect(bay.lengthM).toBeCloseTo(0.25, 12);
    expect(bay.wholeTube).toBe(false);
  });

  it('ignores a closure on the far side of another one, and parts that do not close the bore', () => {
    const bay = ejectionBay(
      rocket([
        { id: 'bh', type: 'bulkhead', length: 0.01, position: at(0.3) } as never,
        { id: 'ring', type: 'centeringring', length: 0.005, position: at(0.5) } as never,
        { id: 'cord', type: 'shockcord', length: 0.05, position: at(0.2) } as never,
      ]),
      'chute',
    )!;
    expect(bay.lengthM).toBeCloseTo(0.25, 12);
  });

  it('is the whole tube when nothing closes it, and says so', () => {
    const bay = ejectionBay(rocket([], 0), 'chute')!;
    expect(bay.lengthM).toBeCloseTo(0.6, 12);
    expect(bay.wholeTube).toBe(true);
  });

  it('reads the bore as the kernel builds the tube', () => {
    const tube = (t: RocketTree) => (t.components[0]!.children ?? [])[1] as Record<string, unknown>;
    const keyless = rocket();
    delete tube(keyless)['thickness'];
    expect(ejectionBay(keyless, 'chute')!.boreM).toBeCloseTo(2 * (0.04 - KERNEL_DEFAULTS.bodytube.thickness), 12);
    const filled = rocket();
    tube(filled)['filled'] = true;
    expect(ejectionBay(filled, 'chute')!.boreM).toBe(0);
  });

  it('is not closed by a shoulder with no radius', () => {
    const tree = rocket();
    delete ((tree.components[0]!.children ?? [])[0] as Record<string, unknown>)['shoulderRadius'];
    expect(ejectionBay(tree, 'chute')!.wholeTube).toBe(true);
  });

  // A flipped nose cone's shoulder is on its fore end (NoseCone.java).
  it("takes a flipped nose cone's shoulder on the tube in front of it, not the one behind", () => {
    const tree = rocket();
    const parts = tree.components[0]!.children!;
    const nose = { ...parts[0]!, flipped: true };
    expect(
      ejectionBay({ components: [{ ...tree.components[0]!, children: [nose, parts[1]!] }] }, 'chute')!.wholeTube,
    ).toBe(true);
    const tail = { ...nose, id: 'tail' };
    const bay = ejectionBay(
      { components: [{ ...tree.components[0]!, children: [{ ...parts[0]!, shoulderLength: 0 }, parts[1]!, tail] }] },
      'chute',
    )!;
    // The tube runs 20 to 80 cm from the tip; the tail cone's 5 cm shoulder reaches forward to 75.
    expect(bay.lengthM).toBeCloseTo(0.55, 12);
  });

  it('is closed by the shoulder of a nose cone in the same pod', () => {
    const pod = rocket().components[0]!.children!;
    const tree = {
      components: [
        {
          id: 'st',
          type: 'stage',
          children: [
            {
              id: 'main',
              type: 'bodytube',
              length: 1,
              outerRadius: 0.05,
              thickness: 0.001,
              children: [
                { id: 'pods', type: 'podset', instanceCount: 2, radiusOffset: 0.1, position: at(0), children: pod },
              ],
            },
          ],
        },
      ],
    } as unknown as RocketTree;
    expect(ejectionBay(tree, 'chute')!.lengthM).toBeCloseTo(0.55, 12);
  });

  it('is null for a device that is not in a body tube', () => {
    expect(ejectionBay(rocket(), 'nose')).toBeNull();
    expect(ejectionBay(rocket(), 'missing')).toBeNull();
  });

  const pins = (extra: object): ComponentNode =>
    ({
      id: 'p',
      type: 'masscomponent',
      name: 'Pins',
      massComponentType: 'shearpin',
      position: at(0),
      ...extra,
    }) as never;
  const pinsOf = (inside: ComponentNode[]) => ejectionBay(rocket(inside), 'chute')!.pins;

  it('assumes no pins with no pin object', () => {
    expect(pinsOf([])).toEqual({ count: 0, size: '2-56', forceN: PIN_STRENGTH_N['2-56'], from: null });
  });

  it('takes the pins from a shear pin object: its count, and its size at the rated strength', () => {
    const got = pinsOf([pins({ pinCount: 4, pinSize: '4-40' })]);
    expect(got).toMatchObject({ count: 4, size: '4-40', from: 'Pins' });
    expect(got.forceN).toBeCloseTo(60 * LBF, 9);
  });

  it('takes a typed strength over the rated one', () => {
    expect(pinsOf([pins({ pinCount: 3, pinSize: '6-32', pinForce: 150 })])).toMatchObject({
      count: 3,
      size: null,
      forceN: 150,
    });
  });

  it('counts a pin object with no count yet as one pin, and one set to 0 as none', () => {
    expect(pinsOf([pins({})]).count).toBe(1);
    expect(pinsOf([pins({ pinCount: 0 })]).count).toBe(0);
  });

  it('reads nothing from a name: a mass object called for pins is not pins', () => {
    const named = ['Shear pins 4x 4-40', '3x 2-56', 'Friction fit'].map(
      (name, i) => ({ id: `m${i}`, type: 'masscomponent', name, position: at(0) }) as never,
    );
    expect(pinsOf(named)).toMatchObject({ count: 0, from: null });
  });
});
