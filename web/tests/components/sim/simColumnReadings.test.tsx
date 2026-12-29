// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { seedSettings } from '../../testing/renderWithProviders';
import { SettingsProvider } from '../../../src/state/SettingsProvider';
import {
  NAME_COL,
  RESULT_COLUMNS,
  resultCell,
  simColumnLabel,
  useSimColumns,
} from '../../../src/components/sim/simColumns';
import { useUnits, type Units } from '../../../src/prefs/useUnits';
import { METRIC_UNITS } from '../../../src/prefs/units';
import { nsKey } from '../../../src/services/storage/storageKeys';
import type { FlightResult, FlightSeries, FlightSummary } from '../../../src/engine/types';
import i18n from '../../../src/i18n';

const wrapper = ({ children }: { children: ReactNode }) => <SettingsProvider>{children}</SettingsProvider>;
const t = i18n.t as unknown as (key: string, options?: Record<string, unknown>) => string;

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

// Rail exit at 1 s, apogee and the ground hit at 2 s.
const series = {
  time: [0, 1, 2],
  altitude: [0, 1, 300],
  stability: [1, 2, 3],
  Twr: [10, 8, 6],
  aoa: [0, -0.1, 0.2],
  ρ: [1.2, 1.2, 1.2],
  Vs: [340, 340, 340],
  mach: [0, 0.1, 0.05],
  dΦ: [0, -3, 1],
  Px: [0, 30, 30],
  Py: [0, 40, 40],
} as unknown as FlightSeries;
const flight: FlightResult = {
  summary,
  series,
  events: [
    { type: 'LAUNCHROD', time: 1 },
    { type: 'APOGEE', time: 2 },
    { type: 'GROUND_HIT', time: 2 },
  ],
} as FlightResult;

const value = (id: string, f: FlightResult | null = flight) =>
  RESULT_COLUMNS.find((c) => c.id === id)!.value(summary, f);

let u: Units;
beforeEach(() => {
  localStorage.clear();
  seedSettings({ units: METRIC_UNITS });
  u = renderHook(() => useUnits(), { wrapper }).result.current;
});

describe('simulation table figures from the flight data', () => {
  it('reads the rail-exit figures at the rail-exit event', () => {
    expect(value('exitTime')).toBe(1);
    expect(value('exitMargin')).toBe(2);
    expect(value('exitTwr')).toBe(8);
    expect(value('exitAoa')).toBeCloseTo(0.1);
  });

  it('works out max q, max q·α, roll rate and downrange', () => {
    // q = ½ · 1.2 · (0.1 · 340)².
    expect(value('maxQ')).toBeCloseTo(693.6);
    expect(value('maxQAlpha')).toBeCloseTo(69.36);
    expect(value('maxRoll')).toBe(3);
    expect(value('downrange')).toBe(50);
  });

  it('reads the drag coefficient at Max-Q and the margins between the launcher and the last burnout', () => {
    const f = {
      ...flight,
      series: { ...series, time: [0, 1, 2, 3, 4], stability: [9, 2, 1.2, 3, -8], Cd: [0.9, 0.5, 0.6, 0.7, 0.8] },
      events: [
        { type: 'LAUNCHROD', time: 0.5 },
        { type: 'BURNOUT', time: 1.5 },
        { type: 'BURNOUT', time: 3 },
        { type: 'APOGEE', time: 4 },
      ],
    } as unknown as FlightResult;
    // Halfway between 9 and 2 as it leaves the launcher; the -8 after burnout is left out.
    expect(value('maxMargin', f)).toBeCloseTo(5.5);
    expect(value('minMargin', f)).toBeCloseTo(1.2);
    expect(value('cdAtMaxQ', f)).toBe(0.5);
    expect(value('minMargin')).toBeNull();
  });

  it('gives the same figures on a second read of the same flight', () => {
    const first = RESULT_COLUMNS.map((c) => c.value(summary, flight));
    expect(RESULT_COLUMNS.map((c) => c.value(summary, flight))).toEqual(first);
  });

  it('leaves the figures empty for a flight that never left the rail', () => {
    const bare = { summary, series: { time: [0] } as unknown as FlightSeries, events: [] } as FlightResult;
    for (const id of [
      'exitTime',
      'exitMargin',
      'exitTwr',
      'exitAoa',
      'maxQ',
      'maxQAlpha',
      'maxRoll',
      'cdAtMaxQ',
      'minMargin',
      'downrange',
    ]) {
      expect(value(id, bare), id).toBeNull();
    }
  });
});

describe('simulation table cells', () => {
  it('reads a scoped column in its chip unit', () => {
    const cell = resultCell('maxQ', u, t)!;
    expect(cell.sym).toBe('hPa');
    expect(cell.fmt(693.6)).toBe('6.94');
  });

  it('reads max q·α as the pressure unit times the angle unit', () => {
    const cell = resultCell('maxQAlpha', u, t)!;
    expect(cell.sym).toBe('hPa·°');
    // 0.6936 hPa · 0.1 rad in degrees.
    expect(cell.fmt(69.36)).toBe('39.7');
  });

  it('reads the angle of attack in the angle unit', () => {
    const cell = resultCell('exitAoa', u, t)!;
    expect(cell.sym).toBe('°');
    expect(cell.fmt(Math.PI / 36)).toMatch(/^5(\.0+)?$/);
  });

  it('reads a plain column to its digits beside its own unit', () => {
    const time = resultCell('exitTime', u, t)!;
    expect(time.sym).toBe('s');
    expect(time.fmt(1.234)).toBe('1.23');
    const margin = resultCell('exitMargin', u, t)!;
    expect(margin.sym).toBe('cal');
    const mach = resultCell('maxMach', u, t)!;
    expect(mach.sym).toBe('');
    expect(mach.fmt(0.271)).toBe('0.27');
  });

  it('has no result cell for the status, name or configuration', () => {
    for (const id of ['status', NAME_COL, 'config', 'nope']) expect(resultCell(id, u, t)).toBeNull();
  });
});

describe('simulation table headings', () => {
  it('names the fixed columns, a result column, and an unknown one by its id', () => {
    expect(simColumnLabel(NAME_COL, t, u)).toBe('Name');
    expect(simColumnLabel('status', t, u)).toBe(t('sims.status'));
    expect(simColumnLabel('config', t, u)).toBe(t('configs.name'));
    expect(simColumnLabel('maxQAlpha', t, u)).toBe('Max q·α');
    expect(simColumnLabel('gone', t, u)).toBe('gone');
  });

  it('fills the weathercock angle into the max wind heading and marks it an estimate', () => {
    expect(simColumnLabel('maxWind', t, u)).toMatch(/^Max wind for 20\s?° \(est\.\)$/);
  });
});

describe('the simulation table column chooser', () => {
  it('turns a column on at the end and off again, but never hides the name', () => {
    const { result } = renderHook(() => useSimColumns());
    const start = result.current.order;
    expect(start).toContain(NAME_COL);

    act(() => result.current.toggleCol('maxQ'));
    expect(result.current.order.at(-1)).toBe('maxQ');
    act(() => result.current.toggleCol('maxQ'));
    expect(result.current.order).toEqual(start);

    act(() => result.current.toggleCol(NAME_COL));
    expect(result.current.order).toEqual(start);
  });

  it('moves a column by a step and onto another, and remembers the order', () => {
    const { result, unmount } = renderHook(() => useSimColumns());
    const [a, b, c] = result.current.order;
    act(() => result.current.moveCol(b!, -1));
    expect(result.current.order.slice(0, 3)).toEqual([b, a, c]);
    act(() => result.current.moveColTo(c!, b!));
    expect(result.current.order.slice(0, 3)).toEqual([c, b, a]);
    const moved = result.current.order;
    unmount();

    expect(JSON.parse(localStorage.getItem(nsKey('sims:cols'))!)).toEqual(moved);
    expect(renderHook(() => useSimColumns()).result.current.order).toEqual(moved);
  });
});
