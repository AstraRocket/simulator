import * as THREE from 'three';
import type { WindVector } from '../../../../services/flight/windLevels';

/** One arrow: where its middle is, in meters (up from the pad), and which way the air moves there. */
export interface WindArrow {
  east: number;
  north: number;
  up: number;
  toward: WindVector;
}

// Either side of the pad.
const ROWS = 6;
// Of the half width: the far ground is left clear.
const COVERED = 0.75;
const NEAR_GROUND_M = 10;
// Meters over the ground the near-ground arrows are drawn, so a flat arrow clears the slope under it.
const DRAWN_OVER_M = 25;
// Of the space between arrows: small ones sit lower.
const DRAWN_OVER = 0.1;
const ALOFT_STEPS = 3;
const CALM_MS = 0.1;
const FLIGHT_FIELD_M = 400;
// The overview sees the whole flight at once, so its arrows are larger and farther apart.
const OVERVIEW_FIELD = 2.5;

/** Half the side of the arrows' square where the view is of the flight and not the country: sized to the flight. */
export const flightFieldM = (apogeeM: number, overview: boolean): number =>
  Math.max(FLIGHT_FIELD_M, apogeeM) * (overview ? OVERVIEW_FIELD : 1);

/** `velocityAt` is the air's velocity by height above the pad: the launch's one wind profile, the same at every place. */
export function windArrows(
  velocityAt: (aglM: number) => WindVector,
  halfWidthM: number,
  apogeeM: number,
  heightAt: (east: number, north: number) => number,
): { ground: WindArrow[]; aloft: WindArrow[]; spacingM: number } {
  const spacingM = (halfWidthM * COVERED) / ROWS;
  const over = Math.min(DRAWN_OVER_M, spacingM * DRAWN_OVER);
  const blows = (v: WindVector) => Math.hypot(v.east, v.north) > CALM_MS;
  const ground: WindArrow[] = [];
  const low = velocityAt(NEAR_GROUND_M);
  if (blows(low)) {
    for (let i = -ROWS; i <= ROWS; i++) {
      for (let j = -ROWS; j <= ROWS; j++) {
        // None on the pad, over the rocket.
        if (i === 0 && j === 0) continue;
        // Every other row set over by half, so they do not line up into stripes.
        const east = (i + (j % 2 === 0 ? 0 : 0.5)) * spacingM;
        const north = j * spacingM;
        ground.push({ east, north, up: heightAt(east, north) + over, toward: low });
      }
    }
  }
  const aloft: WindArrow[] = [];
  for (let k = 1; k <= ALOFT_STEPS; k++) {
    const up = (apogeeM * k) / ALOFT_STEPS;
    const toward = velocityAt(up);
    if (!blows(toward)) continue;
    // Four columns around the pad, none over it, where they would hide the flight.
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        const east = i * spacingM;
        const north = j * spacingM;
        if (up > heightAt(east, north) + over) aloft.push({ east, north, up, toward });
      }
    }
  }
  return { ground, aloft, spacingM };
}

// A flat arrow one long, along +x, its middle at 0: the shaft's two triangles and the head.
const SHAPE = [
  [-0.5, -0.025],
  [0.2, -0.025],
  [0.2, 0.025],
  [-0.5, -0.025],
  [0.2, 0.025],
  [-0.5, 0.025],
  [0.2, -0.1],
  [0.5, 0],
  [0.2, 0.1],
] as const;

/** All the arrows as one mesh, each as long as its wind is strong beside `fastest`. */
export function arrowGeometry(
  arrows: readonly WindArrow[],
  longestM: number,
  fastest: number,
  unitsPerMeter: number,
): THREE.BufferGeometry {
  const at = new Float32Array(arrows.length * SHAPE.length * 3);
  arrows.forEach((a, n) => {
    const speed = Math.hypot(a.toward.east, a.toward.north);
    const e = a.toward.east / speed;
    const no = a.toward.north / speed;
    const long = longestM * (0.4 + (0.6 * speed) / fastest);
    SHAPE.forEach(([x, y], i) => {
      const along = x * long;
      const over = y * longestM;
      at.set(
        [
          (a.east + along * e - over * no) * unitsPerMeter,
          a.up * unitsPerMeter,
          -(a.north + along * no + over * e) * unitsPerMeter,
        ],
        (n * SHAPE.length + i) * 3,
      );
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  return geometry;
}
