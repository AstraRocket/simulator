import { useMemo } from 'react';
import type * as THREE from 'three';
import type { TileSourceId } from '../../../services/map/slippyMap';
import type { WindVector } from '../../../services/flight/windLevels';
import { useSettings } from '../../../state/useSettings';
import type { useGroundLayer } from '../../common/map/useTileVerdict';
import { useSceneColors } from '../rocket3d/sceneColors';
import type { CameraChoice, Landscape } from './flightCamera';
import type { FlightScene } from './flightScene';
import type { LandscapeLook } from './useLandscape';
import { GroundFloor } from './scenery/FlightGround';
import { LandscapeGround } from './scenery/LandscapeGround';
import { MapPin, WindArrows } from './scenery/LandscapeMarks';
import { HourFlags } from './scenery/HourFlags';
import { flightFieldM } from './scenery/windArrows';

const MIN_HAZE = 220;
const level = () => 0;

/** The ground under the flight, whichever camera is on it: a bare floor, with the country around on it once asked for. */
export function FlightLand({
  scene,
  bounds,
  look,
  landscape,
  view,
  velocityAt,
  site,
  mapSource,
  ground,
}: {
  scene: FlightScene;
  bounds: THREE.Box3;
  look: LandscapeLook | null;
  landscape: Landscape | null;
  view: CameraChoice;
  /** The wind to draw arrows for. */
  velocityAt: ((aglM: number) => WindVector) | null;
  site: { lat: number; lon: number } | null;
  mapSource: TileSourceId | null;
  ground: ReturnType<typeof useGroundLayer>;
}) {
  const { unitsPerMeter: s } = scene;
  // A view of the country, not the flight: pins to find places by, and arrows to match.
  const wide = view === 'landscape' && site !== null;
  const reach = landscape?.halfWidth ?? 0;
  const haze = useMemo(() => {
    let far = 0;
    for (const v of [bounds.min.x, bounds.max.x, bounds.min.z, bounds.max.z]) far = Math.max(far, Math.abs(v));
    return Math.max(MIN_HAZE, far * 6, reach * 1.5);
  }, [bounds, reach]);
  const floorAt = landscape?.floorAt;
  const heightAt = useMemo(
    () => (floorAt ? (east: number, north: number) => floorAt(east * s, -north * s) / s : level),
    [floorAt, s],
  );
  const apogeeM = scene.alts[scene.apogeeIdx] ?? 0;
  const over = wide ? look?.ground.halfWidthM : undefined;
  return (
    <>
      <GroundFloor haze={haze} unitsPerMeter={s} under={look?.ground.field != null} />
      {look && site && (
        <LandscapeGround
          site={site}
          halfWidthM={look.ground.halfWidthM}
          field={look.ground.field}
          unitsPerMeter={s}
          source={mapSource}
          hazards={look.hazards}
          zone={look.zone}
          onTileLoad={ground.onTileLoad}
          onTileError={ground.onTileError}
        />
      )}
      {velocityAt && (
        <WindArrows
          velocityAt={velocityAt}
          halfWidthM={over ?? flightFieldM(apogeeM, view === 'overview')}
          apogeeM={apogeeM}
          heightAt={heightAt}
          unitsPerMeter={s}
        />
      )}
      {look && look.hours.length > 0 && <HourFlags marks={look.hours} heightAt={heightAt} unitsPerMeter={s} />}
      {wide && <PlacePins scene={scene} />}
    </>
  );
}

function PlacePins({ scene }: { scene: FlightScene }) {
  const ink = useSceneColors();
  const { settings } = useSettings();
  return (
    <>
      <MapPin at={[0, 0, 0]} color={ink['scene-marker']} />
      {scene.tracks.map(({ scenePts, landY }, i) => {
        const end = scenePts.at(-1);
        return end && <MapPin key={i} at={[end.x, landY ?? 0, end.z]} color={settings.phaseColors.descent} />;
      })}
    </>
  );
}
