import { describe, it, expect } from 'vitest';
import { bayMisfits, type BayMisfit } from '../../../src/services/design/bayFit';
import { syncAutoRadii } from '../../../src/services/design/autoRadius';
import type { ComponentNode, RocketTree } from '../../../src/engine/types';

const node = (o: object) => o as unknown as ComponentNode;
const top = (offset = 0) => ({ method: 'top', offset });
const bottom = (offset = 0) => ({ method: 'bottom', offset });

/** A 40 mm airframe 600 mm long, 39 mm bore; its 200 mm mount flush with the aft end, and `parts` in the tube. */
const rocket = (parts: object[], nose: object = {}): RocketTree =>
  ({
    components: [
      node({
        type: 'stage',
        id: 's',
        children: [
          node({ type: 'nosecone', id: 'nc', name: 'Nose', length: 0.15, aftRadius: 0.02, thickness: 0.002, ...nose }),
          node({
            type: 'bodytube',
            id: 'bt',
            name: 'Airframe',
            length: 0.6,
            outerRadius: 0.02,
            thickness: 0.0005,
            children: [
              node({
                type: 'innertube',
                id: 'mmt',
                name: 'Motor mount',
                motorMount: true,
                outerRadius: 0.0155,
                thickness: 0.0005,
                length: 0.2,
                position: bottom(),
              }),
              ...parts.map(node),
            ],
          }),
        ],
      }),
    ],
  }) as unknown as RocketTree;

/** A chute packed 30 mm across and 80 mm long, its fore end `at` meters below the airframe's fore end. */
const chute = (at: number, over: object = {}) => ({
  type: 'parachute',
  id: 'p',
  name: 'Main',
  radius: 0.015,
  length: 0.08,
  position: top(at),
  ...over,
});

const brief = (tree: RocketTree) =>
  bayMisfits(tree).map((m: BayMisfit) => {
    switch (m.kind) {
      case 'wide':
        return ['wide', m.node.id, m.parent.id, +m.diameterM.toFixed(4), +m.boreM.toFixed(4)];
      case 'past':
        return ['past', m.node.id, m.parent.id, +m.overM.toFixed(4)];
      case 'overlap':
        return ['overlap', m.node.id, m.blocker.id, +m.overlapM.toFixed(4)];
    }
  });

describe('bayMisfits', () => {
  it('finds nothing wrong with a chute that sits clear inside its tube', () => {
    expect(brief(rocket([chute(0.05)]))).toEqual([]);
  });

  describe('wider than the bore', () => {
    it('flags a packed diameter wider than the tube, with both sizes', () => {
      expect(brief(rocket([chute(0.05, { radius: 0.021 })]))).toEqual([['wide', 'p', 'bt', 0.042, 0.039]]);
    });

    it('lets a chute as wide as the bore, or a fraction of a millimeter over, pass', () => {
      expect(brief(rocket([chute(0.05, { radius: 0.0195 })]))).toEqual([]);
      expect(brief(rocket([chute(0.05, { radius: 0.0197 })]))).toEqual([]);
    });

    it('counts how far off the axis it sits', () => {
      // 30 mm across, 8 mm off the axis: its edge at 23 mm, past the 19.5 mm bore; 23 mm of room is left beside it.
      expect(brief(rocket([chute(0.05, { radialPosition: 0.008 })]))).toEqual([['wide', 'p', 'bt', 0.03, 0.023]]);
    });

    it('never flags an automatic packed diameter: it takes the bore and keeps its volume, longer for it', () => {
      const tree = syncAutoRadii(rocket([chute(0.05, { radius: 0.025, radiusAuto: true })]));
      expect(brief(tree)).toEqual([]);
      const p = tree.components[0]!.children![1]!.children![1]!;
      expect(p['radius']).toBeCloseTo(0.0195, 6);
      // 25² × 80 / 19.5² = 131.5 mm.
      expect(p['length']).toBeCloseTo(0.1315, 4);
    });

    it('reads a nose cone by its bore where the chute sits, and its shoulder by the shoulder bore', () => {
      const nose = { shoulderRadius: 0.0195, shoulderLength: 0.05, shoulderThickness: 0.002 };
      // In the shoulder: 17.5 mm bore, 15 mm chute.
      const inShoulder = { ...chute(0), position: bottom(0.04), length: 0.03 };
      const tree = rocket([]);
      tree.components[0]!.children![0] = node({
        ...tree.components[0]!.children![0],
        ...nose,
        children: [node(inShoulder)],
      });
      expect(brief(tree)).toEqual([]);
      // Near the tip the cone is far narrower than the chute.
      const nearTip = { ...chute(0), position: top(0.01), length: 0.03 };
      tree.components[0]!.children![0] = node({ ...tree.components[0]!.children![0], children: [node(nearTip)] });
      const [hit] = brief(tree);
      expect(hit?.slice(0, 3)).toEqual(['wide', 'p', 'nc']);
    });
  });

  describe('past the end of its tube', () => {
    it('flags a chute running out of either end, by how far', () => {
      expect(brief(rocket([chute(-0.01)]))).toEqual([['past', 'p', 'bt', 0.01]]);
      // Its aft end at 0.58 + 0.08 = 0.66 m; the mount it also runs into is reported on its own.
      expect(brief(rocket([chute(0.58)]))).toContainEqual(['past', 'p', 'bt', 0.06]);
    });

    it('lets a nose cone hold a chute in its shoulder', () => {
      const nose = { shoulderRadius: 0.0195, shoulderLength: 0.05, shoulderThickness: 0.001 };
      const tree = rocket([]);
      const inShoulder = { ...chute(0), radius: 0.015, length: 0.04, position: bottom(0.045) };
      tree.components[0]!.children![0] = node({
        ...tree.components[0]!.children![0],
        ...nose,
        children: [node(inShoulder)],
      });
      expect(brief(tree)).toEqual([]);
      tree.components[0]!.children![0] = node({
        ...tree.components[0]!.children![0],
        children: [node({ ...inShoulder, position: bottom(0.06) })],
      });
      expect(brief(tree)).toEqual([['past', 'p', 'nc', 0.01]]);
    });

    it('takes a millimeter of rounding as a touch', () => {
      expect(brief(rocket([chute(-0.0009)]))).toEqual([]);
    });
  });

  describe('sharing space with a hard part', () => {
    it('flags a chute packed into the motor mount, by how far it would have to move', () => {
      // The mount runs from 0.4 m; the chute from 0.35 to 0.43.
      expect(brief(rocket([chute(0.35)]))).toEqual([['overlap', 'p', 'mmt', 0.03]]);
    });

    it('flags a chute packed through a bulkhead', () => {
      const bulkhead = { type: 'bulkhead', id: 'bh', name: 'Bulkhead', length: 0.005, position: top(0.1) };
      // 0.07 to 0.15 through a disc at 0.10 to 0.105: 35 mm aft clears it, 50 mm forward would too.
      expect(brief(rocket([bulkhead, chute(0.07)]))).toEqual([['overlap', 'p', 'bh', 0.035]]);
      expect(brief(rocket([bulkhead, chute(0.02)]))).toEqual([]);
    });

    it('flags a chute packed into a capped shoulder from the tube it plugs into', () => {
      const nose = { shoulderRadius: 0.0195, shoulderLength: 0.05, shoulderThickness: 0.002, shoulderCapped: true };
      // The cap is the shoulder's last 2 mm, 48 to 50 mm into the airframe: the chute starts 10 mm short of its face.
      expect(brief(rocket([chute(0.04)], nose))).toEqual([['overlap', 'p', 'nc', 0.01]]);
      expect(brief(rocket([chute(0.04)], { ...nose, shoulderCapped: false }))).toEqual([]);
    });

    it('leaves soft parts alone: other chutes, shock cords and mass objects', () => {
      const cord = { type: 'shockcord', id: 'sc', length: 0.05, position: top(0.06) };
      const other = { ...chute(0.07), id: 'p2' };
      const mass = { type: 'masscomponent', id: 'm', length: 0.05, position: top(0.06) };
      expect(brief(rocket([chute(0.05), cord, other, mass]))).toEqual([]);
    });

    it('leaves a bulkhead off to one side alone', () => {
      // A 6 mm disc 18 mm off the axis: clear of a 30 mm chute's edge at 15 mm.
      const aside = {
        type: 'bulkhead',
        id: 'bh',
        length: 0.005,
        outerRadius: 0.003,
        radialPosition: 0.018,
        position: top(0.1),
      };
      expect(brief(rocket([aside, chute(0.07)]))).toEqual([]);
    });

    it('does not flag a chute against the mount it is packed inside', () => {
      const tree = rocket([]);
      const mount = tree.components[0]!.children![1]!.children![0]!;
      mount.children = [node({ ...chute(0), radius: 0.01, length: 0.05, position: top(0.01) })];
      expect(brief(tree)).toEqual([]);
    });
  });

  it('skips an ignored chute', () => {
    expect(brief(rocket([chute(0.35, { ignored: true })]))).toEqual([]);
  });

  it('checks a streamer the same way', () => {
    expect(brief(rocket([chute(0.35, { type: 'streamer', id: 's1' })]))).toEqual([['overlap', 's1', 'mmt', 0.03]]);
  });
});
