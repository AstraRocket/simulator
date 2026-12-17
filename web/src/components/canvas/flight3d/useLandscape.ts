import { useEffect, useMemo } from 'react';
import type { FlightResult } from '../../../engine/types';
import { terrainHeightAt } from '../../../services/map/terrainTiles';
import { useSettings } from '../../../state/useSettings';
import { useLandingHoursFor, useLandingZoneFor } from '../../../state/landingZoneStore';
import type { useGroundLayer } from '../../common/map/useTileVerdict';
import { hourMarks, type HourMark } from '../../common/map/hourMarks';
import type { CameraChoice, Landscape } from './flightCamera';
import type { FlightTerrain, WideGround } from './useFlightTerrain';
import { hazardDecal, zoneDecal, type Decal } from './scenery/landscapeOverlay';

/** The wide ground and what is laid on it. */
export interface LandscapeLook {
  ground: WideGround;
  hazards: Decal | null;
  zone: Decal | null;
  /** The forecast hours' landings; empty while they are off. */
  hours: readonly HourMark[];
}

const NO_HOURS: readonly HourMark[] = [];

/** `make` must be memoized. */
function useDecal(make: () => Decal | null): Decal | null {
  const decal = useMemo(() => make(), [make]);
  useEffect(() => () => decal?.texture.dispose(), [decal]);
  return decal;
}

/** What can be laid on the ground and whether it is on, whichever camera is chosen; `tracked` picks whose landing zone. */
export function useLandscapeSwitches(result: FlightResult, tracked: number) {
  const { settings, update } = useSettings();
  const wind = settings.flightWind;
  const onWind = (on: boolean) => update({ flightWind: on });
  const zone = settings.flightZone;
  const onZone = (on: boolean) => update({ flightZone: on });
  const hoursRun = useLandingHoursFor(result);
  const marks = useMemo(
    () => (hoursRun.kind === 'done' ? hourMarks(hoursRun.hours, tracked, hoursRun.timezone) : NO_HOURS),
    [hoursRun, tracked],
  );
  const hoursOn = settings.landingHours;
  const onHours = (on: boolean) => update({ landingHours: on });
  const run = useLandingZoneFor(result);
  const done = run.kind === 'done' ? run : null;
  const outlook = done?.outlooks.bodies[tracked] ?? null;
  const landings = done?.flights.landings[tracked];
  const map = done?.outlooks.hazardMap ?? null;
  return {
    outlook,
    landings,
    map,
    hours: hoursOn ? marks : NO_HOURS,
    anyShown: (zone && outlook !== null) || (hoursOn && marks.length > 0),
    panel: {
      wind,
      onWind,
      zone,
      onZone,
      predicted: outlook !== null,
      hazards: map?.kinds ?? null,
      hours: hoursOn,
      onHours,
      hoursFlown: marks.length > 0,
    },
  };
}

/** The look; null while there is no wide ground to lay it on. */
export function useLandscapeLook(
  { outlook, landings, map, hours, panel }: ReturnType<typeof useLandscapeSwitches>,
  ground: WideGround | null,
): LandscapeLook | null {
  const drawn = ground !== null && panel.zone;
  const hazards = useDecal(useMemo(() => () => (drawn && map ? hazardDecal(map) : null), [drawn, map]));
  const zone = useDecal(
    useMemo(
      () => () => (drawn && outlook && landings ? zoneDecal(outlook.zones, landings) : null),
      [drawn, outlook, landings],
    ),
  );
  return useMemo(() => (ground ? { ground, hazards, zone, hours } : null), [ground, hazards, zone, hours]);
}

/** The same ground for the camera, which keeps above it. */
export function useLandscape(look: LandscapeLook | null, unitsPerMeter: number): Landscape | null {
  const ground = look?.ground;
  return useMemo(() => {
    if (!ground) return null;
    const { field, halfWidthM } = ground;
    const s = unitsPerMeter;
    return {
      halfWidth: halfWidthM * s,
      unitsPerMeter: s,
      floorAt: (x, z) => (field ? terrainHeightAt(field, x / s, -z / s) * s : 0),
    };
  }, [ground, unitsPerMeter]);
}

/** A landscape is its ground, so picking one turns on the map and the terrain; `ground` is null with no site known. */
export const viewPicker =
  (
    setView: (v: CameraChoice) => void,
    ground: Pick<ReturnType<typeof useGroundLayer>, 'layer' | 'pick'> | null,
    terrain: Pick<FlightTerrain, 'on' | 'toggle'>,
  ) =>
  (v: CameraChoice): void => {
    if (v === 'landscape' && ground) {
      if (ground.layer === 'off') ground.pick('satellite');
      if (!terrain.on) terrain.toggle(true);
    }
    setView(v);
  };
