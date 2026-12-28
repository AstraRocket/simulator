import type { ComponentNode, RocketTree } from '../../engine/types';
import { axialFrames, type AxialFrame } from '../../tree/axialRebase';
import { innerTubeRadius, num } from '../../tree/nodeProps';
import { placementOffsets } from '../../tree/placement';
import { COMPONENT_DEFAULTS } from '../../tree/componentDefaults';
import { hasShoulder, shouldersOf, stationRadius } from '../../tree/shapeProfile';
import { plateOuter, tubeRadii } from '../../tree/discGeometry';
import { isLeftOut } from './engineTree';

// Along the rocket: catalog lengths and file positions round to a fraction of a millimeter, so a touch is not a misfit.
const TOUCH_M = 1e-3;
// Across it: a packed chute is soft, and a catalog's packed diameter is a nominal figure.
const RADIAL_TOUCH_M = 5e-4;
// Stations a nose cone's or transition's bore is read at across a chute inside it.
const SHELL_STEPS = 50;

export type BayMisfit =
  /** Packed wider than the bore around it; `boreM` is that bore's diameter, or the room left beside an off-axis chute. */
  | { kind: 'wide'; node: ComponentNode; parent: ComponentNode; diameterM: number; boreM: number }
  /** Runs `overM` past the fore or aft end of the part it is in, shoulders included. */
  | { kind: 'past'; node: ComponentNode; parent: ComponentNode; overM: number }
  /** Runs into a bulkhead, a capped shoulder's end or a motor mount; `overlapM` is the least move that clears it. */
  | { kind: 'overlap'; node: ComponentNode; blocker: ComponentNode; overlapM: number };

interface Center {
  y: number;
  z: number;
}

/** A solid part a packed chute cannot share space with: a disc of `outerR` around each center, over `[start, end]`. */
interface Hard {
  node: ComponentNode;
  start: number;
  end: number;
  outerR: number;
  centers: Center[];
  pod: string | null;
}

interface Packed {
  node: ComponentNode;
  parent: ComponentNode;
  frame: AxialFrame;
  parentFrame: AxialFrame;
  r: number;
  center: Center;
  pod: string | null;
  ancestors: Set<string>;
}

const isPod = (n: ComponentNode) => n.type === 'podset' || n.type === 'parallelstage';
const isPacked = (n: ComponentNode) => n.type === 'parachute' || n.type === 'streamer';
/** The parts a chute is packed in; one set straight in a stage or pod has no bay to check. */
const BAY_TYPES: ReadonlySet<string> = new Set(['bodytube', 'innertube', 'tubecoupler', 'nosecone', 'transition']);

/** The solid parts `n` puts in the airframe: a bulkhead, a motor mount, or a capped shoulder's end disc. */
function hardParts(n: ComponentNode, parent: ComponentNode | null, frame: AxialFrame, pod: string | null): Hard[] {
  const span = { start: frame.start, end: frame.start + frame.length };
  if (n.type === 'bulkhead') {
    const outerR = plateOuter(n, parent ? tubeRadii(parent) : null);
    return [{ node: n, ...span, outerR, centers: placementOffsets(n, innerTubeRadius(n)), pod }];
  }
  // A motor mount inside the airframe; a body tube that is its own mount is the airframe itself.
  if (n.motorMount === true && n.type !== 'bodytube') {
    const outerR = tubeRadii(n)?.outerR ?? 0;
    return [{ node: n, ...span, outerR, centers: placementOffsets(n, innerTubeRadius(n)), pod }];
  }
  if (n.type !== 'nosecone' && n.type !== 'transition') return [];
  // A capped shoulder ends in a solid disc as thick as its wall.
  const { fore, aft } = shouldersOf(n);
  const centers = [{ y: 0, z: 0 }];
  const out: Hard[] = [];
  if (hasShoulder(fore) && fore.capped && fore.thickness > 0) {
    const start = span.start - fore.length;
    out.push({ node: n, start, end: start + fore.thickness, outerR: fore.radius, centers, pod });
  }
  if (hasShoulder(aft) && aft.capped && aft.thickness > 0) {
    const stop = span.end + aft.length;
    out.push({ node: n, start: stop - aft.thickness, end: stop, outerR: aft.radius, centers, pod });
  }
  return out;
}

/** The parachutes and streamers, and the hard parts, of every part the engine flies. */
function collect(tree: RocketTree, frames: Map<string, AxialFrame>) {
  const packed: Packed[] = [];
  const hard: Hard[] = [];
  const visit = (n: ComponentNode, parent: ComponentNode | null, pod: string | null, above: string[]) => {
    if (isLeftOut(n)) return;
    const frame = n.id ? frames.get(n.id) : undefined;
    const parentFrame = parent?.id ? frames.get(parent.id) : undefined;
    const ancestors = new Set(above);
    if (frame && parent && parentFrame && isPacked(n) && BAY_TYPES.has(parent.type)) {
      const [center = { y: 0, z: 0 }] = placementOffsets(n, 0);
      const r = num(n, 'radius', COMPONENT_DEFAULTS.recovery.packedRadius);
      packed.push({ node: n, parent, frame, parentFrame, r, center, pod, ancestors });
    }
    if (frame) hard.push(...hardParts(n, parent, frame, pod));
    const nextPod = isPod(n) && n.id ? n.id : pod;
    const nextAbove = n.id ? [...above, n.id] : above;
    for (const c of n.children ?? []) visit(c, n, nextPod, nextAbove);
  };
  for (const n of tree.components) visit(n, null, null, []);
  return { packed, hard };
}

/** Where the part a chute is in holds it: its own length, and a nose cone's or transition's shoulders. */
function heldSpan(parent: ComponentNode, f: AxialFrame): { start: number; end: number } {
  if (parent.type !== 'nosecone' && parent.type !== 'transition') return { start: f.start, end: f.start + f.length };
  const { fore, aft } = shouldersOf(parent);
  return {
    start: f.start - (hasShoulder(fore) ? fore.length : 0),
    end: f.start + f.length + (hasShoulder(aft) ? aft.length : 0),
  };
}

/** The narrowest bore the chute meets inside its parent, as a radius; null where the part has none to read. */
function boreAround(p: Packed): number | null {
  // Shells first: `tubeRadii` answers a nose cone with its base's bore, wider than anywhere ahead of it.
  if (p.parent.type !== 'nosecone' && p.parent.type !== 'transition') return tubeRadii(p.parent)?.innerR ?? null;
  const solid = p.parent['filled'] === true;
  const wall = num(p.parent, 'thickness', COMPONENT_DEFAULTS[p.parent.type].thickness);
  const { fore, aft } = shouldersOf(p.parent);
  const shellStart = p.parentFrame.start;
  const shellEnd = shellStart + p.parentFrame.length;
  const from = p.frame.start;
  const to = p.frame.start + p.frame.length;
  let bore = Infinity;
  for (let i = 0; i <= SHELL_STEPS; i++) {
    const x = from + ((to - from) * i) / SHELL_STEPS;
    if (x < shellStart) {
      if (hasShoulder(fore)) bore = Math.min(bore, fore.radius - fore.thickness);
    } else if (x > shellEnd) {
      if (hasShoulder(aft)) bore = Math.min(bore, aft.radius - aft.thickness);
    } else {
      bore = Math.min(bore, solid ? 0 : Math.max(0, stationRadius(p.parent, x - shellStart) - wall));
    }
  }
  return Number.isFinite(bore) ? bore : null;
}

/**
 * How far the chute would have to move, fore or aft, to clear `h`, when they share length and cross in section;
 * null when they do not. A chute that reaches 10 mm past a bulkhead's face is 10 mm too far, however thin the disc.
 */
function overlapWith(p: Packed, h: Hard): number | null {
  if (h.pod !== p.pod || (h.node.id && p.ancestors.has(h.node.id)) || !(h.outerR > 0)) return null;
  const end = p.frame.start + p.frame.length;
  const shared = Math.min(end, h.end) - Math.max(p.frame.start, h.start);
  if (shared <= TOUCH_M) return null;
  const move = Math.min(end - h.start, h.end - p.frame.start);
  const crosses = h.centers.some(
    (c) => Math.hypot(p.center.y - c.y, p.center.z - c.z) < p.r + h.outerR - RADIAL_TOUCH_M,
  );
  return crosses ? move : null;
}

/**
 * Parachutes and streamers whose packed size does not fit where the design puts them: wider than the bore around
 * them, running past the end of the part they are in, or sharing space with a bulkhead, a capped shoulder's end or
 * a motor mount. Softer parts (shock cords, other chutes, mass objects) are left out: designs often stack them at
 * one spot without placing them. A chute with an automatic packed diameter takes the bore and keeps its volume, as
 * desktop's `MassObject` does, so its length is what can run over. The engine flies them anyway: a build check.
 */
export function bayMisfits(tree: RocketTree): BayMisfit[] {
  const frames = axialFrames(tree);
  const { packed, hard } = collect(tree, frames);
  const out: BayMisfit[] = [];
  for (const p of packed) {
    const bore = boreAround(p);
    const offAxis = Math.hypot(p.center.y, p.center.z);
    if (bore !== null && offAxis + p.r > bore + RADIAL_TOUCH_M) {
      out.push({
        kind: 'wide',
        node: p.node,
        parent: p.parent,
        diameterM: 2 * p.r,
        boreM: 2 * Math.max(0, bore - offAxis),
      });
    }
    const span = heldSpan(p.parent, p.parentFrame);
    const overM = Math.max(span.start - p.frame.start, p.frame.start + p.frame.length - span.end);
    if (overM > TOUCH_M) out.push({ kind: 'past', node: p.node, parent: p.parent, overM });
    let worst: { blocker: ComponentNode; overlapM: number } | null = null;
    for (const h of hard) {
      const overlapM = overlapWith(p, h);
      if (overlapM !== null && (!worst || overlapM > worst.overlapM)) worst = { blocker: h.node, overlapM };
    }
    if (worst) out.push({ kind: 'overlap', node: p.node, ...worst });
  }
  return out;
}
