import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { WindVector } from '../../../../services/flight/windLevels';
import { useSceneColors } from '../../rocket3d/sceneColors';
import { arrowGeometry, windArrows } from './windArrows';

// The longest, of the space between them.
const ARROW_LENGTH = 0.36;

export function WindArrows({
  velocityAt,
  halfWidthM,
  apogeeM,
  heightAt,
  unitsPerMeter,
}: {
  velocityAt: (aglM: number) => WindVector;
  halfWidthM: number;
  apogeeM: number;
  heightAt: (east: number, north: number) => number;
  unitsPerMeter: number;
}) {
  const ink = useSceneColors();
  const meshes = useMemo(() => {
    const { ground, aloft, spacingM } = windArrows(velocityAt, halfWidthM, apogeeM, heightAt);
    const fastest = Math.max(...[...ground, ...aloft].map((a) => Math.hypot(a.toward.east, a.toward.north)), 1e-6);
    return [ground, aloft].map((arrows) => arrowGeometry(arrows, spacingM * ARROW_LENGTH, fastest, unitsPerMeter));
  }, [velocityAt, halfWidthM, apogeeM, heightAt, unitsPerMeter]);
  useEffect(
    () => () => {
      for (const g of meshes) g.dispose();
    },
    [meshes],
  );
  return meshes.map((geometry, i) => (
    <mesh key={i} geometry={geometry} frustumCulled={false}>
      <meshBasicMaterial
        color={ink[i === 0 ? 'scene-wind' : 'scene-marker']}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  ));
}

// Of its distance from the camera, so it is the same size on screen from anywhere.
const PIN_SIZE = 0.035;

/** A map pin standing on the ground. */
export function MapPin({ at, color }: { at: readonly [number, number, number]; color: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    ref.current?.scale.setScalar(camera.position.distanceTo(ref.current.position) * PIN_SIZE);
  });
  return (
    <group ref={ref} position={[...at]}>
      <mesh position={[0, 0.5, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.16, 1, 20]} />
        <meshBasicMaterial color={color} toneMapped={false} fog={false} />
      </mesh>
      <mesh position={[0, 1.08, 0]}>
        <sphereGeometry args={[0.24, 20, 14]} />
        <meshBasicMaterial color={color} toneMapped={false} fog={false} />
      </mesh>
    </group>
  );
}
