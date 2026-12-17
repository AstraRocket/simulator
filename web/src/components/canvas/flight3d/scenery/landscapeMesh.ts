import * as THREE from 'three';
import { terrainHeightAt, type TerrainField } from '../../../../services/map/terrainTiles';
import type { LandscapeTile } from '../../../../services/map/landscapeTiles';
import { slopeShade } from './terrainMesh';

const MAX_CELLS = 64;
// Sides of a tile hung below its edge: neighbors of another fineness do not meet exactly, and sky would show between.
const SKIRT = 0.05;

/**
 * One tile of ground in scene axes (x east, y up, z south), a cell to each height sample, with a skirt around it.
 * Level tiles meet exactly and need none. Shaded from the height field, not the mesh, so the shading runs on across tiles.
 */
export function landscapeGeometry(
  tile: LandscapeTile,
  field: TerrainField | null,
  unitsPerMeter: number,
): THREE.BufferGeometry {
  const step = field ? (field.halfWidthM * 2) / (field.n - 1) : tile.sizeM;
  const cells = THREE.MathUtils.clamp(Math.ceil(tile.sizeM / step), 1, MAX_CELLS);
  const side = cells + 3;
  const at = new Float32Array(side * side * 3);
  const uv = new Float32Array(side * side * 2);
  const shade = new Float32Array(side * side * 3);
  const height = (e: number, n: number) => (field ? terrainHeightAt(field, e, n) : 0);
  const normal = new THREE.Vector3();
  for (let r = 0; r < side; r++) {
    for (let c = 0; c < side; c++) {
      const u = THREE.MathUtils.clamp((c - 1) / cells, 0, 1);
      const v = THREE.MathUtils.clamp((r - 1) / cells, 0, 1);
      const east = tile.east + (u - 0.5) * tile.sizeM;
      const north = tile.north + (v - 0.5) * tile.sizeM;
      const edge = r === 0 || c === 0 || r === side - 1 || c === side - 1;
      const hung = field && edge ? tile.sizeM * SKIRT : 0;
      const i = r * side + c;
      at.set([east * unitsPerMeter, (height(east, north) - hung) * unitsPerMeter, -north * unitsPerMeter], i * 3);
      uv.set([u, v], i * 2);
      normal.set(
        height(east - step, north) - height(east + step, north),
        height(east, north - step) - height(east, north + step),
        2 * step,
      );
      const s = slopeShade(normal.normalize());
      shade.set([s, s, s], i * 3);
    }
  }
  const index: number[] = [];
  for (let r = 0; r < side - 1; r++) {
    for (let c = 0; c < side - 1; c++) {
      const i = r * side + c;
      index.push(i, i + 1, i + side, i + 1, i + side + 1, i + side);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  geometry.setIndex(index);
  return geometry;
}
