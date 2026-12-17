import * as THREE from 'three';

// The scene's key light, (east, north, up): it shines from the south-east, high.
const LIGHT = new THREE.Vector3(14, -16, 26).normalize();
const DARKEST = 0.45;

/** How bright ground facing `normal` (east, north, up) is: 1 where it is level. */
export const slopeShade = (normal: THREE.Vector3): number =>
  THREE.MathUtils.clamp(normal.dot(LIGHT) / LIGHT.z, DARKEST, 1);
