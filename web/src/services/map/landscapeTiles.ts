import { latToTileY, lonToTileX, metersPerPixel, TILE_SIZE, wrapTileX, zoomForMetersPerPixel } from './slippyMap';

/** One square of a wide map around the pad: its middle in meters east and north of it, and its side. */
export interface LandscapeTile {
  key: string;
  z: number;
  x: number;
  y: number;
  east: number;
  north: number;
  sizeM: number;
}

const BASE_PX = 2048;
// One past this, Esri has only a "not yet available" picture for much of the world's open country.
const FINEST_ZOOM = 17;
const MAX_SPLITS = 3;
// A tile this close to the pad, in its own sides, is drawn as four finer ones.
const SPLIT_WITHIN = 0.6;

/** Tiles covering a square around the pad with no overlap, finer toward it: a whole map at the pad's detail is thousands. */
export function landscapeTiles(
  latDeg: number,
  lonDeg: number,
  halfWidthM: number,
  maxZoom = FINEST_ZOOM,
): LandscapeTile[] {
  const finest = Math.min(maxZoom, FINEST_ZOOM);
  const base = zoomForMetersPerPixel(latDeg, (halfWidthM * 2) / BASE_PX, finest);
  const out: LandscapeTile[] = [];
  const add = (z: number, tx: number, ty: number) => {
    const n = 2 ** z;
    if (ty < 0 || ty >= n) return;
    const sizeM = TILE_SIZE * metersPerPixel(latDeg, z);
    const east = (tx + 0.5 - lonToTileX(lonDeg, z)) * sizeM;
    const north = (latToTileY(latDeg, z) - ty - 0.5) * sizeM;
    const away = Math.max(Math.abs(east), Math.abs(north)) - sizeM / 2;
    if (away >= halfWidthM) return;
    if (z < Math.min(finest, base + MAX_SPLITS) && away < sizeM * SPLIT_WITHIN) {
      for (const i of [0, 1]) for (const j of [0, 1]) add(z + 1, tx * 2 + i, ty * 2 + j);
      return;
    }
    out.push({ key: `${z}/${tx}/${ty}`, z, x: wrapTileX(tx, z), y: ty, east, north, sizeM });
  };
  const reach = Math.ceil(halfWidthM / (TILE_SIZE * metersPerPixel(latDeg, base))) + 1;
  const cx = Math.floor(lonToTileX(lonDeg, base));
  const cy = Math.floor(latToTileY(latDeg, base));
  for (let ty = cy - reach; ty <= cy + reach; ty++) {
    for (let tx = cx - reach; tx <= cx + reach; tx++) add(base, tx, ty);
  }
  return out;
}
