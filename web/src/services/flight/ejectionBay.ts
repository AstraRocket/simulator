import type { ComponentNode, RocketTree } from '../../engine/types';
import { tubeRadii } from '../../tree/discGeometry';
import { hasShoulder, shouldersOf } from '../../tree/shapeProfile';
import { axialFrames, type AxialFrame } from '../../tree/axialRebase';
import { lineageOf, walkNodes } from '../../tree/treeWalk';
import { uiToSi } from '../../prefs/units';
import { str } from '../../tree/nodeProps';
import { SHEAR_PIN_TYPE } from '../../engine/appMassTypes';

// Packed recovery gear is not subtracted, matching hobby charge calculators.

export const BLOCKING = new Set(['bulkhead', 'centeringring', 'engineblock', 'tubecoupler', 'innertube']);

/** The airframe parts a recovery device can be packed in, so the parts that can be a bay: a main often rides in the nose. */
export const BAY_PARTS: ReadonlySet<string> = new Set(['bodytube', 'nosecone', 'transition']);

export interface EjectionBay {
  tubeId: string;
  tubeName: string;
  /** Inside diameter, m. */
  boreM: number;
  lengthM: number;
  wholeTube: boolean;
  pins: ShearPins;
}

/** m from the nose tip. */
interface Span {
  start: number;
  end: number;
}

export function ejectionBay(tree: RocketTree, deviceId: string): EjectionBay | null {
  const lineage = lineageOf(tree.components, deviceId);
  const tube = lineage.slice(1).find((n) => BAY_PARTS.has(n.type));
  if (!tube?.id) return null;
  const frames = axialFrames(tree);
  const tubeFrame = frames.get(tube.id);
  const deviceFrame = frames.get(deviceId);
  if (!tubeFrame || !deviceFrame) return null;

  const boreM = 2 * (tubeRadii(tube)?.innerR ?? 0);
  const tubeSpan = spanOf(tubeFrame);
  // The tube's own parent: a stage, or a pod set or booster holding its own chain.
  const holder = lineage[lineage.indexOf(tube) + 1];
  const siblings = holder?.children ?? tree.components;
  const blocks = [...innerBlocks(tube, new Set(lineage), frames), ...shoulderBlocks(siblings, tube, frames)];
  const device = spanOf(deviceFrame);
  const middle = (device.start + device.end) / 2;
  let fore = tubeSpan.start;
  let aft = tubeSpan.end;
  for (const b of blocks) {
    if (b.end <= middle) fore = Math.max(fore, b.end);
    else if (b.start >= middle) aft = Math.min(aft, b.start);
  }
  return {
    tubeId: tube.id,
    tubeName: str(tube, 'name'),
    boreM,
    lengthM: Math.max(0, aft - fore),
    wholeTube: fore === tubeSpan.start && aft === tubeSpan.end,
    pins: shearPinsIn(tube),
  };
}

const spanOf = (f: AxialFrame): Span => ({ start: f.start, end: f.start + f.length });

// `holders` (inner tubes carrying the device) are skipped: they do not wall it off.
function innerBlocks(tube: ComponentNode, holders: Set<ComponentNode>, frames: Map<string, AxialFrame>): Span[] {
  const out: Span[] = [];
  for (const c of walkNodes(tube.children ?? [])) {
    const f = c.id ? frames.get(c.id) : undefined;
    if (f && BLOCKING.has(c.type) && !holders.has(c)) out.push(spanOf(f));
  }
  return out;
}

function shoulderBlocks(siblings: ComponentNode[], tube: ComponentNode, frames: Map<string, AxialFrame>): Span[] {
  const i = siblings.findIndex((n) => n.id === tube.id);
  const out: Span[] = [];
  const before = siblings[i - 1];
  const after = siblings[i + 1];
  const frameOf = (n: ComponentNode | undefined) => (n?.id ? frames.get(n.id) : undefined);
  // A flipped nose cone's shoulder is on its fore end, so it plugs the tube in front of it.
  const b = frameOf(before);
  const intoAft = before && (before.type === 'nosecone' || before.type === 'transition') && shouldersOf(before).aft;
  if (b && intoAft && hasShoulder(intoAft)) {
    out.push({ start: b.start + b.length, end: b.start + b.length + intoAft.length });
  }
  const a = frameOf(after);
  const intoFore = after && (after.type === 'nosecone' || after.type === 'transition') && shouldersOf(after).fore;
  if (a && intoFore && hasShoulder(intoFore)) out.push({ start: a.start - intoFore.length, end: a.start });
  return out;
}

export const PIN_SIZES = ['2-56', '4-40', '6-32'] as const;
export type PinSize = (typeof PIN_SIZES)[number];

const LBF = uiToSi('force', 'lbf', 1);

/** N. */
export const PIN_STRENGTH_N: Readonly<Record<PinSize, number>> = {
  '2-56': 35 * LBF,
  '4-40': 60 * LBF,
  '6-32': 90 * LBF,
};

/** What a bay's pin fields start from when the design has no pins. */
const START_SIZE: PinSize = '2-56';

export const isPinSize = (v: unknown): v is PinSize => (PIN_SIZES as readonly unknown[]).includes(v);

/** m: the screw's major diameter, which is what is drawn. */
export const PIN_DIAMETER_M: Readonly<Record<PinSize, number>> = {
  '2-56': 0.0021844,
  '4-40': 0.0028448,
  '6-32': 0.0035052,
};

/** A mass object of this type is the design's shear pins: nothing is read from a name. */
export const PIN_TYPE = SHEAR_PIN_TYPE;
export const PIN_COUNT_KEY = 'pinCount';
export const PIN_SIZE_KEY = 'pinSize';
/** Per pin, N: a measured or maker's strength, over the size's rated one. */
export const PIN_FORCE_KEY = 'pinForce';
/** m: the circle the pins are spaced around. Absent is the airframe's own outside diameter. */
export const PIN_RING_KEY = 'pinRingDiameter';

export interface ShearPins {
  count: number;
  /** Null when the strength was typed rather than taken from the size. */
  size: PinSize | null;
  /** Per pin, N. */
  forceN: number;
  /** The pin object's name; null with no pin object. */
  from: string | null;
}

export const isShearPins = (n: ComponentNode): boolean =>
  n.type === 'masscomponent' && n['massComponentType'] === PIN_TYPE;

/** The size a pin object is set to: the first size until one is picked. */
export function pinSizeOf(n: ComponentNode): PinSize {
  const size = n[PIN_SIZE_KEY];
  return isPinSize(size) ? size : START_SIZE;
}

/** A pin object is one pin until its count is set. */
export function pinCountOf(n: ComponentNode): number {
  const count = n[PIN_COUNT_KEY];
  return typeof count === 'number' && Number.isFinite(count) && count >= 0 ? Math.round(count) : 1;
}

function pinsOf(n: ComponentNode): ShearPins {
  const size = pinSizeOf(n);
  const typed = n[PIN_FORCE_KEY];
  const measured = typeof typed === 'number' && Number.isFinite(typed) && typed > 0;
  return {
    count: pinCountOf(n),
    size: measured ? null : size,
    forceN: measured ? typed : PIN_STRENGTH_N[size],
    from: str(n, 'name'),
  };
}

function shearPinsIn(tube: ComponentNode): ShearPins {
  for (const c of walkNodes(tube.children ?? [])) if (isShearPins(c)) return pinsOf(c);
  // No pin object is no pins: none are assumed. The size is only what the bay's pin fields start from.
  return { count: 0, size: START_SIZE, forceN: PIN_STRENGTH_N[START_SIZE], from: null };
}

/** Whether a part is a pin object with pins in it. */
export const holdsShearPins = (n: ComponentNode): boolean => isShearPins(n) && pinCountOf(n) > 0;

/** m: the ring a pin object's pins sit on. Typed, or the outside of the airframe part around it; 0 with neither. */
export function pinRingDiameter(tree: RocketTree, node: ComponentNode): number {
  const airframe = node.id ? lineageOf(tree.components, node.id).find((n) => BAY_PARTS.has(n.type)) : undefined;
  return pinRingIn(node, airframe);
}

/** m: as `pinRingDiameter`, for a caller that already holds the airframe part around the pin object. */
export function pinRingIn(node: ComponentNode, airframe: ComponentNode | undefined): number {
  const typed = node[PIN_RING_KEY];
  if (typeof typed === 'number' && Number.isFinite(typed) && typed > 0) return typed;
  return airframe ? 2 * (tubeRadii(airframe)?.outerR ?? 0) : 0;
}
