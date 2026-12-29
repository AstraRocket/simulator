import { useMemo } from 'react';
import type { FlightResult } from '../../../engine/types';
import type { LaunchConditions } from '../../../services/design/orkTree';
import { airVelocityAt } from '../../../services/flight/windLevels';
import { useSiteGround } from '../../common/map/useTileVerdict';
import type { CameraChoice } from './flightCamera';
import type { PhaseColors } from './flightScene';
import { useTerrainScene } from './useFlightTerrain';
import { useFlightLandings, useLandscapeLook, useLandscapeSwitches, viewPicker } from './useLandscape';

/**
 * The flight on its ground, and the switches for what is drawn around it, the same for every camera. The wide ground
 * is there only with something to show on it: a map, terrain, predicted landings or the Landscape camera.
 */
export function useFlightLand(
  result: FlightResult,
  phase: PhaseColors,
  q: { latitudeDeg?: number | null; longitudeDeg?: number | null; launch?: LaunchConditions },
  camera: { view: CameraChoice; setView: (v: CameraChoice) => void; tracked: number },
) {
  const { launch } = q;
  const { site, ground } = useSiteGround(q.latitudeDeg, q.longitudeDeg);
  const landscape = camera.view === 'landscape' && site !== null;
  const mapSource = ground.imagery === 'unavailable' ? null : ground.source;
  const switches = useLandscapeSwitches(useFlightLandings(result, camera.tracked));
  const wanted = landscape || mapSource !== null || switches.anyShown;
  const { scene, trueScene, terrain, wide, drawn } = useTerrainScene(result, phase, site, wanted);
  const look = useLandscapeLook(switches, wide);
  const { wind, predicted, hoursFlown } = switches.panel;
  const velocityAt = useMemo(() => (wind && launch ? airVelocityAt(launch) : null), [wind, launch]);
  return {
    site,
    ground,
    mapSource,
    terrain,
    scene,
    trueScene,
    /** The ground `scene` lands on, or null while it is level. */
    drawn,
    /** The scene while it lands on terrain. */
    landed: wide?.field ? scene : null,
    look,
    velocityAt,
    setView: viewPicker(camera.setView, site && ground, terrain),
    panel: {
      ...switches.panel,
      windKnown: launch !== undefined,
      predicted: site !== null && predicted,
      hoursFlown: site !== null && hoursFlown,
      hint: landscape,
    },
  };
}
