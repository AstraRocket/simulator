import { useTranslation } from 'react-i18next';
import type { FlightResult } from '../../../engine/types';
import { fmtDegrees, fmtGroundDistance, useUnits } from '../../../prefs/useUnits';
import { unitScope } from '../../../prefs/units';
import { flightBranches } from '../../../services/flight/flightColumns';
import { bearingFromPad, distanceFromPad, landedPoint, type GroundPoint } from '../../../services/flight/groundTrack';
import { mapButtonClass } from '../../common/map/mapButton';
import { MapCredit } from '../../common/map/MapParts';
import { TERRAIN_ATTRIBUTION } from '../../../services/map/terrainTiles';
import { TILE_SOURCES, type TileSourceId } from '../../../services/map/slippyMap';
import type { useGroundLayer } from '../../common/map/useTileVerdict';
import type { FlightScene } from './flightScene';
import { TERRAIN_SCALES } from '../../../services/map/tileLayer';
import type { FlightTerrain, TerrainFailure } from './useFlightTerrain';

/** The terrain switch and how tall to draw it, and once it is loaded, where the flight lands on it. */
export function TerrainPanel({
  terrain,
  result,
  scene,
  names,
}: {
  terrain: FlightTerrain;
  result: FlightResult;
  scene: FlightScene;
  names: readonly string[];
}) {
  return (
    <>
      <TerrainSwitches terrain={terrain} />
      {terrain.field && <TerrainLandings result={result} scene={scene} names={names} scale={terrain.scale} />}
    </>
  );
}

export function TerrainSwitches({ terrain }: { terrain: FlightTerrain }) {
  return (
    <div className="flex items-center gap-1">
      <TerrainToggle terrain={terrain} />
      {terrain.on && <TerrainScale terrain={terrain} />}
    </div>
  );
}

function TerrainToggle({ terrain }: { terrain: FlightTerrain }) {
  const { t } = useTranslation();
  return (
    <button
      onClick={() => terrain.toggle(!terrain.on)}
      aria-pressed={terrain.on}
      title={t('flight.terrainHint')}
      className={`${mapButtonClass(terrain.on)} rounded-md ring-1 ring-shade/40`}
    >
      {terrain.status === 'loading' ? t('flight.terrainLoading') : t('flight.terrain')}
    </button>
  );
}

function TerrainScale({ terrain }: { terrain: FlightTerrain }) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t('flight.terrainScale')}
      title={t('flight.terrainScaleHint')}
      className="flex overflow-hidden rounded-md ring-1 ring-shade/40"
    >
      {TERRAIN_SCALES.map((n) => (
        <button
          key={n}
          onClick={() => terrain.setScale(n)}
          aria-pressed={terrain.scale === n}
          className={mapButtonClass(terrain.scale === n)}
        >
          {t('flight.terrainScaleN', { n })}
        </button>
      ))}
    </div>
  );
}

function TerrainCredits({ terrain }: { terrain: FlightTerrain }) {
  const { t } = useTranslation();
  if (terrain.field) return <MapCredit className="">{TERRAIN_ATTRIBUTION}</MapCredit>;
  if (terrain.failure) {
    return (
      <MapCredit warn className="">
        {failureText(t, terrain.failure)}
      </MapCredit>
    );
  }
  return null;
}

/** Whose map and heights are drawn, and what could not be fetched. */
export function GroundCredits({
  ground,
  mapSource,
  terrain,
}: {
  ground: ReturnType<typeof useGroundLayer>;
  mapSource: TileSourceId | null;
  terrain: FlightTerrain;
}) {
  const { t } = useTranslation();
  return (
    <>
      {mapSource && <MapCredit className="">{TILE_SOURCES[mapSource].attribution}</MapCredit>}
      <TerrainCredits terrain={terrain} />
      {ground.source && ground.imagery === 'unavailable' && (
        <MapCredit warn className="">
          {t('map.offline')}
        </MapCredit>
      )}
    </>
  );
}

// Keys spelled out: the key-coverage test cannot see keys built from a variable.
function failureText(t: (key: string, opts?: Record<string, unknown>) => string, f: TerrainFailure): string {
  if (f.kind === 'download') return t('flight.terrainFailedDownload', { failed: f.failed, total: f.total });
  if (f.kind === 'blocked') return t('flight.terrainFailedBlocked');
  return t('flight.terrainFailedCoverage');
}

interface TerrainRow {
  i: number;
  /** Null for a branch the time limit cut off in the air. */
  landed: { onTerrain: GroundPoint; engine: GroundPoint | null; drop: number } | null;
}

/**
 * Where each branch comes down on the terrain, beside where the engine, on level ground, has it land. A branch the
 * time limit cut off before the pad's level has no engine landing, but still comes down where its drawn path meets
 * the terrain; one cut off in the air over both has no landing on either.
 */
function TerrainLandings({
  result,
  scene,
  names,
  scale,
}: {
  result: FlightResult;
  scene: FlightScene;
  names: readonly string[];
  scale: number;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const dist = u.at(unitScope('sim', 'downrange'), 'distance');
  const alt = u.at(unitScope('sim', 'apogee'), 'distance');
  const branches = flightBranches(result);
  const where = (p: GroundPoint) =>
    `${fmtGroundDistance(dist, distanceFromPad(p))}, ${fmtDegrees(u, bearingFromPad(p))}`;
  const rows = scene.tracks.flatMap((track, i): TerrainRow[] => {
    const end = track.scenePts.at(-1);
    if (!end) return [];
    const engine = landedPoint(branches[i]);
    if (!engine && !track.metTerrain) return [{ i, landed: null }];
    const s = scene.unitsPerMeter;
    const onTerrain = { east: end.x / s, north: -end.z / s };
    const from = track.times.findIndex((at) => at >= track.estimatedFromT);
    const top = track.alts[from];
    const bottom = track.alts.at(-1);
    const drop = top != null && bottom != null ? top - bottom : 0;
    return [{ i, landed: { onTerrain, engine, drop } }];
  });
  if (!rows.length) return null;
  return (
    <div className="pointer-events-none max-w-72 rounded-md bg-surface/85 px-2 py-1 text-[11px] leading-snug ring-1 ring-shade/40">
      {rows.map(({ i, landed }) => (
        <p key={i} className="text-ink-soft">
          <span className="font-semibold text-ink-strong">
            {rows.length > 1 ? t('flight.terrainStageLands', { stage: names[i] }) : t('flight.terrainLands')}
          </span>{' '}
          {landed ? (
            <>
              {where(landed.onTerrain)}
              <span className="block text-ink-muted">
                {landed.engine ? t('flight.terrainEngine', { where: where(landed.engine) }) : t('flight.notLanded')}
                {landed.drop > 0.5 && <> · {t('flight.terrainEstimated', { drop: alt.fmtSym(landed.drop) })}</>}
              </span>
            </>
          ) : (
            t('flight.notLanded')
          )}
        </p>
      ))}
      {scale !== 1 && <p className="text-warn-400">{t('flight.terrainScaled', { n: scale })}</p>}
    </div>
  );
}
