import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  GROUND_ROTATION,
  configureTileTexture,
} from '../../../../../src/components/canvas/flight3d/scenery/groundMapLayout';
import { buildFlightScene } from '../../../../../src/components/canvas/flight3d/flightScene';
import { sceneFromEnu } from '../../../../../src/components/canvas/flight3d/flightTrack';
import type { FlightResult } from '../../../../../src/engine/types';

// three.js is right-handed with +y up, so east x north must come out up.
describe('scene basis', () => {
  const drift = (px: number[], py: number[]) => {
    const r = {
      summary: {},
      events: [],
      series: { time: [0, 1], altitude: [0, 10], velocity: [0, 0], Px: px, Py: py },
    } as unknown as FlightResult;
    const s = buildFlightScene(r, { boost: '#f00', coast: '#0f0', descent: '#00f' });
    const d = s.scenePts[1]!.clone().sub(s.scenePts[0]!);
    d.y = 0;
    return d.normalize();
  };

  it('puts the arc in a right-handed east-north-up frame', () => {
    const east = drift([0, 100], [0, 0]);
    const north = drift([0, 0], [0, 100]);
    const up = new THREE.Vector3().crossVectors(east, north);
    expect(up.y).toBeCloseTo(1, 9);
  });

  it('lays a tile’s top row (north) toward the arc’s north', () => {
    const tex = new THREE.Texture();
    configureTileTexture(tex);
    // With flipY the image's top row sits at the quad's +y; without, at -y.
    const top = new THREE.Vector3(0, tex.flipY ? 1 : -1, 0).applyEuler(new THREE.Euler(...GROUND_ROTATION));
    const north = sceneFromEnu(0, 0, 1);
    expect(top.distanceTo(north)).toBeCloseTo(0, 9);
  });
});
