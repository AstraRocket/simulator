import type { ComponentNode } from '../engine/openRocketEngine';
import { innerTubeRadius, numOpt } from './nodeProps';
import { axialLength, partLength } from './position.js';
import { kernelDefault } from './kernelDefaults.js';

/** A mass object with no radius flies `MassObject`'s 12.5 mm, whatever the tube around it. */
export function internalExtent(node: ComponentNode, parentRadius: number): { length: number; radius: number } {
  const stated = numOpt(node, 'outerRadius') ?? numOpt(node, 'radius');
  return {
    length: partLength(node),
    radius: stated ?? kernelDefault(node.type, 'radius') ?? parentRadius * 0.7,
  };
}

export function innerTubeExtent(node: ComponentNode): { length: number; radius: number } {
  return { length: axialLength(node), radius: innerTubeRadius(node) };
}

/** Meters, keyed by mount node id. */
export type MotorDims = Record<string, { length: number; diameter: number; label?: string }>;
