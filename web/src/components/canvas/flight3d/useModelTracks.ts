import { useMemo } from 'react';
import type { FlightResult, RocketTree } from '../../../engine/types';
import { flightBodies, type FlightBody } from '../../../services/flight/flightBodies';
import { terrainHeightAt, type TerrainField } from '../../../services/map/terrainTiles';
import { modelEdge } from '../../common/map/hazardStyle';
import { useModelFlights } from '../useModelFlights';
import { buildFlightScene, type ColoredTrack, type FlightScene, type PhaseColors } from './flightScene';

/** Another aerodynamic model's flight, drawn as lines beside the shown one, told apart by their edge. */
export interface ModelTracks {
  name: string;
  edge: string;
  tracks: readonly ColoredTrack[];
  bodies: readonly FlightBody[];
  duration: number;
}

/** On the shown flight's ground and to its scale; `scene` is the shown flight, playing until every model has landed. */
export function useModelTracks(
  simId: string | undefined,
  result: FlightResult,
  tree: RocketTree,
  shown: FlightScene,
  phase: PhaseColors,
  ground: TerrainField | null,
): { own: string | null; ownEdge: string | undefined; models: readonly ModelTracks[]; scene: FlightScene } {
  const flights = useModelFlights(simId, result);
  const { unitsPerMeter } = shown;
  const drawn = useMemo(() => {
    const heightAt = ground ? (e: number, n: number) => terrainHeightAt(ground, e, n) : undefined;
    return {
      own: flights?.own ?? null,
      ownEdge: flights?.ownSlot ? modelEdge(flights.ownSlot) : undefined,
      models: (flights?.others ?? []).map((m) => {
        const { tracks, duration } = buildFlightScene(m.result, phase, heightAt, unitsPerMeter);
        return { name: m.name, edge: modelEdge(m.slot), tracks, bodies: flightBodies(tree, m.result), duration };
      }),
    };
  }, [flights, phase, tree, unitsPerMeter, ground]);
  const { models } = drawn;
  const scene = useMemo(
    () => (models.length ? { ...shown, duration: Math.max(shown.duration, ...models.map((m) => m.duration)) } : shown),
    [shown, models],
  );
  return { ...drawn, scene };
}
