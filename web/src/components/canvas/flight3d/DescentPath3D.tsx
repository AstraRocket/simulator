import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { HazardMap } from '../../../services/altimeterCloud/landingHazards';
import { distanceFromPad, type GroundPoint } from '../../../services/flight/groundTrack';
import type { DescentPoint } from '../../../services/landing/descentDrift';
import { terrainHeightAt } from '../../../services/map/terrainTiles';
import type { HourMark } from '../../common/map/hourMarks';
import { MapOr3d } from '../../common/map/MapOr3d';
import { useSiteGround } from '../../common/map/useTileVerdict';
import { DescentScene } from './DescentScene';
import { GroundCredits, TerrainSwitches } from './FlightTerrainParts';
import { LandscapePanel } from './LandscapePanel';
import { LayersPanel } from './LayersPanel';
import type { ZoneLines } from './scenery/landscapeOverlay';
import { rowsOnTerrain } from './terrainTrack';
import { useWideTerrain } from './useFlightTerrain';
import { useFold } from './useFold';
import { useLandscapeLook, useLandscapeSwitches } from './useLandscape';

/** A descent with no rocket behind it, over the country it comes down in, with what the 2D map draws around it. */
export function DescentPath3D({
  latitudeDeg,
  longitudeDeg,
  path,
  samples,
  zones,
  hours,
  hazards,
}: {
  latitudeDeg: number;
  longitudeDeg: number;
  /** From apogee down. */
  path: readonly DescentPoint[];
  samples: readonly GroundPoint[];
  zones: readonly ZoneLines[] | null;
  hours: readonly HourMark[];
  hazards: HazardMap | null;
}) {
  const { t } = useTranslation();
  const viewRef = useRef<HTMLDivElement>(null);
  const fold = useFold(viewRef);
  const { site, ground } = useSiteGround(latitudeDeg, longitudeDeg);
  const mapSource = ground.imagery === 'unavailable' ? null : ground.source;
  const reachM = useMemo(
    () => [...path, ...samples, ...hours.map((h) => h.at)].reduce((far, p) => Math.max(far, distanceFromPad(p)), 0),
    [path, samples, hours],
  );
  const { terrain, drawn, wide } = useWideTerrain(site, reachM);
  const switches = useLandscapeSwitches({ zones, landings: samples, map: hazards, hours });
  const look = useLandscapeLook(switches, wide);
  // Ends on the ground as drawn, which is level until its heights load and may be drawn taller than it is.
  const descent = useMemo(() => {
    const rows = path.map((p) => ({ ...p, t: p.timeS, a: p.aglM, v: 0, nose: null, rollRate: 0 }));
    return rowsOnTerrain(rows, (e, n) => (drawn ? terrainHeightAt(drawn, e, n) : 0), true).rows;
  }, [path, drawn]);
  return (
    <div ref={viewRef} className="relative h-full overflow-hidden rounded-xl bg-canvas ring-1 ring-line/10">
      <DescentScene
        path={path}
        descent={descent}
        samples={samples}
        site={site}
        ground={ground}
        mapSource={mapSource}
        look={look}
      />
      <LayersPanel
        fold={fold}
        lead={<MapOr3d />}
        ground={ground}
        terrain={
          <>
            <TerrainSwitches terrain={terrain} />
            {terrain.field && terrain.scale !== 1 && (
              <p className="max-w-72 rounded-md bg-surface/85 px-2 py-1 text-[11px] leading-snug text-warn-400 ring-1 ring-shade/40">
                {t('landing.terrainScaled', { n: terrain.scale })}
              </p>
            )}
          </>
        }
        className="top-3 max-h-[calc(100%-5rem)] overflow-y-auto"
      >
        <LandscapePanel {...switches.panel} windKnown={false} hint={false} />
      </LayersPanel>
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-end gap-1">
        <GroundCredits ground={ground} mapSource={mapSource} terrain={terrain} />
      </div>
    </div>
  );
}
