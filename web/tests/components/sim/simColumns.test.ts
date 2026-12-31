import { describe, expect, it } from 'vitest';
import type { FlightResult, FlightSummary } from '../../../src/engine/types';
import {
  DEFAULT_SIM_COLS,
  RESULT_COLUMNS,
  SIM_COLUMN_IDS,
  movedBy,
  movedTo,
  normalizeCols,
} from '../../../src/components/sim/simColumns';

const summary: FlightSummary = {
  maxAltitude: 300,
  maxVelocity: 90,
  maxAcceleration: 120,
  maxMachNumber: 0.27,
  timeToApogee: 8,
  flightTime: 40,
  groundHitVelocity: 5,
  launchRodVelocity: 15,
  deploymentVelocity: 10,
  optimumDelay: 5,
};

const FROM_FLIGHT = [
  'maxQ',
  'maxQAlpha',
  'maxRoll',
  'cdAtMaxQ',
  'minMargin',
  'maxMargin',
  'exitTime',
  'exitTwr',
  'exitMargin',
  'exitAoa',
  'downrange',
];

describe('simulation table columns', () => {
  it('offers every summary figure and every figure the results panel works out', () => {
    expect(SIM_COLUMN_IDS).toEqual(expect.arrayContaining([...DEFAULT_SIM_COLS, ...FROM_FLIGHT, 'maxWind']));
    expect(new Set(SIM_COLUMN_IDS).size).toBe(SIM_COLUMN_IDS.length);
  });

  it('leaves the flight-data columns empty for a stored summary, and fills the rest from it', () => {
    for (const col of RESULT_COLUMNS) {
      const v = col.value(summary, null);
      if (FROM_FLIGHT.includes(col.id)) expect(v, col.id).toBeNull();
      else if (col.id !== 'railNeeded') expect(Number.isFinite(v), col.id).toBe(true);
    }
  });

  it('marks the height of a flight cut off on the way up and leaves its time to apogee empty', () => {
    const col = (id: string) => RESULT_COLUMNS.find((c) => c.id === id)!;
    const flight = (altitude: number[], events: { type: string; time: number }[]): FlightResult =>
      ({ summary, events, series: { time: altitude.map((_, i) => i), altitude } }) as unknown as FlightResult;
    const cutOff = flight([0, 100, 200, 300], []);
    expect(col('apogee').value(summary, cutOff)).toBe(300);
    expect(col('apogee').note?.(cutOff)).toBe('sim.highestRecorded');
    expect(col('toApogee').value(summary, cutOff)).toBeNull();
    const whole = flight(
      [0, 300, 100, 0],
      [
        { type: 'APOGEE', time: 1 },
        { type: 'GROUND_HIT', time: 3 },
      ],
    );
    expect(col('apogee').note?.(whole)).toBeNull();
    expect(col('toApogee').value(summary, whole)).toBe(8);
    // A summary read from a file has no flight to judge.
    expect(col('apogee').note?.(null)).toBeNull();
    expect(col('toApogee').value(summary, null)).toBe(8);
  });

  it('moves a column onto another: before it going left, after it going right', () => {
    const order = ['status', 'name', 'config', 'apogee'];
    expect(movedTo(order, 'apogee', 'name')).toEqual(['status', 'apogee', 'name', 'config']);
    expect(movedTo(order, 'status', 'config')).toEqual(['name', 'config', 'status', 'apogee']);
    expect(movedTo(order, 'apogee', 'nope')).toEqual(order);
  });

  it('swaps a column with its neighbor and leaves it at either end', () => {
    const order = ['status', 'name', 'apogee'];
    expect(movedBy(order, 'name', 1)).toEqual(['status', 'apogee', 'name']);
    expect(movedBy(order, 'name', -1)).toEqual(['name', 'status', 'apogee']);
    expect(movedBy(order, 'status', -1)).toEqual(order);
    expect(movedBy(order, 'apogee', 1)).toEqual(order);
  });

  it('keeps a saved order, drops unknown and repeated ids, and puts the name back where it sat', () => {
    expect(normalizeCols(['apogee', 'name', 'status'])).toEqual(['apogee', 'name', 'status']);
    expect(normalizeCols(['status', 'config', 'gone', 'config'])).toEqual(['status', 'name', 'config']);
    expect(normalizeCols(['apogee'])).toEqual(['name', 'apogee']);
  });
});
