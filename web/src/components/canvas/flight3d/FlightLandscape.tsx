import { useMemo } from 'react';
import type * as THREE from 'three';
import type { TileSourceId } from '../../../services/map/slippyMap';
import type { WindVector } from '../../../services/flight/windLevels';
import { useSettings } from '../../../state/useSettings';
import type { useGroundLayer } from '../../common/map/useTileVerdict';
import { useSceneColors } from '../rocket3d/sceneColors';
import type { CameraChoice, Landscape } from './flightCamera';
import type { FlightReach } from './flightScene';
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
  reach: { unitsPerMeter: s, apogeeM, ends },
  bounds,
  look,
  landscape,
  view,
  velocityAt,
  site,
  mapSource,
  ground,
}: {
  reach: FlightReach;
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
  // A view of the country, not the flight: pins to find places by, and arrows to match.
  const wide = view === 'landscape' && site !== null;
  const landWidth = landscape?.halfWidth ?? 0;
  const haze = useMemo(() => {
    let far = 0;
    for (const v of [bounds.min.x, bounds.max.x, bounds.min.z, bounds.max.z]) far = Math.max(far, Math.abs(v));
    return Math.max(MIN_HAZE, far * 6, landWidth * 1.5);
  }, [bounds, landWidth]);
  const floorAt = landscape?.floorAt;
  const heightAt = useMemo(
    () => (floorAt ? (east: number, north: number) => floorAt(east * s, -north * s) / s : level),
    [floorAt, s],
  );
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
      {wide && <PlacePins ends={ends} />}
    </>
  );
}

function PlacePins({ ends }: { ends: readonly THREE.Vector3[] }) {
  const ink = useSceneColors();
  const { settings } = useSettings();
  return (
    <>
      <MapPin at={[0, 0, 0]} color={ink['scene-marker']} />
      {ends.map((end, i) => (
        <MapPin key={i} at={[end.x, end.y, end.z]} color={settings.phaseColors.descent} />
      ))}
    </>
  );
}
