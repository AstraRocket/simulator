import type { HazardMap } from '../../../services/altimeterCloud/landingHazards';
import type { GroundPoint } from '../../../services/flight/groundTrack';
import { HAZARD_COLORS } from './hazardStyle';

/** The hazards over a square of ground, north up, `pixels` a side; null where there is no canvas to paint on. */
export function paintHazards(
  map: HazardMap,
  center: GroundPoint,
  halfM: number,
  pixels: number,
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = pixels;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const step = (2 * halfM) / pixels;
  for (let y = 0; y < pixels; y++) {
    for (let x = 0; x < pixels; x++) {
      const kind = map.at({
        east: center.east - halfM + (x + 0.5) * step,
        north: center.north + halfM - (y + 0.5) * step,
      })?.[0];
      if (!kind) continue;
      ctx.fillStyle = HAZARD_COLORS[kind];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}
