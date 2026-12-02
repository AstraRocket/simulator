import type { FlightResult, FlightSeries } from '../../src/engine/openRocketEngine';
import { loadEngine } from './kernelGeometry';

/** A single-stage C6 rocket on a chute, small enough to drift in a 4 m/s wind. */
const CHUTE_TREE = {
  name: 'R',
  components: [
    {
      id: 'st',
      type: 'stage',
      name: 'Sustainer',
      children: [
        { id: 'n', type: 'nosecone', shape: 'ogive', length: 0.07, aftRadius: 0.013, thickness: 0.001 },
        {
          id: 'm',
          type: 'bodytube',
          length: 0.3,
          outerRadius: 0.013,
          thickness: 0.0005,
          motorMount: true,
          children: [
            {
              id: 'f',
              type: 'trapezoidfinset',
              finCount: 3,
              rootChord: 0.06,
              tipChord: 0.03,
              sweep: 0.03,
              height: 0.05,
              thickness: 0.003,
            },
            { id: 'c', type: 'parachute', name: 'Chute', diameter: 0.4, cd: 0.8, deployEvent: 'ejection' },
          ],
        },
      ],
    },
  ],
};

/** Flies {@link CHUTE_TREE} through the kernel; a `maxTime` short of the descent cuts the flight off in the air. */
export async function flyChuteRocket(maxTime?: number): Promise<FlightResult> {
  const engine = await loadEngine();
  engine.reset();
  const h = engine.buildRocket(JSON.stringify(CHUTE_TREE));
  engine.setMotorById(h, 'm', 'C6', 0.018, 0.07, [0, 0.2, 1.8], [0, 14, 0], [0.024, 0.022, 0.012], 0.035, 1);
  return JSON.parse(
    engine.simulateJson(h, JSON.stringify({ rodLength: 1, windAverage: 4, windDirection: 0, randomSeed: 7, maxTime })),
  ) as FlightResult;
}

/** The last sample with both ground coordinates, read straight off the kernel's series. */
export function lastGroundSample(series: FlightSeries | undefined): { east: number; north: number } {
  const { Px, Py } = (series ?? {}) as unknown as Record<string, (number | null)[] | undefined>;
  if (Px && Py) {
    for (let i = Math.min(Px.length, Py.length) - 1; i >= 0; i--) {
      const e = Px[i];
      const n = Py[i];
      if (e != null && n != null && Number.isFinite(e) && Number.isFinite(n)) return { east: e, north: n };
    }
  }
  throw new Error('no ground track');
}

export const hasGroundHit = (b: { events?: readonly { type: string }[] }): boolean =>
  (b.events ?? []).some((e) => e.type === 'GROUND_HIT');
