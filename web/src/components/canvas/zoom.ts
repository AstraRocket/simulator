/** Scale `k` about the origin, then translate (viewBox units). */
export interface ZoomState {
  k: number;
  x: number;
  y: number;
}

export const ZOOM_IDENTITY: ZoomState = { k: 1, x: 0, y: 0 };

export const isZoomIdentity = (z: ZoomState): boolean => z.k === 1 && z.x === 0 && z.y === 0;

/** Returns the same object on no change so a setter can bail. */
export function zoomAbout(z: ZoomState, px: number, py: number, k: number): ZoomState {
  if (k === z.k) return z;
  if (k === 1) return ZOOM_IDENTITY;
  const mx = (px - z.x) / z.k;
  const my = (py - z.y) / z.k;
  return { k, x: px - mx * k, y: py - my * k };
}

export const MAX_ZOOM = 12;

export const WHEEL_ZOOM_FACTOR = 1.2;

export function zoomStep(z: ZoomState, px: number, py: number, f: number, max: number): ZoomState {
  return zoomAbout(z, px, py, Math.min(max, Math.max(1, z.k * f)));
}
