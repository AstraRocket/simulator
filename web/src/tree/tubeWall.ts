import type { ComponentNode } from '../engine/types';

// `setThickness` clamps the wall to the outer radius on each of these, so a thicker wall flies as a solid rod.
export const WALL_CLAMPED: ReadonlySet<string> = new Set([
  'bodytube',
  'innertube',
  'tubecoupler',
  'engineblock',
  'launchlug',
  'tubefinset',
]);

/** The least bore radius a typed or imported wall may leave, so a hollow part never becomes a rod. */
export const MIN_BORE_RADIUS = 0.0001;

// Unit round trips: 12.4 mm typed on a 12.5 mm tube arrives a hair over the limit.
const WALL_SLACK = 1e-9;

/** Floored at 0: a tube too thin for the least bore may still be a bare skin. */
export const thickestHollowWall = (radius: number): number => Math.max(0, radius - MIN_BORE_RADIUS);

/** A filled body tube is solid on purpose; its wall is not read. */
export function wallLeavesNoBore(node: ComponentNode, radius: number, wall: number): boolean {
  if (!WALL_CLAMPED.has(node.type) || (node.type === 'bodytube' && node['filled'] === true)) return false;
  return Number.isFinite(radius) && wall > thickestHollowWall(radius) + WALL_SLACK;
}
