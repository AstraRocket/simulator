import { describe, it, expect } from 'vitest';
import { blockedMotors, motorRoom } from '../../../src/services/design/motorBlocked';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import type { ComponentNode, MotorSpec, RocketTree } from '../../../src/engine/types';

const node = (o: object) => o as unknown as ComponentNode;
const spec = (designation: string, length: number, diameter = 0.029): MotorSpec =>
  ({ designation, diameter, length }) as unknown as MotorSpec;
const bottom = (offset = 0) => ({ method: 'bottom', offset });
const top = (offset = 0) => ({ method: 'top', offset });

/** A 40 mm airframe 600 mm long; its 200 mm, 30 mm bore mount flush with the aft end, and `parts` beside it. */
const rocket = (parts: object[], mountKids: object[] = []): RocketTree =>
  ({
    components: [
      node({
        type: 'stage',
        id: 's',
        children: [
          node({
            type: 'bodytube',
            id: 'bt',
            length: 0.6,
            outerRadius: 0.0205,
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
                children: mountKids.map(node),
              }),
              ...parts.map(node),
            ],
          }),
        ],
      }),
    ],
  }) as unknown as RocketTree;

const flown = (...motors: MotorSpec[]) => motors.map((m) => newFlightConfig({ mmt: { spec: m } }));
const found = (tree: RocketTree, ...motors: MotorSpec[]) =>
  blockedMotors(tree, flown(...motors)).map((b) => [b.designation, b.blocker.id, Number(b.overlapM.toFixed(4))]);

// Its aft face 250 mm ahead of the airframe's aft end: 50 mm ahead of the mount.
const bulkhead = { type: 'bulkhead', id: 'bh', length: 0.002, position: bottom(-0.25) };

describe('blockedMotors', () => {
  it('flags a motor that runs into a bulkhead ahead of the mount, by how far', () => {
    expect(found(rocket([bulkhead]), spec('J', 0.3))).toEqual([['J', 'bh', 0.05]]);
    expect(blockedMotors(rocket([bulkhead]), flown(spec('J', 0.3)))[0]?.behind).toBe(false);
  });

  it('leaves a motor longer than its mount alone while the airframe ahead is open', () => {
    expect(found(rocket([bulkhead]), spec('H', 0.124), spec('I', 0.24))).toEqual([]);
    expect(found(rocket([]), spec('K', 0.5))).toEqual([]);
  });

  it('flags one that runs into the engine block in its own mount, but not one seated against it', () => {
    const block = [{ type: 'engineblock', id: 'eb', length: 0.005, position: top() }];
    expect(found(rocket([], block), spec('G', 0.2))).toEqual([['G', 'eb', 0.005]]);
    expect(found(rocket([], block), spec('F', 0.195))).toEqual([]);
  });

  it('lets a motor pass a centering ring that the mount itself passes', () => {
    const ring = { type: 'centeringring', id: 'cr', length: 0.006, position: bottom(-0.194) };
    expect(found(rocket([ring]), spec('J', 0.3))).toEqual([]);
  });

  it('ignores a motor beside the blocker, and recovery gear in the way', () => {
    // A 6 mm disc 18 mm off the axis: clear of a 29 mm motor's edge at 14.5 mm.
    const aside = { ...bulkhead, outerRadius: 0.003, radialPosition: 0.018 };
    const chute = { type: 'parachute', id: 'p', length: 0.1, position: bottom(-0.2) };
    expect(found(rocket([aside, chute]), spec('J', 0.3))).toEqual([]);
  });

  it("lets each motor of a cluster through the ring's hole for its own tube", () => {
    const tree = rocket([{ type: 'centeringring', id: 'cr', length: 0.006, position: bottom(-0.194) }]);
    const mount = tree.components[0]!.children![0]!.children![0] as Record<string, unknown>;
    Object.assign(mount, { cluster: '3-ring', outerRadius: 0.006, thickness: 0.0005 });
    expect(found(tree, spec('A', 0.07, 0.01))).toEqual([]);
  });

  it('flags a motor whose engine block sits too far aft for it, by the length it lacks', () => {
    const block = [{ type: 'engineblock', id: 'eb', length: 0.006, thickness: 0.002, position: top(0.006) }];
    expect(found(rocket([], block), spec('C', 0.2))).toEqual([['C', 'eb', 0.012]]);
  });

  /** A stage of chained parts, the last a 54 mm airframe 400 mm long with a 200 mm mount flush aft. */
  const chain = (...ahead: object[]): RocketTree =>
    ({
      components: [
        node({
          type: 'stage',
          id: 's',
          children: [
            ...ahead.map(node),
            node({
              type: 'bodytube',
              id: 'bt',
              length: 0.4,
              outerRadius: 0.0275,
              thickness: 0.0005,
              children: [
                node({
                  type: 'innertube',
                  id: 'mmt',
                  motorMount: true,
                  outerRadius: 0.0195,
                  thickness: 0.0005,
                  length: 0.2,
                  position: bottom(),
                }),
              ],
            }),
          ],
        }),
      ],
    }) as unknown as RocketTree;
  const upper = { type: 'bodytube', id: 'up', length: 0.2, outerRadius: 0.0195, thickness: 0.0005 };
  // 54 mm down to 38 mm over 60 mm, a 2 mm wall: narrower inside than a 38 mm motor over its fore part.
  const reducer = {
    type: 'transition',
    id: 'tr',
    length: 0.06,
    foreRadius: 0.0195,
    aftRadius: 0.0275,
    shape: 'conical',
    thickness: 0.002,
  };

  it('flags a long motor that runs into a reducing transition ahead, where it narrows below the motor', () => {
    const [hit] = blockedMotors(chain(upper, reducer), flown(spec('L', 0.5, 0.038)));
    expect(hit?.blocker.id).toBe('tr');
    // Its front at 160 mm; the shell narrows below 19 mm inside about 11 mm into the transition, at 211 mm.
    expect(hit!.overlapM).toBeGreaterThan(0.045);
    expect(hit!.overlapM).toBeLessThan(0.056);
  });

  it('leaves a motor alone that stops short of the transition', () => {
    expect(blockedMotors(chain(upper, reducer), flown(spec('K', 0.38, 0.038)))).toEqual([]);
  });

  it('flags a motor that reaches into the nose cone of a stubby rocket', () => {
    const nose = { type: 'nosecone', id: 'nc', length: 0.1, aftRadius: 0.0275, shape: 'conical', thickness: 0.002 };
    const [hit] = blockedMotors(chain(nose), flown(spec('J', 0.45, 0.038)));
    expect(hit?.blocker.id).toBe('nc');
  });

  it("counts a transition's capped shoulder as a bulkhead", () => {
    const capped = {
      ...reducer,
      foreRadius: 0.0275,
      aftShoulderLength: 0.03,
      aftShoulderRadius: 0.027,
      aftShoulderThickness: 0.002,
      aftShoulderCapped: true,
    };
    const [hit] = blockedMotors(chain(upper, capped), flown(spec('L', 0.5, 0.038)));
    expect(hit?.blocker.id).toBe('tr');
    // The cap is the shoulder's aft 2 mm, 30 mm into the airframe: at 290 mm; the motor's front at 160 mm.
    expect(hit!.overlapM).toBeCloseTo(0.13, 6);
  });
});

describe('an off-axis tube coupler', () => {
  // ComponentFactory.java:693-696 hands every RingComponent its radialPosition and radialDirection, a coupler among
  // them (TubeCoupler extends ThicknessRingComponent extends RingComponent), and RingComponent.java:128-129 and
  // :173-174 shift it to y = r cos θ, z = r sin θ.
  const javaShift = (r: number, dir: number) => ({ y: r * Math.cos(dir), z: r * Math.sin(dir) });
  const DIR = Math.PI / 3;
  const SHIFT = 0.013;
  // A 2 mm wall, 3 mm out: an annulus from 2 to 3 mm about its own center.
  const ring = { innerR: 0.002, outerR: 0.003, ...javaShift(SHIFT, DIR) };
  const coupler = {
    type: 'tubecoupler',
    id: 'cpl',
    length: 0.02,
    outerRadius: ring.outerR,
    thickness: ring.outerR - ring.innerR,
    radialPosition: SHIFT,
    radialDirection: DIR,
    // Its aft end 250 mm ahead of the airframe's: 50 mm into a 300 mm motor seated flush aft.
    position: bottom(-0.25),
  };
  const meets = (m: { y: number; z: number }, r: number) => {
    const d = Math.hypot(m.y - ring.y, m.z - ring.z);
    return d - r < ring.outerR && d + r > ring.innerR;
  };

  it('is clear of a motor on the axis beside it', () => {
    const r = 0.009;
    expect(meets({ y: 0, z: 0 }, r)).toBe(false);
    expect(found(rocket([coupler]), spec('J', 0.3, 2 * r))).toEqual([]);
  });

  it('blocks a motor in a mount in line with it', () => {
    const tree = rocket([coupler]);
    const mount = tree.components[0]!.children![0]!.children![0] as Record<string, unknown>;
    Object.assign(mount, { outerRadius: 0.006, radialPosition: SHIFT, radialDirection: DIR });
    const r = 0.005;
    expect(meets(javaShift(SHIFT, DIR), r)).toBe(true);
    expect(found(tree, spec('A', 0.3, 2 * r))).toEqual([['A', 'cpl', 0.05]]);
  });
});

describe('motorRoom', () => {
  const room = (tree: RocketTree) => {
    const r = motorRoom(tree, 'mmt');
    return r && [Number(r.lengthM.toFixed(4)), r.limitedBy?.id ?? null];
  };

  it('runs from the seat to the first part a motor as wide as the bore runs into', () => {
    expect(room(rocket([bulkhead]))).toEqual([0.25, 'bh']);
    expect(room(rocket([], [{ type: 'engineblock', id: 'eb', length: 0.005, position: top() }]))).toEqual([
      0.195,
      'eb',
    ]);
  });

  it('runs to the front of the stage when nothing is in the way, past rings the mount passes and recovery gear', () => {
    const ring = { type: 'centeringring', id: 'cr', length: 0.006, position: bottom(-0.194) };
    const chute = { type: 'parachute', id: 'p', length: 0.1, position: bottom(-0.2) };
    expect(room(rocket([ring, chute]))).toEqual([0.6, null]);
  });

  it('adds the overhang the mount allows', () => {
    const tree = rocket([bulkhead]);
    const mount = tree.components[0]!.children![0]!.children![0]!;
    mount.motorOverhang = 0.01;
    expect(room(tree)).toEqual([0.26, 'bh']);
  });

  it('never runs into the stage ahead', () => {
    const booster = rocket([]);
    const sustainer = node({
      type: 'stage',
      id: 'up',
      children: [
        node({
          type: 'bodytube',
          id: 'ubt',
          length: 0.3,
          outerRadius: 0.0205,
          thickness: 0.0005,
          children: [node({ ...bulkhead, id: 'ubh', position: bottom(0) })],
        }),
      ],
    });
    const tree = { components: [sustainer, ...booster.components] } as unknown as RocketTree;
    expect(room(tree)).toEqual([0.6, null]);
  });

  it('agrees with blockedMotors: a motor exactly the room long is not blocked, a longer one is', () => {
    const tree = rocket([bulkhead]);
    expect(found(tree, spec('fits', 0.25))).toEqual([]);
    expect(found(tree, spec('long', 0.26))).toEqual([['long', 'bh', 0.01]]);
  });
});

describe('motorRoom ahead of a narrowing shell', () => {
  // A 54 mm airframe under a 500 mm ogive nose; a 38 mm bore mount flush with the aft end of its 400 mm tube.
  const nosed = {
    components: [
      node({
        type: 'stage',
        id: 's',
        children: [
          node({ type: 'nosecone', id: 'nose', shape: 'ogive', length: 0.5, aftRadius: 0.027, thickness: 0.002 }),
          node({
            type: 'bodytube',
            id: 'bt',
            length: 0.4,
            outerRadius: 0.027,
            thickness: 0.001,
            children: [
              node({
                type: 'innertube',
                id: 'mmt',
                motorMount: true,
                outerRadius: 0.0195,
                thickness: 0.0005,
                length: 0.2,
                position: bottom(),
              }),
            ],
          }),
        ],
      }),
    ],
  } as unknown as RocketTree;

  it('agrees with blockedMotors: a motor exactly the room long passes, one 2 mm longer runs into the nose', () => {
    const r = motorRoom(nosed, 'mmt')!;
    expect(r.limitedBy?.id).toBe('nose');
    expect(r.lengthM).toBeGreaterThan(0.4);
    expect(found(nosed, spec('fits', r.lengthM, 0.038))).toEqual([]);
    expect(found(nosed, spec('long', r.lengthM + 0.002, 0.038)).map(([d, b]) => [d, b])).toEqual([['long', 'nose']]);
  });
});

describe('behind the mount, around a case that overhangs it', () => {
  // The airframe with a tail cone after it: 600 mm to 650 mm, its 0.5 mm wall narrowing to 20 mm across.
  const tailed = (overhang: number, aftRadius: number, extra: object = {}, mountOffset = 0) => {
    const tree = rocket([]);
    const stage = tree.components[0]!;
    const mount = stage.children![0]!.children![0]!;
    mount.motorOverhang = overhang;
    mount.position = { method: 'bottom', offset: mountOffset };
    stage.children!.push(
      node({
        type: 'transition',
        id: 'tc',
        length: 0.05,
        foreRadius: 0.0205,
        aftRadius,
        shape: 'conical',
        thickness: 0.0005,
        ...extra,
      }),
    );
    return tree;
  };

  it('flags a case that runs into a tail cone narrowing below it', () => {
    // A 29 mm case 30 mm out; inside, the cone is under 14.5 mm from about 26 mm in, at 626 mm.
    const [hit] = blockedMotors(tailed(0.03, 0.01), flown(spec('H', 0.2)));
    expect(hit?.blocker.id).toBe('tc');
    expect(hit!.behind).toBe(true);
    expect(hit!.overlapM).toBeGreaterThan(0.19);
    expect(motorRoom(tailed(0.03, 0.01), 'mmt')?.limitedBy?.id).toBe('tc');
  });

  it('leaves the case alone in a tail cone wide enough for it, or seated with no overhang', () => {
    expect(blockedMotors(tailed(0.03, 0.019), flown(spec('H', 0.2)))).toEqual([]);
    expect(blockedMotors(tailed(0, 0.01), flown(spec('H', 0.2)))).toEqual([]);
  });

  it('gives no room behind a ring or engine block narrower than the bore, not the gap to the case end', () => {
    // 5 mm long with a 28 mm opening, just past the airframe's aft end; the case runs 10 mm out.
    const behind = { length: 0.005, outerRadius: 0.02, position: { method: 'bottom', offset: 0.005 } };
    const ring = { type: 'centeringring', id: 'ret', innerRadius: 0.014, ...behind };
    const block = { type: 'engineblock', id: 'eb', thickness: 0.006, ...behind };
    for (const part of [ring, block]) {
      const tree = rocket([part]);
      tree.components[0]!.children![0]!.children![0]!.motorOverhang = 0.01;
      expect(motorRoom(tree, 'mmt')).toEqual({ lengthM: 0, limitedBy: expect.objectContaining({ id: part.id }) });
      expect(found(tree, spec('H', 0.15))).toEqual([['H', part.id, 0.145]]);
      // With no overhang the case never reaches it.
      expect(motorRoom(rocket([part]), 'mmt')).toEqual({ lengthM: 0.6, limitedBy: null });
    }
    expect(motorRoom(tailed(0.03, 0.01), 'mmt')?.lengthM).toBe(0);
  });

  it("counts a capped shoulder that reaches past the mount's aft end", () => {
    // The mount ends at 550 mm and the case 60 mm past it; the cone's shoulder is capped at 570 mm.
    const shoulder = {
      foreShoulderLength: 0.03,
      foreShoulderRadius: 0.02,
      foreShoulderThickness: 0.002,
      foreShoulderCapped: true,
    };
    const [hit] = blockedMotors(tailed(0.06, 0.019, shoulder, -0.05), flown(spec('H', 0.2)));
    expect(hit?.blocker.id).toBe('tc');
    // The case's front at 410 mm; the cap's aft face at 572 mm.
    expect(hit!.overlapM).toBeCloseTo(0.162, 6);
  });
});

describe('motorRoom with no room', () => {
  it('is exactly 0 when a bulkhead overlaps the seat', () => {
    const atSeat = { type: 'bulkhead', id: 'aft', length: 0.002, position: bottom() };
    expect(motorRoom(rocket([atSeat]), 'mmt')).toEqual(expect.objectContaining({ lengthM: 0 }));
  });
});

describe('a shoulder that plugs into a body-tube mount', () => {
  // Minimum diameter: a 100 mm nose cone whose 50 mm shoulder plugs into the 300 mm body tube that is the mount.
  const minimum = (spacer = 0): RocketTree =>
    ({
      components: [
        node({
          type: 'stage',
          id: 's',
          children: [
            node({
              type: 'nosecone',
              id: 'nose',
              length: 0.1,
              aftRadius: 0.015,
              shoulderLength: 0.05,
              shoulderRadius: 0.0145,
              shoulderThickness: 0.001,
            }),
            ...(spacer
              ? [node({ type: 'bodytube', id: 'spacer', length: spacer, outerRadius: 0.015, thickness: 0.0005 })]
              : []),
            node({ type: 'bodytube', id: 'bt', motorMount: true, length: 0.3, outerRadius: 0.015, thickness: 0.0005 }),
          ],
        }),
      ],
    }) as unknown as RocketTree;
  const load = (m: MotorSpec) => [newFlightConfig({ bt: { spec: m } })];

  it('stops a motor that reaches up into the shoulder, and limits the room to it', () => {
    // The shoulder ends 50 mm into the tube; a 280 mm case reaches 20 mm past the tube's front, 30 mm into it.
    const [hit] = blockedMotors(minimum(), load(spec('J', 0.28)));
    expect(hit?.blocker.id).toBe('nose');
    expect(hit?.overlapM).toBeCloseTo(0.03, 6);
    expect(motorRoom(minimum(), 'bt')?.lengthM).toBeCloseTo(0.25, 6);
    expect(blockedMotors(minimum(), load(spec('I', 0.24)))).toEqual([]);
  });

  it('counts it through a spacer tube shorter than the shoulder', () => {
    // A 20 mm spacer: the shoulder reaches 30 mm into the mount.
    expect(motorRoom(minimum(0.02), 'bt')?.lengthM).toBeCloseTo(0.27, 6);
  });
});
