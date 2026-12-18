import { readLocalJson, writeLocalJson } from '../storage/localPref';
import { nsKey } from '../storage/storageKeys';
import { TILE_SOURCES, type TileSourceId } from './slippyMap';

/** How many times taller than it is the ground may be drawn. */
export const TERRAIN_SCALES = [1, 2, 5, 10] as const;

/** How the ground is drawn, one answer for every view, kept in this browser. */
interface GroundChoice {
  layer: TileSourceId;
  /** Off until asked for, so opening Results for the first time requests no tiles from anyone. */
  imagery: boolean;
  /** Off until asked for too: it comes from a third party. */
  terrain: boolean;
  terrainScale: number;
  /** Whether landings are drawn over the landscape; kept with the rest, since without them it is a bare grid. */
  landingIn3d: boolean;
}

const KEY = nsKey('ground');

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function stored(): GroundChoice {
  const s = readLocalJson(KEY, isRecord, {});
  return {
    layer:
      typeof s.layer === 'string' && Object.hasOwn(TILE_SOURCES, s.layer) ? (s.layer as TileSourceId) : 'satellite',
    imagery: s.imagery === true,
    terrain: s.terrain === true,
    terrainScale: TERRAIN_SCALES.find((n) => n === s.terrainScale) ?? 1,
    landingIn3d: s.landingIn3d === true,
  };
}

let held: GroundChoice | null = null;
const choice = (): GroundChoice => (held ??= stored());

// Held as well as written, so it still lasts for the session where storage is blocked or full.
function keep(patch: Partial<GroundChoice>): void {
  held = { ...choice(), ...patch };
  writeLocalJson(KEY, held);
}

export const tileLayer = (): TileSourceId => choice().layer;
export const rememberTileLayer = (layer: TileSourceId): void => keep({ layer });

export const groundImagery = (): boolean => choice().imagery;
export const rememberGroundImagery = (imagery: boolean): void => keep({ imagery });

export const groundTerrain = (): boolean => choice().terrain;
export const rememberGroundTerrain = (terrain: boolean): void => keep({ terrain });

export const groundTerrainScale = (): number => choice().terrainScale;
export const rememberGroundTerrainScale = (terrainScale: number): void => keep({ terrainScale });

export const landingIn3d = (): boolean => choice().landingIn3d;
export const rememberLandingIn3d = (in3d: boolean): void => keep({ landingIn3d: in3d });

/** A landscape is its ground: imagery, unless a layer is already on, and terrain. */
export const rememberLandscape = (): void =>
  keep({ layer: groundImagery() ? tileLayer() : 'satellite', imagery: true, terrain: true });
