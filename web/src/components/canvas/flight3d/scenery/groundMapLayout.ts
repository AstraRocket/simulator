import * as THREE from 'three';
import {
  TILE_SIZE,
  TILE_SOURCES,
  metersPerPixel,
  visibleTiles,
  zoomForMetersPerPixel,
  type TileSourceId,
} from '../../../../services/map/slippyMap';
import type { GroundQuad } from './FlightGroundMap';
import { MIN_EXTENT_M } from '../../../../services/flight/groundTrack';
import type { FlightScene } from '../flightScene';

const GROUND_MARGIN = 1.2;

/** Half the side of the ground drawn under a flight, in meters from the pad. */
export function groundRadiusM(scene: FlightScene): number {
  let far = 0;
  for (const p of scene.scenePts) {
    const d = Math.max(Math.abs(p.x), Math.abs(p.z));
    if (d > far) far = d;
  }
  return Math.max(MIN_EXTENT_M, (far / scene.unitsPerMeter) * GROUND_MARGIN);
}

const GROUND_TEX_PX = 512;

// Pixel y grows south while `north` grows north; a sign error still looks like a plausible map.
export function groundMapLayout(
  latitudeDeg: number,
  longitudeDeg: number,
  radiusM: number,
  unitsPerMeter: number,
  source: TileSourceId,
  key?: string,
): { quad: number; refs: GroundQuad[] } {
  const tiles = TILE_SOURCES[source];
  const sideM = radiusM * 2;
  const zoom = zoomForMetersPerPixel(latitudeDeg, sideM / GROUND_TEX_PX, tiles.maxZoom);
  const mpp = metersPerPixel(latitudeDeg, zoom);
  const sidePx = sideM / mpp;
  const half = sidePx / 2;
  return {
    quad: TILE_SIZE * mpp * unitsPerMeter,
    refs: visibleTiles(latitudeDeg, longitudeDeg, zoom, sidePx, sidePx).map((tile) => ({
      ...tile,
      url: tiles.url(tile.z, tile.x, tile.y, key),
      east: (tile.left + TILE_SIZE / 2 - half) * mpp * unitsPerMeter,
      north: (half - (tile.top + TILE_SIZE / 2)) * mpp * unitsPerMeter,
    })),
  };
}

/**
 * Render orders. The ground's layers share one plane, each drawn over the last without testing depth: a gap
 * between them that shows from far off is taller than the rocket up close.
 */
export const GROUND_LAYER = { sky: -5, floor: -4, map: -3, grid: -2, pad: -1.5, rose: -1.25, ring: -1 } as const;

// Lays a quad flat: its +y becomes -z (north).
export const GROUND_ROTATION: [number, number, number] = [-Math.PI / 2, 0, 0];

// flipY must stay true: off, the map mirrors north for south and still looks plausible.
export function configureTileTexture(tex: THREE.Texture): void {
  tex.flipY = true;
}
