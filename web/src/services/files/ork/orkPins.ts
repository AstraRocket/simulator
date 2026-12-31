import type { ComponentNode } from '../../../engine/types';
import {
  isPinSize,
  isShearPins,
  PIN_COUNT_KEY,
  PIN_FORCE_KEY,
  PIN_RING_KEY,
  PIN_SIZE_KEY,
  PIN_TYPE,
  pinCountOf,
  pinSizeOf,
} from '../../flight/ejectionBay';
import { SHEAR_PINS_TAG } from './appTags';
import { childEl, childText, leaf, type XmlLine } from './xmlLines';

export const PLAIN_MASS_TYPE = 'masscomponent';

const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * A shear pin object's own fields, inside its `<masscomponent>`:
 *
 *   <shearpins>
 *     <count>3</count> <size>2-56</size> <strength>(N per pin)</strength> <ringdiameter>(m)</ringdiameter>
 *   </shearpins>
 *
 * `<strength>` and `<ringdiameter>` are left out when not typed. Desktop OpenRocket skips the element and reads the
 * part as the plain mass component its `<masscomponenttype>` names.
 */
export function shearPinsXml(node: ComponentNode): XmlLine[] {
  if (!isShearPins(node)) return [];
  const force = node[PIN_FORCE_KEY];
  const ring = node[PIN_RING_KEY];
  return [
    [0, `<${SHEAR_PINS_TAG}>`],
    leaf(1, 'count', String(pinCountOf(node))),
    leaf(1, 'size', pinSizeOf(node)),
    ...(positive(force) ? [leaf(1, 'strength', String(force))] : []),
    ...(positive(ring) ? [leaf(1, 'ringdiameter', String(ring))] : []),
    [0, `</${SHEAR_PINS_TAG}>`],
  ];
}

/** The tag alone makes the part a pin object: its `<masscomponenttype>` is a plain mass component's. */
export function readShearPins(el: Element, node: ComponentNode): void {
  const pins = childEl(el, SHEAR_PINS_TAG);
  if (!pins) return;
  node['massComponentType'] = PIN_TYPE;
  const count = Number(childText(pins, 'count')?.trim());
  if (Number.isInteger(count) && count >= 0) node[PIN_COUNT_KEY] = count;
  const size = childText(pins, 'size')?.trim();
  if (isPinSize(size)) node[PIN_SIZE_KEY] = size;
  const force = Number(childText(pins, 'strength')?.trim());
  if (positive(force)) node[PIN_FORCE_KEY] = force;
  const ring = Number(childText(pins, 'ringdiameter')?.trim());
  if (positive(ring)) node[PIN_RING_KEY] = ring;
}
