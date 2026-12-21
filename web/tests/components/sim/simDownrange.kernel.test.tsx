// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { SimSummary } from '../../../src/components/sim/SimSummary';
import { RESULT_COLUMNS, resultCell } from '../../../src/components/sim/simColumns';
import { useUnits } from '../../../src/prefs/useUnits';
import { METRIC_UNITS } from '../../../src/prefs/units';
import { SettingsProvider } from '../../../src/state/SettingsProvider';
import i18n from '../../../src/i18n';
import { renderWithProviders, seedSettings } from '../../testing/renderWithProviders';
import type { FlightResult } from '../../../src/engine/types';
import { flyChuteRocket, lastGroundSample } from '../../testing/chuteFlight';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const t = i18n.t as unknown as (key: string, options?: Record<string, unknown>) => string;
const wrapper = ({ children }: { children: ReactNode }) => <SettingsProvider>{children}</SettingsProvider>;
const column = (flight: FlightResult) =>
  RESULT_COLUMNS.find((c) => c.id === 'downrange')!.value(flight.summary, flight);
const tile = (label: string) => screen.queryByText(label)?.nextElementSibling?.firstChild?.textContent ?? null;

const lastGroundDistance = (flight: FlightResult): number => {
  const p = lastGroundSample(flight.series);
  return Math.hypot(p.east, p.north);
};

describe('downrange of a kernel flight in the results tile and the simulations table', () => {
  beforeEach(() => {
    localStorage.clear();
    seedSettings({ units: METRIC_UNITS });
  });

  it('shows none for a flight cut off by the time limit', async () => {
    const flight = await flyChuteRocket(3);
    expect(flight.events.some((e) => e.type === 'GROUND_HIT')).toBe(false);
    // The flight drifted, so a last-point distance would be there to show.
    expect(lastGroundDistance(flight)).toBeGreaterThan(0);
    renderWithProviders(<SimSummary sim={flight} />);
    expect(tile(t('sim.downrange'))).toBeNull();
    expect(column(flight)).toBeNull();
  });

  it('shows the landing distance in both for a landed flight', async () => {
    const flight = await flyChuteRocket();
    expect(flight.events.some((e) => e.type === 'GROUND_HIT')).toBe(true);
    const expected = lastGroundDistance(flight);
    expect(expected).toBeGreaterThan(1);
    expect(column(flight)).toBeCloseTo(expected, 9);
    const u = renderHook(() => useUnits(), { wrapper }).result.current;
    const cell = resultCell('downrange', u, t)!;
    renderWithProviders(<SimSummary sim={flight} />);
    expect(tile(t('sim.downrange'))).toBe(cell.fmt(expected));
  });
});
