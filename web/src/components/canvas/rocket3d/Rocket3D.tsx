import { useStabilityBands } from '../../../state/useStabilityBands';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Bounds } from '@react-three/drei';
import type { RocketTree, StaticInfo } from '../../../engine/types';
import type { ExportData } from '../../../services/exports/schematicExport.js';
import { usePartPalette } from '../../common/usePartPalette';
import { useUnits } from '../../../prefs/useUnits';
import { stationLabel } from '../stabilityText';
import { type MotorDims } from '../../../tree/partExtent';
import { markerRadius, type RenderMode } from './rocketPieces';
import { rocketSvg } from './rocketSvgExport';
import { exportView } from './rocketExportCamera';
import { usePieces } from './usePieces';
import { AxisCallout } from './rocketCallouts';
import { markerTexture } from './markerTexture';
import { StabilityCallout } from './StabilityCallout';
import { RocketModel } from './RocketModel';
import { useRocketExport, type R3fHandles } from './useRocketExport';
import { CG_INK, CP_INK } from './stabilityInks';
import { token } from '../../common/colorTokens';
import { useSceneColors } from './sceneColors';
import { errorText } from '../../../i18n/keyedError';
import { RoomReflections } from './RoomReflections';
import { LightBall, MovableKeyLight, ViewLight } from './MovableKeyLight';
import { keyLight } from './keyLight';
import { Rocket3DToolbar } from './Rocket3DToolbar';
import { sideCameraPos, useCameraViews } from './useCameraViews';
import { TumbleRotate } from './TumbleRotate';

// Rocket axis is +X: nose tip at x=0, aft increasing, as in the engine.
export function Rocket3D({
  tree,
  info,
  motors,
  hiddenIds,
  exportData,
  selectedId,
  onSelect,
  showMarkers = true,
  onError,
  ctrlSlot,
  presetSlot,
}: {
  tree: RocketTree;
  info: StaticInfo | null;
  showMarkers?: boolean;
  motors?: MotorDims;
  hiddenIds?: ReadonlySet<string>;
  exportData?: ExportData;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onError?: (message: string) => void;
  ctrlSlot?: HTMLElement | null;
  presetSlot?: HTMLElement | null;
}) {
  const { t } = useTranslation();
  const bands = useStabilityBands();
  const u = useUnits();
  const palette = usePartPalette();
  const { pieces, totalLen, maxR } = usePieces(tree, motors, palette);
  // The export camera keeps every piece; the view's first framing and each resize fit the shown ones.
  const shownPieces = useMemo(
    () => (hiddenIds?.size ? pieces.filter((p) => !p.id || !hiddenIds.has(p.id)) : pieces),
    [pieces, hiddenIds],
  );
  const r3f = useRef<R3fHandles | null>(null);

  const snapshot = useRocketExport(r3f, pieces, exportData, (e) =>
    onError?.(t('export.imageFailed', { message: errorText(e, t) })),
  );
  const svgSnapshot = (data: ExportData) => {
    const st = r3f.current;
    if (!st) return null;
    const el = st.gl.domElement;
    const aspect = (el.clientWidth || el.width || 1) / (el.clientHeight || el.height || 1);
    return rocketSvg(st.scene, exportView(st.camera, pieces, true, aspect), aspect, data);
  };
  const center = totalLen / 2;
  const camDist = Math.max(totalLen * 1.1, maxR * 6, 0.25);
  const markerR = markerRadius(totalLen, maxR);
  const scene = useSceneColors();
  const light = scene['scene-callout-light'];
  const cgTex = useMemo(() => markerTexture(scene[CG_INK], light), [scene, light]);
  const cpTex = useMemo(() => markerTexture(scene[CP_INK], light), [scene, light]);
  useEffect(
    () => () => {
      cgTex.dispose();
      cpTex.dispose();
    },
    [cgTex, cpTex],
  );

  // Per-material clipping, not renderer.clippingPlanes, because only the airframe is cut.
  const [cutaway, setCutaway] = useState(false);
  // Desktop opens on Figure.
  const [mode, setMode] = useState<RenderMode>('figure');
  const clipPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), []);
  const [lamp] = useState(keyLight);
  const { controls, preset, showView, resetView } = useCameraViews({ r3f, lamp, totalLen, center, camDist });

  return (
    <div
      className="rocket3d-wrap"
      style={{ position: 'relative', height: '100%', minHeight: 320, display: 'flex', flexDirection: 'column' }}
    >
      <Rocket3DToolbar
        presetSlot={presetSlot}
        ctrlSlot={ctrlSlot}
        preset={preset}
        showView={showView}
        resetView={resetView}
        cutaway={cutaway}
        setCutaway={setCutaway}
        mode={mode}
        setMode={setMode}
        exportData={exportData}
        svgSnapshot={svgSnapshot}
        snapshot={snapshot}
        onError={onError}
      />
      <Canvas
        // A rotated portrait pane swaps getBoundingClientRect's width and height; offsetWidth ignores transforms.
        resize={{ offsetSize: true }}
        style={{ flex: '1 1 0%', minHeight: 0 }}
        camera={{ position: sideCameraPos(center, camDist), fov: 40 }}
        // Nothing here animates on its own: the controls, Bounds and prop changes ask for each frame.
        frameloop="demand"
        // preserveDrawingBuffer, or the export's live-canvas fallback reads black. ACES turns saturated blue purple.
        gl={{ preserveDrawingBuffer: true, localClippingEnabled: true, toneMapping: THREE.NeutralToneMapping }}
        onCreated={(state) => {
          r3f.current = {
            gl: state.gl,
            scene: state.scene,
            camera: state.camera,
            setFrameloop: state.setFrameloop,
            invalidate: state.invalidate,
          };
        }}
      >
        <ambientLight intensity={0.55} />
        <MovableKeyLight light={lamp} intensity={0.95} color={scene['scene-light-key']} />
        <ViewLight from={[-2, 0.5, -1]} intensity={0.45} color={scene['scene-light-fill']} />
        <ViewLight from={[-0.5, -1.5, -2.5]} intensity={0.35} />
        <Bounds fit clip observe margin={1.1}>
          <group>
            <RoomReflections>
              <RocketModel
                pieces={shownPieces}
                selectedId={selectedId}
                onSelect={onSelect}
                clip={cutaway ? clipPlane : null}
                mode={mode}
              />
            </RoomReflections>
            {/* CG/CP sit inside the shell: depthTest off, and `transparent` queues them after the see-through shell. */}
            {showMarkers && info && Number.isFinite(info.cg) && (
              <AxisCallout
                x={info.cg}
                dir={1}
                color={scene['scene-callout']}
                tex={cgTex}
                label={stationLabel(t, u, 'cg', info.cg)}
                len={maxR * 1.7}
                markerR={markerR}
              />
            )}
            {showMarkers && info && Number.isFinite(info.cp) && (
              <StabilityCallout info={info} maxR={maxR} markerR={markerR} tex={cpTex} bands={bands} />
            )}
          </group>
        </Bounds>
        <OrbitControls
          makeDefault
          ref={controls}
          target={[center, 0, 0]}
          enableDamping
          dampingFactor={0.1}
          // TumbleRotate turns the view: this one stops at the poles.
          enableRotate={false}
          // Right button is left free for MovableKeyLight.
          mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY }}
          minDistance={camDist * 0.12}
          maxDistance={camDist * 5}
        />
        <TumbleRotate controls={controls} />
      </Canvas>
      <LightBall light={lamp} className="absolute bottom-7 right-2" />
      <p style={{ fontSize: 11, color: token('ink-muted'), margin: '4px 0 0', textAlign: 'center' }}>
        {t('view.dragHint')}
        {showMarkers && (
          <>
            {' · '}
            <span aria-hidden="true" style={{ color: token(CG_INK) }}>
              ●
            </span>{' '}
            {t('schematic.cg')} ·{' '}
            <span aria-hidden="true" style={{ color: token(CP_INK) }}>
              ●
            </span>{' '}
            {t('schematic.cp')}
          </>
        )}
      </p>
    </div>
  );
}
