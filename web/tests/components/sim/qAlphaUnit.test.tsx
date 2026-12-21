// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { SimSummary } from '../../../src/components/sim/SimSummary';
import { RESULT_COLUMNS, resultCell } from '../../../src/components/sim/simColumns';
import { runTableCsv } from '../../../src/services/exports/csvExport';
import { qAlphaUnit, useUnits } from '../../../src/prefs/useUnits';
import { METRIC_UNITS, UNITS } from '../../../src/prefs/units';
import { SettingsProvider } from '../../../src/state/SettingsProvider';
import { fmtNum } from '../../../src/i18n/format';
import i18n from '../../../src/i18n';
import en from '../../../src/i18n/locales/en.json';
import { renderWithProviders, seedSettings } from '../../testing/renderWithProviders';
import { localeTranslator } from '../../testing/localeTranslator';
import type { FlightResult } from '../../../src/engine/types';

const t = i18n.t as unknown as (key: string, options?: Record<string, unknown>) => string;
const wrapper = ({ children }: { children: ReactNode }) => <SettingsProvider>{children}</SettingsProvider>;

const flight = {
  summary: {
    maxAltitude: 100,
    maxVelocity: 170,
    maxAcceleration: 100,
    maxMachNumber: 0.5,
    timeToApogee: 4,
    flightTime: 30,
    groundHitVelocity: 5,
    launchRodVelocity: 20,
    deploymentVelocity: null,
    optimumDelay: null,
  },
  events: [{ type: 'APOGEE', time: 4 }],
  series: {
    time: [0, 1, 2],
    altitude: [0, 50, 100],
    ρ: [1.2, 1.2, 1.2],
    Vs: [340, 340, 340],
    mach: [0, 0.5, 0],
    aoa: [0, 0.1, 0],
    Px: [0, 0, 0],
    Py: [0, 0, 0],
  },
} as unknown as FlightResult;

// q·α = ½·ρ·(M·a)²·|α| at the 1 s sample: ½·1.2·170²·0.1 Pa·rad.
const PA_RAD = 0.5 * 1.2 * 170 * 170 * 0.1;
const def = (q: 'pressure' | 'angle', sym: string) => UNITS[q].find((d) => d.symbol === sym)!;

describe('max q·α reads in one unit in the results tile, the simulations table and the run-table CSV', () => {
  afterEach(() => localStorage.clear());

  it.each([
    ['psi', 'rad'],
    ['inHg', '°'],
    ['bar', 'rad'],
  ])('in %s times %s', (pres, ang) => {
    const units = { ...METRIC_UNITS, pressure: pres, angle: ang };
    seedSettings({ units });
    const sym = `${pres}·${ang}`;
    const ui = PA_RAD / def('pressure', pres).toSI / def('angle', ang).toSI;

    renderWithProviders(<SimSummary sim={flight} />);
    expect(screen.getByText(en.sim.maxQAlpha).nextElementSibling?.firstChild?.textContent).toBe(fmtNum(ui, 1));
    expect(screen.getByText(sym)).toBeTruthy();

    const u = renderHook(() => useUnits(), { wrapper }).result.current;
    const cell = resultCell('maxQAlpha', u, t)!;
    const raw = RESULT_COLUMNS.find((c) => c.id === 'maxQAlpha')!.value(flight.summary, flight)!;
    expect(cell.sym).toBe(sym);
    expect(cell.fmt(raw)).toBe(fmtNum(ui, 1));

    const [head, line] = runTableCsv(
      [{ name: 'G', configuration: '', motors: '', status: '', result: flight }],
      units,
      localeTranslator(en),
    )
      .trimEnd()
      .split('\r\n');
    const i = head!.split(',').indexOf(`${en.csv.head.maxQAlpha} (${sym})`);
    expect(i).toBeGreaterThan(0);
    expect(Number(line!.split(',')[i])).toBeCloseTo(ui, 6);
  });

  it('builds the unit from a pressure unit and the angle unit', () => {
    seedSettings({ units: { ...METRIC_UNITS, angle: 'rad' } });
    const u = renderHook(() => useUnits(), { wrapper }).result.current;
    const qa = qAlphaUnit(u.plain('pressure'), u);
    expect(qa.sym).toBe('hPa·rad');
    expect(qa.toUi(PA_RAD)).toBeCloseTo(PA_RAD / def('pressure', 'hPa').toSI, 9);
  });
});
