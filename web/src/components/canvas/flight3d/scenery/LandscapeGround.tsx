import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { landscapeTiles, type LandscapeTile } from '../../../../services/map/landscapeTiles';
import { TILE_SOURCES, type TileSourceId } from '../../../../services/map/slippyMap';
import { useEsriKey } from '../../../../services/map/esriKey';
import type { TerrainField } from '../../../../services/map/terrainTiles';
import { useSceneColors } from '../../rocket3d/sceneColors';
import { configureTileTexture, GROUND_LAYER } from './groundMapLayout';
import { landscapeGeometry } from './landscapeMesh';
import { decalPlace, groundMaterial, HAZARD_OPACITY, type Decal, type OverlayUniforms } from './landscapeOverlay';
import { useTileTextures } from './useTileTextures';

/** Seen at a low angle to the horizon, so it needs the smaller copies a flat map close up does not. */
function configureWideTexture(tex: THREE.Texture): void {
  configureTileTexture(tex);
  tex.anisotropy = 8;
}

/** Kilometers of ground around the pad, hills under a haze that starts past the middle distance. */
export function LandscapeGround({
  site,
  halfWidthM,
  field,
  unitsPerMeter,
  source,
  hazards,
  zone,
  onTileLoad,
  onTileError,
}: {
  site: { lat: number; lon: number };
  halfWidthM: number;
  field: TerrainField | null;
  unitsPerMeter: number;
  source: TileSourceId | null;
  hazards: Decal | null;
  zone: Decal | null;
  onTileLoad: () => void;
  onTileError: () => void;
}) {
  const ink = useSceneColors();
  const key = useEsriKey();
  const { lat, lon } = site;
  const tiles = useMemo(
    () => landscapeTiles(lat, lon, halfWidthM, source ? TILE_SOURCES[source].maxZoom : undefined),
    [lat, lon, halfWidthM, source],
  );
  const refs = useMemo(
    () => (source ? tiles.map((t) => ({ key: t.key, url: TILE_SOURCES[source].url(t.z, t.x, t.y, key) })) : []),
    [tiles, source, key],
  );
  const texes = useTileTextures(refs, configureWideTexture, onTileLoad, onTileError);
  const uniforms = useMemo(
    (): OverlayUniforms => ({
      uHazard: { value: hazards?.texture ?? null },
      uHazardAt: { value: decalPlace(hazards, unitsPerMeter, HAZARD_OPACITY) },
      uZone: { value: zone?.texture ?? null },
      uZoneAt: { value: decalPlace(zone, unitsPerMeter, 1) },
    }),
    [hazards, zone, unitsPerMeter],
  );
  const reach = halfWidthM * unitsPerMeter;
  return (
    <>
      {field && <FarHaze color={ink['scene-horizon']} reach={reach} />}
      {tiles.map((tile) => (
        <GroundTile
          key={tile.key}
          tile={tile}
          field={field}
          unitsPerMeter={unitsPerMeter}
          map={texes[tile.key] ?? null}
          floor={ink['scene-floor']}
          uniforms={uniforms}
        />
      ))}
    </>
  );
}

/** Starts past the pad and all around it, however far off the camera is, so the flight itself is never in it. */
function FarHaze({ color, reach }: { color: string; reach: number }) {
  const ref = useRef<THREE.Fog>(null);
  useFrame(({ camera }) => {
    const fog = ref.current;
    if (!fog) return;
    fog.near = Math.max(reach * 0.8, camera.position.length() * 1.5);
    fog.far = fog.near + reach * 1.8;
  });
  return <fog ref={ref} attach="fog" args={[color, reach * 0.8, reach * 2.6]} />;
}

function GroundTile({
  tile,
  field,
  unitsPerMeter,
  map,
  floor,
  uniforms,
}: {
  tile: LandscapeTile;
  field: TerrainField | null;
  unitsPerMeter: number;
  map: THREE.Texture | null;
  floor: string;
  uniforms: OverlayUniforms;
}) {
  const geometry = useMemo(() => landscapeGeometry(tile, field, unitsPerMeter), [tile, field, unitsPerMeter]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const material = useMemo(() => {
    const m = groundMaterial(uniforms, map ? 'white' : floor, !field);
    m.map = map;
    return m;
  }, [uniforms, map, floor, field]);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh geometry={geometry} material={material} renderOrder={field ? 0 : GROUND_LAYER.map} />;
}
