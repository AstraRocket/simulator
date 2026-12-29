import * as THREE from 'three';
import { useSettings } from '../../../state/useSettings';
import type { FlightScene } from './flightScene';
import type { ModelTracks } from './useModelTracks';
import { GROUND_LAYER } from './scenery/groundMapLayout';
import { useSceneColors } from '../rocket3d/sceneColors';

/** The pad, the apogee, each landing and the events passed so far. */
export function FlightMarks({
  scene,
  models,
  edge: ownEdge,
  nowT,
  ringScale,
}: {
  scene: FlightScene;
  models: readonly ModelTracks[];
  edge?: string;
  nowT: number;
  /** 1 in the overview; less where the rocket is drawn at its true size. */
  ringScale: number;
}) {
  const sceneInk = useSceneColors();
  const { settings } = useSettings();
  const phase = settings.phaseColors;
  const overview = ringScale === 1;
  const { scenePts, apogeeIdx, times } = scene;
  const landings = [
    ...scene.tracks.map((track) => ({ track, edge: ownEdge })),
    ...models.flatMap((m) => m.tracks.map((track) => ({ track, edge: m.edge }))),
  ];
  return (
    <>
      {/* At true size the pad marks itself, and a ball at the apogee would hide the rocket. */}
      {overview && <GroundRing pos={scenePts[0]!} y={0} color={sceneInk['scene-marker']} scale={1} />}
      {overview && nowT >= (times[apogeeIdx] ?? Infinity) && <Marker pos={scenePts[apogeeIdx]!} color={phase.coast} />}
      {landings.map(({ track: { times: at, scenePts: pts, landY }, edge }, i) => {
        const end = pts.length - 1;
        return (
          end > 0 &&
          nowT >= at[end]! && (
            <GroundRing key={i} pos={pts[end]!} y={landY ?? 0} color={phase.descent} edge={edge} scale={ringScale} />
          )
        );
      })}
    </>
  );
}

interface MarkProps {
  pos: THREE.Vector3;
  color: string;
  scale: number;
}

function GroundRing({ pos, y, color, edge, scale }: MarkProps & { y: number; edge?: string }) {
  return (
    <group position={[pos.x, y, pos.z]} rotation={[-Math.PI / 2, 0, 0]} scale={scale}>
      {edge && (
        <mesh renderOrder={GROUND_LAYER.ring - 0.1}>
          <ringGeometry args={[0.27, 0.47, 48]} />
          <meshBasicMaterial color={edge} depthTest={false} depthWrite={false} />
        </mesh>
      )}
      <mesh renderOrder={GROUND_LAYER.ring}>
        <ringGeometry args={[0.32, 0.42, 48]} />
        <meshBasicMaterial color={color} depthTest={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Marker({ pos, color }: Omit<MarkProps, 'scale'>) {
  return (
    <mesh position={pos}>
      <sphereGeometry args={[0.22, 14, 14]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
    </mesh>
  );
}
