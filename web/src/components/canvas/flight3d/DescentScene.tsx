import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import type { GroundPoint } from '../../../services/flight/groundTrack';
import type { DescentPoint } from '../../../services/landing/descentDrift';
import type { TileSourceId } from '../../../services/map/slippyMap';
import { useSettings } from '../../../state/useSettings';
import type { useGroundLayer } from '../../common/map/useTileVerdict';
import { framingDistance, landscapePose, newCameraPose, SCENE_CANVAS, type Landscape } from './flightCamera';
import type { Orbit } from './flightCameraRig';
import { FlightLand } from './FlightLandscape';
import { sceneFromEnu, type TrackRow } from './flightTrack';
import { RedrawOnUpdate } from './redraw';
import { FlightSky } from './scenery/FlightSky';
import { useLandscape, type LandscapeLook } from './useLandscape';

// Scene units the apogee stands above the pad, as a flight's.
const APOGEE_UNITS = 24;
// Meters the camera keeps above the ground.
const CLEAR_M = 20;
const CLIMB_POINTS: [number, number, number][] = [
  [0, 0, 0],
  [0, APOGEE_UNITS, 0],
];

/** The descent as drawn, the climb straight up from the pad that it assumes, and the ground around them. */
export function DescentScene({
  path,
  descent,
  samples,
  site,
  ground,
  mapSource,
  look,
}: {
  /** As estimated; the camera frames this one, so loading the terrain does not move it. */
  path: readonly DescentPoint[];
  descent: readonly TrackRow[];
  samples: readonly GroundPoint[];
  site: { lat: number; lon: number } | null;
  ground: ReturnType<typeof useGroundLayer>;
  mapSource: TileSourceId | null;
  look: LandscapeLook | null;
}) {
  const { settings } = useSettings();
  const phase = settings.phaseColors;
  const apogeeM = path[0]?.aglM ?? 1;
  const s = APOGEE_UNITS / apogeeM;
  const points = useMemo(() => descent.map((r) => sceneFromEnu(r.east, r.a, r.north).multiplyScalar(s)), [descent, s]);
  const bounds = useMemo(() => {
    const box = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(0, APOGEE_UNITS, 0));
    for (const p of [...path, ...samples]) box.expandByPoint(sceneFromEnu(p.east, 0, p.north).multiplyScalar(s));
    return box;
  }, [path, samples, s]);
  const landscape = useLandscape(look, s);
  return (
    <Canvas
      {...SCENE_CANVAS}
      // Nothing here moves by itself.
      frameloop="demand"
    >
      <RedrawOnUpdate />
      <FlightSky />
      <FlightLand
        reach={{ unitsPerMeter: s, apogeeM, ends: points.slice(-1) }}
        view="landscape"
        velocityAt={null}
        {...{ bounds, site, mapSource, ground, look, landscape }}
      />
      <Line points={CLIMB_POINTS} color={phase.coast} lineWidth={2} dashed dashSize={0.35} gapSize={0.25} />
      {points.length > 1 && <Line points={points} color={phase.descent} lineWidth={3} />}
      {landscape && <LandscapeOrbit bounds={bounds} land={landscape} />}
      <OrbitControls makeDefault maxPolarAngle={Math.PI * 0.95} />
    </Canvas>
  );
}

/** Opens over the whole of `bounds`, then leaves the camera to the mouse, above the ground. */
function LandscapeOrbit({ bounds, land }: { bounds: THREE.Box3; land: Landscape }) {
  const framed = useRef<THREE.Box3>(null);
  useFrame(({ camera, controls }) => {
    const orbit = controls as unknown as Orbit | null;
    if (!orbit) return;
    if (framed.current !== bounds) {
      framed.current = bounds;
      const pose = landscapePose(bounds, land, newCameraPose());
      const away = pose.eye.clone().sub(pose.target);
      const perspective = camera instanceof THREE.PerspectiveCamera ? camera : null;
      const whole = framingDistance(bounds, pose.target, away.clone().normalize(), perspective?.aspect ?? 1);
      orbit.minDistance = away.length() * 0.02;
      orbit.maxDistance = land.halfWidth * 1.2;
      // Farther back than a flight's, which has the rocket to follow: here the path is all there is to see.
      away.setLength(Math.min(Math.max(away.length(), whole), orbit.maxDistance));
      camera.position.copy(pose.target).add(away);
      orbit.target.copy(pose.target);
      if (perspective) {
        perspective.near = pose.near;
        perspective.far = Math.max(1000, land.halfWidth) * 4;
        perspective.updateProjectionMatrix();
      }
      orbit.update();
    }
    const { position } = camera;
    position.y = Math.max(position.y, land.floorAt(position.x, position.z) + CLEAR_M * land.unitsPerMeter);
    camera.lookAt(orbit.target);
  });
  return null;
}
