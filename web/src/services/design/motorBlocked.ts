import type { ComponentNode, RocketTree } from '../../engine/types';
import type { FlightConfig } from '../flight/flightConfigs';
import { axialFrames } from '../../tree/axialRebase';
import { innerTubeRadius, num } from '../../tree/nodeProps';
import { placementOffsets } from '../../tree/placement';
import { motorSeatStart } from '../../tree/position';
import { KERNEL_DEFAULTS } from '../../tree/kernelDefaults';
import { hasShoulder, shouldersOf, stationRadius, type Shoulder } from '../../tree/shapeProfile';
import { COMPONENT_DEFAULTS } from '../../tree/componentDefaults';
import { plateOuter, statedOrRingBore, tubeRadii } from '../../tree/discGeometry';
import { findMounts } from '../../tree/findParts';
import { collectNodes } from '../../tree/treeWalk';

// A touch, not a blockage: a motor seated flush against an engine block is the block doing its job, and catalog
// lengths and file positions round to a fraction of a millimeter.
const TOUCH_M = 1e-3;
// Across the motor, far finer: an engine block's lip is a millimeter or two, and must still stop an 18 mm motor.
const RADIAL_TOUCH_M = 1e-4;

export interface BlockedMotor {
  /** The mount. */
  node: ComponentNode;
  designation: string;
  /** What the motor runs into. */
  blocker: ComponentNode;
  /** How far into it the motor's forward end reaches, meters: how much too long it is to load. */
  overlapM: number;
  /** It stands behind the mount's aft end, around the part of the case that overhangs the mount. */
  behind: boolean;
}

interface Center {
  y: number;
  z: number;
}

/** A solid in the airframe a motor cannot pass: an annulus from `innerR` to `outerR`, over `[start, end]`. */
interface Obstacle {
  node: ComponentNode;
  start: number;
  end: number;
  innerR: number;
  outerR: number;
  centers: Center[];
  /** Inside a mount: centered on each motor there. */
  inMount: string | null;
  /**
   * Not checked alongside the mount: where the mount runs, it already passes it, the motor inside. Ahead of the
   * mount and behind its aft end, around a case that overhangs it, it counts.
   */
  aheadOnly?: boolean;
  parent: string | null;
  /** The pod or side booster it rides in, whose own axis its radial place is measured from; null for the main airframe. */
  pod: string | null;
}

/** Where each copy sits in its parent's cross-section: an inner tube's cluster, or any other ring's radial place. */
const centersOf = (n: ComponentNode): Center[] => placementOffsets(n, innerTubeRadius(n));

/** Parts a motor cannot pass. Recovery gear, wadding and mass objects pack around a motor, so are not among them. */
function obstacle(
  n: ComponentNode,
  parent: ComponentNode | null,
  frame: { start: number; length: number },
  parentStart: number,
): Omit<Obstacle, 'inMount' | 'parent' | 'pod' | 'aheadOnly'> | null {
  const span = { start: frame.start, end: frame.start + frame.length };
  const enclosing = parent ? tubeRadii(parent) : null;
  switch (n.type) {
    case 'bulkhead':
      return { node: n, ...span, innerR: 0, outerR: plateOuter(n, enclosing), centers: centersOf(n) };
    case 'engineblock': {
      const outerR = plateOuter(n, enclosing);
      const wall = num(n, 'thickness', KERNEL_DEFAULTS.engineblock.thickness);
      return { node: n, ...span, innerR: outerR - wall, outerR, centers: centersOf(n) };
    }
    case 'centeringring': {
      const outerR = plateOuter(n, enclosing);
      return {
        node: n,
        ...span,
        innerR: statedOrRingBore(n, parent, outerR, parentStart),
        outerR,
        centers: centersOf(n),
      };
    }
    case 'tubecoupler':
    case 'innertube': {
      const r = tubeRadii(n);
      return r ? { node: n, ...span, innerR: r.innerR, outerR: r.outerR, centers: centersOf(n) } : null;
    }
    default:
      return null;
  }
}

const isPod = (n: ComponentNode) => n.type === 'podset' || n.type === 'parallelstage';

/** A transition's or nose cone's shoulders: each a short tube into the next part, and a capped one a bulkhead at its end. */
function shoulderObstacles(n: ComponentNode, frame: { start: number; length: number }) {
  const out: Omit<Obstacle, 'inMount' | 'parent' | 'pod'>[] = [];
  const { fore, aft } = shouldersOf(n);
  const end = frame.start + frame.length;
  const add = (s: Shoulder, start: number, stop: number, capAtStart: boolean) => {
    if (!hasShoulder(s)) return;
    const centers = [{ y: 0, z: 0 }];
    const wall = s.thickness;
    out.push({ node: n, start, end: stop, innerR: s.radius - wall, outerR: s.radius, centers, aheadOnly: true });
    if (s.capped && wall > 0) {
      const [a, b] = capAtStart ? [start, start + wall] : [stop - wall, stop];
      out.push({ node: n, start: a, end: b, innerR: 0, outerR: s.radius, centers, aheadOnly: true });
    }
  };
  add(fore, frame.start - fore.length, frame.start, true);
  add(aft, end, end + aft.length, false);
  return out;
}

/** A transition or nose cone's shell, which narrows: its inner radius at a rocket station. */
interface Shell {
  node: ComponentNode;
  start: number;
  end: number;
  pod: string | null;
  innerAt: (x: number) => number;
}

function shellOf(n: ComponentNode, frame: { start: number; length: number }, pod: string | null): Shell | null {
  if (n.type !== 'nosecone' && n.type !== 'transition') return null;
  const solid = n['filled'] === true;
  const wall = num(n, 'thickness', COMPONENT_DEFAULTS[n.type].thickness);
  return {
    node: n,
    start: frame.start,
    end: frame.start + frame.length,
    pod,
    innerAt: (x) => (solid ? 0 : Math.max(0, stationRadius(n, x - frame.start) - wall)),
  };
}

// Stations a shell is read at across the stretch a motor would pass: a hundredth of it, finer than any taper.
const SHELL_STEPS = 100;

/** How far a motor's front reaches past the aft-most station of the shell too narrow for it; null when none is. */
function shellOverlap(shell: Shell, from: number, to: number, need: number): number | null {
  const lo = Math.max(from, shell.start);
  const hi = Math.min(to, shell.end);
  if (hi <= lo + TOUCH_M) return null;
  const narrow = (x: number) => shell.innerAt(x) < need - RADIAL_TOUCH_M;
  for (let i = SHELL_STEPS; i >= 0; i--) {
    const x = lo + ((hi - lo) * i) / SHELL_STEPS;
    if (!narrow(x)) continue;
    if (i === SHELL_STEPS) return x - from;
    // Bisected to where it turns narrow, so the answer does not hang on which stretch was sampled: `motorRoom` reads
    // the whole frame and `blockedMotors` one motor, and a motor exactly the room long must pass both.
    let [n, w] = [x, lo + ((hi - lo) * (i + 1)) / SHELL_STEPS];
    while (w - n > BISECT_M) {
      const mid = (n + w) / 2;
      if (narrow(mid)) n = mid;
      else w = mid;
    }
    return n - from;
  }
  return null;
}

// Where a shell turns too narrow, found to a hundredth of a millimeter.
const BISECT_M = 1e-5;
function obstacles(
  tree: RocketTree,
  frames: ReturnType<typeof axialFrames>,
  mountIds: Set<string>,
  pods: Map<string, string | null>,
): Obstacle[] {
  const out: Obstacle[] = [];
  const visit = (n: ComponentNode, parent: ComponentNode | null) => {
    const frame = n.id ? frames.get(n.id) : undefined;
    const parentStart = (parent?.id ? frames.get(parent.id)?.start : undefined) ?? 0;
    const o = frame ? obstacle(n, parent, frame, parentStart) : null;
    if (o) {
      out.push({
        ...o,
        inMount: parent?.id && mountIds.has(parent.id) ? parent.id : null,
        parent: parent?.id ?? null,
        pod: n.id ? (pods.get(n.id) ?? null) : null,
      });
    }
    if (frame && (n.type === 'nosecone' || n.type === 'transition')) {
      for (const s of shoulderObstacles(n, frame)) {
        out.push({ ...s, inMount: null, parent: parent?.id ?? null, pod: n.id ? (pods.get(n.id) ?? null) : null });
      }
    }
    for (const c of n.children ?? []) visit(c, n);
  };
  for (const n of tree.components) visit(n, null);
  return out;
}

/** Each part's parent, by id. */
function parentsOf(tree: RocketTree): Map<string, string | null> {
  const out = new Map<string, string | null>();
  const visit = (n: ComponentNode, parent: string | null) => {
    if (n.id) out.set(n.id, parent);
    for (const c of n.children ?? []) visit(c, n.id ?? null);
  };
  for (const n of tree.components) visit(n, null);
  return out;
}

/** Each part's pod or side booster, by id: the nearest one it sits in, or null in the main airframe. */
function podsOf(tree: RocketTree): Map<string, string | null> {
  const out = new Map<string, string | null>();
  const visit = (n: ComponentNode, pod: string | null) => {
    const own = isPod(n) && n.id ? n.id : pod;
    if (n.id) out.set(n.id, own);
    for (const c of n.children ?? []) visit(c, own);
  };
  for (const n of tree.components) visit(n, null);
  return out;
}

/**
 * Whether a motor of radius `r` centered at `m` crosses the annulus around `c`. A ring whose bore is as wide as it is
 * (an automatic ring in a filled tube, whose outer radius is 0) has no material: `RadiusRingComponent.getThickness`.
 */
function crosses(m: Center, r: number, c: Center, o: Obstacle): boolean {
  if (!(o.outerR > o.innerR)) return false;
  const d = Math.hypot(m.y - c.y, m.z - c.z);
  return d - r < o.outerR - RADIAL_TOUCH_M && d + r > o.innerR + RADIAL_TOUCH_M;
}

/** A mount as the check reads it: where it runs, the motor seats it holds, and the frame it sits in. */
interface Seat {
  mount: ComponentNode;
  start: number;
  end: number;
  seats: Center[];
  pod: string | null;
  parent: string | null;
}

/** A motor's stretch, its fore end to its aft, and its radius. */
interface Stretch {
  fore: number;
  aft: number;
  r: number;
}

type Worst = { blocker: ComponentNode; overlapM: number } | null;

const deeper = (worst: Worst, blocker: ComponentNode, overlapM: number): Worst =>
  !worst || overlapM > worst.overlapM ? { blocker, overlapM } : worst;

/**
 * A shoulder from the part ahead of a body-tube mount, directly or through a spacer tube, that reaches into the
 * mount's own bore: the motor shares that bore with it, so the shoulder stops the motor wherever it ends.
 */
const plugsInto = (o: Obstacle, s: Seat): boolean =>
  s.mount.type === 'bodytube' && o.parent === s.parent && o.start <= s.start + TOUCH_M && o.end > s.start + TOUCH_M;

/** How far the motor's front reaches into `o`; null when `o` is not in its way. */
function obstacleOverlap(o: Obstacle, s: Seat, m: Stretch): number | null {
  if (o.node === s.mount || o.end <= m.fore + TOUCH_M || o.start >= m.aft - TOUCH_M) return null;
  // Inside another mount, or off in another pod's frame: not in this motor's way.
  if ((o.inMount && o.inMount !== s.mount.id) || o.pod !== s.pod) return null;
  // A ring this mount passes through has a hole for it, wherever the cluster puts it.
  if (o.node.type === 'centeringring' && o.parent === s.parent && o.start < s.end && o.end > s.start) return null;
  const axis = { y: 0, z: 0 };
  const hit =
    o.inMount === s.mount.id
      ? crosses(axis, m.r, axis, o)
      : s.seats.some((at) => o.centers.some((c) => crosses(at, m.r, c, o)));
  if (!hit) return null;
  // A shoulder alongside the mount is passed inside the mount, so only what lies ahead of it counts, unless the
  // shoulder reaches past the mount's aft end into a case that overhangs it, or plugs into the mount itself.
  const reach =
    !o.aheadOnly || (o.end > s.end + TOUCH_M && m.aft > s.end + TOUCH_M) || plugsInto(o, s)
      ? o.end
      : Math.min(o.end, s.start);
  return reach > m.fore + TOUCH_M ? reach - m.fore : null;
}

function worstFor(s: Seat, m: Stretch, all: readonly Obstacle[], shells: readonly Shell[]): Worst {
  let worst: Worst = null;
  for (const o of all) {
    const overlapM = obstacleOverlap(o, s, m);
    if (overlapM !== null) worst = deeper(worst, o.node, overlapM);
  }
  // A shell narrowing ahead of the mount, or behind it around a case that overhangs it, such as a tail cone: inside
  // the mount, the mount is the passage.
  const behind = Math.max(m.fore, s.end);
  for (const shell of shells) {
    if (shell.pod !== s.pod) continue;
    for (const at of s.seats) {
      const need = Math.hypot(at.y, at.z) + m.r;
      const aft = shellOverlap(shell, behind, m.aft, need);
      const overlapM =
        aft !== null ? aft + behind - m.fore : shellOverlap(shell, m.fore, Math.min(m.aft, s.start), need);
      if (overlapM !== null && overlapM > TOUCH_M) worst = deeper(worst, shell.node, overlapM);
    }
  }
  return worst;
}

/** The obstacles, shells and mount seats of a design, read once for every motor checked against them. */
function airframe(tree: RocketTree) {
  const mounts = findMounts(tree);
  const frames = axialFrames(tree);
  const pods = podsOf(tree);
  const parents = parentsOf(tree);
  const all = mounts.length ? obstacles(tree, frames, new Set(mounts.map((m) => m.id as string)), pods) : [];
  const shells = mounts.length
    ? collectNodes(tree.components, (n) => !!n.id).flatMap((n) => {
        const frame = frames.get(n.id as string);
        const shell = frame ? shellOf(n, frame, pods.get(n.id as string) ?? null) : null;
        return shell ? [shell] : [];
      })
    : [];
  const seatOf = (mount: ComponentNode): (Seat & { length: number }) | null => {
    const id = mount.id as string;
    const frame = frames.get(id);
    if (!frame) return null;
    return {
      mount,
      start: frame.start,
      end: frame.start + frame.length,
      length: frame.length,
      seats: centersOf(mount),
      pod: pods.get(id) ?? null,
      parent: parents.get(id) ?? null,
    };
  };
  return { mounts, frames, all, shells, seatOf };
}

/**
 * Motors loaded in any configuration that run into something solid ahead of their seat (a bulkhead, an engine
 * block, a ring, coupler or tube narrower than they are, a transition or nose cone narrowing ahead, or its
 * shoulder), or behind the mount around a case that overhangs it (a tail cone narrowing below the case), so could
 * not be slid home in the real rocket. A motor merely longer than its mount, with open airframe ahead, is fine. The
 * engine flies them anyway, so this is a build check, not a flight one. Each mount and motor is listed once, against
 * what it reaches deepest into.
 */
export function blockedMotors(tree: RocketTree, configs: readonly FlightConfig[]): BlockedMotor[] {
  const { mounts, all, shells, seatOf } = airframe(tree);
  const out: BlockedMotor[] = [];
  for (const mount of mounts) {
    const id = mount.id as string;
    const seat = seatOf(mount);
    if (!seat) continue;
    const frame = { start: seat.start, length: seat.length };
    const seen = new Set<string>();
    for (const config of configs) {
      const spec = config.motors[id]?.spec;
      if (!spec?.designation || !(spec.length > 0) || !(spec.diameter > 0) || seen.has(spec.designation)) continue;
      seen.add(spec.designation);
      const fore = motorSeatStart(mount, frame.start, frame.length, spec.length);
      const worst = worstFor(seat, { fore, aft: fore + spec.length, r: spec.diameter / 2 }, all, shells);
      if (worst) {
        const behind = fore + worst.overlapM > seat.end + TOUCH_M;
        out.push({ node: mount, designation: spec.designation, ...worst, behind });
      }
    }
  }
  return out;
}

export interface MotorRoom {
  /** The longest motor as wide as the mount's bore that slides home, meters, with the mount's overhang. */
  lengthM: number;
  /** What stops it; null when nothing does and the room runs to the front of the stage, pod or booster. */
  limitedBy: ComponentNode | null;
}

/**
 * How long a motor this mount has room for: from where a motor's aft end seats (the mount's aft end, moved by its
 * overhang) forward to the first thing {@link blockedMotors} would say a motor as wide as the bore runs into. The mount
 * tube itself is no limit, as motors often run past it; with nothing in the way the room runs to the front of the
 * mount's stage, pod or side booster, as a motor never crosses into the next. An estimate: it knows nothing of parts
 * not modeled, such as wadding or an unmodeled electronics bay. Null for a mount with no bore or no place.
 */
export function motorRoom(tree: RocketTree, mountId: string): MotorRoom | null {
  return roomIn(tree, airframe(tree), mountId);
}

/** Every mount's room, by id, read from one pass over the airframe. */
export function motorRooms(tree: RocketTree): Map<string, MotorRoom> {
  const frame = airframe(tree);
  const out = new Map<string, MotorRoom>();
  for (const m of frame.mounts) {
    const room = roomIn(tree, frame, m.id as string);
    if (room) out.set(m.id as string, room);
  }
  return out;
}

function roomIn(
  tree: RocketTree,
  { mounts, frames, all, shells, seatOf }: ReturnType<typeof airframe>,
  mountId: string,
) {
  const mount = mounts.find((m) => m.id === mountId);
  const seat = mount ? seatOf(mount) : null;
  const bore = mount ? tubeRadii(mount) : null;
  if (!mount || !seat || !bore || !(bore.innerR > 0)) return null;
  const front = enclosingFront(tree, mountId, frames);
  const aft = seat.end + num(mount, 'motorOverhang', 0);
  // A motor as long as the stretch to the front of its frame: whatever it reaches deepest into is the nearest stop.
  const worst = worstFor(seat, { fore: front, aft, r: bore.innerR }, all, shells);
  const stop = worst ? front + worst.overlapM : front;
  // Stopped behind the mount, around the overhang: every motor seats its aft end there, so none loads whatever its
  // length, and the gap from the part to the seat is not room. Under a touch is no room at all either, not a rounding
  // remainder the picker would read as a limit of 0 mm.
  const length = stop > seat.end + TOUCH_M ? 0 : aft - stop;
  const room: MotorRoom = { lengthM: length > TOUCH_M ? length : 0, limitedBy: worst?.blocker ?? null };
  return room;
}

/** The fore end of the nearest stage, pod or side booster holding the part, from `axialFrames`. */
function enclosingFront(tree: RocketTree, id: string, frames: ReturnType<typeof axialFrames>): number {
  let front = 0;
  const visit = (n: ComponentNode, holder: number): boolean => {
    const own = n.type === 'stage' || isPod(n) ? (frames.get(n.id as string)?.start ?? holder) : holder;
    if (n.id === id) {
      front = own;
      return true;
    }
    return (n.children ?? []).some((c) => visit(c, own));
  };
  tree.components.some((n) => visit(n, 0));
  return front;
}
