// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { FlightResult } from '../../../src/engine/types';

// The sweeps fly in a worker; here each cell returns the kernel flight the test planted.
const next = vi.hoisted(() => ({ result: null as unknown }));
vi.mock('../../../src/engine/simClient', async (orig) => ({
  ...(await orig<typeof import('../../../src/engine/simClient')>()),
  simulateInWorker: vi.fn(async () => next.result),
}));

import { landedPoint } from '../../../src/services/flight/groundTrack';
import { flightBranches } from '../../../src/services/flight/flightColumns';
import { flyForecastHours } from '../../../src/services/flight/forecastHours';
import { EnvironmentLanding } from '../../../src/components/canvas/environment/EnvironmentLanding';
import { GroundTrack } from '../../../src/components/canvas/charts/GroundTrack';
import { TerrainPanel } from '../../../src/components/canvas/flight3d/FlightTerrainParts';
import { buildFlightScene } from '../../../src/components/canvas/flight3d/flightScene';
import { trackRows } from '../../../src/components/canvas/flight3d/flightTrack';
import { rowsOnTerrain } from '../../../src/components/canvas/flight3d/terrainTrack';
import { eventTime } from '../../../src/services/flight/flightEvents';
import { resultKey } from '../../../src/services/flight/simulations';
import { configOf } from '../../../src/state/store';
import type { ResultFlight } from '../../../src/services/flight/simulations';
import type { LaunchConditions } from '../../../src/services/design/orkTree';
import { normalizeSweepSpec } from '../../../src/services/flight/windSweep';
import { fmtGroundDistance, useUnits } from '../../../src/prefs/useUnits';
import { METRIC_UNITS, unitScope } from '../../../src/prefs/units';
import { SettingsProvider } from '../../../src/state/SettingsProvider';
import { useWorkspaceStore } from '../../../src/state/store';
import { C6 } from '../../../src/engine/api';
import i18n from '../../../src/i18n';
import { renderWithProviders, seedSettings } from '../../testing/renderWithProviders';
import { seatMotor } from '../../testing/seatMotor';
import { flyChuteRocket, hasGroundHit, lastGroundSample } from '../../testing/chuteFlight';
import { flyTwoStage } from '../../testing/twoStageFlight';
import { answer } from '../../testing/openMeteoFixture';
import { resetWeatherState, setWeatherTransport } from '../../../src/services/weather/openMeteo';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const t = i18n.t as unknown as (key: string, options?: Record<string, unknown>) => string;
const NOTE = t('flight.notLanded');
const st = () => useWorkspaceStore.getState();

// The booster lands at about 29 s; the sustainer is still under its chute at 60 s.
const STAGED_MAX_TIME_S = 60;

let cut: FlightResult;
let landed: FlightResult;
let staged: FlightResult;
// Cut off a few seconds past apogee, on the way down.
let falling: FlightResult;

beforeAll(async () => {
  cut = await flyChuteRocket(3);
  landed = await flyChuteRocket();
  falling = await flyChuteRocket(eventTime(landed.events ?? [], 'APOGEE')! + 3);
  staged = await flyTwoStage({ windAverage: 4, maxTime: STAGED_MAX_TIME_S });
});

beforeEach(() => {
  localStorage.clear();
  seedSettings({ units: METRIC_UNITS });
});
afterEach(cleanup);

const wrapper = ({ children }: { children: ReactNode }) => <SettingsProvider>{children}</SettingsProvider>;
/** The Downrange unit every landing view reads distance in. */
const fmtDistance = (east: number, north: number): string => {
  const u = renderHook(() => useUnits(), { wrapper }).result.current;
  return fmtGroundDistance(u.at(unitScope('sim', 'downrange'), 'distance'), Math.hypot(east, north));
};

describe('the kernel flights the views are fed', () => {
  it('cut the short one off in the air, away from the pad, and land the full one', () => {
    expect(hasGroundHit(cut)).toBe(false);
    const p = lastGroundSample(cut.series);
    expect(Math.hypot(p.east, p.north)).toBeGreaterThan(0);
    expect(hasGroundHit(landed)).toBe(true);
    const [sustainer, booster] = flightBranches(staged);
    expect(hasGroundHit(sustainer!)).toBe(false);
    expect(hasGroundHit(booster!)).toBe(true);
  });
});

describe('landedPoint', () => {
  it('is null for a flight the time limit cut off', () => {
    expect(landedPoint(cut)).toBeNull();
  });

  it('is the last finite ground sample of a landed flight', () => {
    expect(landedPoint(landed)).toEqual(lastGroundSample(landed.series));
  });

  it('reads each branch on its own: the booster lands, the sustainer does not', () => {
    const [sustainer, booster] = flightBranches(staged);
    expect(landedPoint(sustainer)).toBeNull();
    expect(landedPoint(booster)).toEqual(lastGroundSample(booster!.series));
  });
});

const envFlight = (result: FlightResult) =>
  ({
    id: 'k1',
    name: 'Sim',
    result,
    launch: { latitudeDeg: 39.7392, longitudeDeg: -104.9903 },
  }) as unknown as ResultFlight;

const landsRow = () => screen.getByText(t('landing.lands')).parentElement!;

describe('the Environment tab landing', () => {
  it('states no landing for a flight cut off by the time limit', () => {
    renderWithProviders(<EnvironmentLanding flight={envFlight(cut)} />);
    const p = lastGroundSample(cut.series);
    expect(landsRow().textContent).toContain(NOTE);
    expect(landsRow().textContent).not.toContain(fmtDistance(p.east, p.north));
  });

  it('puts a landed flight where the kernel last sampled it', () => {
    renderWithProviders(<EnvironmentLanding flight={envFlight(landed)} />);
    const p = lastGroundSample(landed.series);
    expect(landsRow().textContent).toContain(`${fmtDistance(p.east, p.north)}, `);
    expect(landsRow().textContent).not.toContain(NOTE);
  });

  it('lands the booster and not the sustainer', () => {
    renderWithProviders(<EnvironmentLanding flight={envFlight(staged)} />);
    const [sustainer, booster] = flightBranches(staged);
    const row = (name: string) => screen.getByText(t('env.landing.stageLands', { stage: name })).parentElement!;
    expect(row(sustainer!.name).textContent).toContain(NOTE);
    const p = lastGroundSample(booster!.series);
    expect(row(booster!.name).textContent).toContain(`${fmtDistance(p.east, p.north)}, `);
  });
});

const LAUNCH = {
  launchRodLengthM: 1,
  launchRodAngleDeg: 0,
  windAverage: 4,
  windStdDev: 0,
  windDirectionDeg: 0,
  launchAltitudeM: 1800,
  latitudeDeg: 39.05,
  longitudeDeg: -104.8,
  temperatureC: null,
  pressureHPa: null,
} satisfies LaunchConditions;

const readout = () => screen.getByRole('group', { name: t('flight.groundTrackReadout') });

describe('the Ground track', () => {
  const render = (result: FlightResult) =>
    renderWithProviders(
      <GroundTrack
        flight={{ id: 'k1', name: 'Sim', result }}
        latitudeDeg={39.05}
        longitudeDeg={-104.8}
        launch={LAUNCH}
      />,
    );

  it('reads out no landing for a flight cut off by the time limit', () => {
    render(cut);
    const p = lastGroundSample(cut.series);
    expect(readout().textContent).toContain(NOTE);
    expect(readout().textContent).not.toContain(fmtDistance(p.east, p.north));
  });

  it('reads out the kernel landing of a landed flight', () => {
    render(landed);
    const p = lastGroundSample(landed.series);
    expect(readout().textContent).toContain(fmtDistance(p.east, p.north));
    expect(readout().textContent).not.toContain(NOTE);
  });
});

describe('the terrain readout', () => {
  const phase = { boost: '#ff0000', coast: '#00ff00', descent: '#0000ff' };
  const terrain = { on: true, field: {}, scale: 1, status: 'ready', toggle: () => {}, setScale: () => {} } as never;
  const render = (result: FlightResult) => {
    const names = flightBranches(result).map((b) => b.name);
    renderWithProviders(
      <TerrainPanel terrain={terrain} result={result} scene={buildFlightScene(result, phase)} names={names} />,
    );
  };
  const panel = () => screen.getByText(t('flight.terrainLands')).closest('div')!;
  const engineText = (east: number, north: number) => t('flight.terrainEngine', { where: fmtDistance(east, north) });

  it('states no engine landing for a flight cut off by the time limit', () => {
    render(cut);
    const p = lastGroundSample(cut.series);
    expect(panel().textContent).toContain(NOTE);
    expect(panel().textContent).not.toContain(engineText(p.east, p.north));
  });

  it('shows the kernel landing of a landed flight as the engine one', () => {
    render(landed);
    const p = lastGroundSample(landed.series);
    expect(panel().textContent).toContain(engineText(p.east, p.north));
  });

  it('puts a cut-off flight whose descent meets a hill where the 3D path ends, with no engine landing', () => {
    expect(hasGroundHit(falling)).toBe(false);
    const alt = falling.series!.altitude!.filter((a): a is number => a != null);
    // Ground halfway between the kernel's apogee and its last altitude: the descent meets it before the cut-off.
    const hill = (Math.max(...alt) + alt.at(-1)!) / 2;
    const heightAt = () => hill;
    const onHill = rowsOnTerrain(trackRows(falling.series!), heightAt, false).rows.at(-1)!;
    const p = lastGroundSample(falling.series);
    const names = flightBranches(falling).map((b) => b.name);
    renderWithProviders(
      <TerrainPanel
        terrain={terrain}
        result={falling}
        scene={buildFlightScene(falling, phase, heightAt)}
        names={names}
      />,
    );
    expect(panel().textContent).toContain(`${fmtDistance(onHill.east, onHill.north)}, `);
    expect(panel().textContent).toContain(NOTE);
    expect(panel().textContent).not.toContain(engineText(p.east, p.north));
  });
});

describe('the drift sweep', () => {
  const SPEC = normalizeSweepSpec({
    speedMinMs: 2,
    speedMaxMs: 6,
    speedSteps: 2,
    headingSteps: 2,
    headingSpanDeg: 360,
  });

  beforeEach(() => {
    while (st().sims.length > 1) st().deleteSims([st().sims[st().sims.length - 1]!.id]);
    useWorkspaceStore.setState({
      sims: st().sims.map((x) => ({ ...x, result: null })),
      driftSweep: null,
      driftSweepRun: null,
      err: null,
    });
    seatMotor(st().sims[0]!.name, C6);
  });
  const sweep = async (result: FlightResult) => {
    next.result = result;
    await st().runDriftSweep(st().sims[0]!.id, SPEC);
  };

  it('counts no landing for cells the time limit cut off', async () => {
    await sweep(cut);
    expect(st().driftSweep).toBeNull();
    expect(st().err).toBe(t('sweep.noLandings'));
  });

  it('plots a landed cell where the kernel last sampled it', async () => {
    await sweep(landed);
    const p = lastGroundSample(landed.series);
    expect(st().driftSweep!.flown).toBe(4);
    for (const l of st().driftSweep!.landings) expect({ east: l.east, north: l.north }).toEqual(p);
  });

  it('files only the booster, which landed, for a staged cell', async () => {
    await sweep(staged);
    const booster = flightBranches(staged)[1]!;
    const landings = st().driftSweep!.landings;
    expect(landings).toHaveLength(4);
    for (const l of landings) {
      expect(l.branch).toBe(1);
      expect({ east: l.east, north: l.north }).toEqual(lastGroundSample(booster.series));
    }
  });
});

describe('the forecast hours', () => {
  const start = Date.UTC(2026, 9, 5, 0) / 1000;
  const source = {
    provider: 'open-meteo' as const,
    endpoint: 'forecast' as const,
    date: '2026-10-05',
    hour: 6,
    timezone: 'America/Denver',
    latitudeDeg: 40,
    longitudeDeg: -105,
    elevationM: 1500,
    validAt: new Date((start + 6 * 3600) * 1000).toISOString(),
    fetchedAt: new Date(start * 1000).toISOString(),
    groups: ['wind' as const, 'atmosphere' as const],
    elevationApplied: false,
  };

  beforeEach(() => {
    resetWeatherState();
    setWeatherTransport(((url: string) => {
      const body = url.includes('/v1/elevation') ? { elevation: [1500] } : answer(1500, { start, hours: 48 });
      return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
    }) as typeof fetch);
  });
  const fly = (result: FlightResult) => {
    next.result = result;
    return flyForecastHours(
      {
        tree: { components: [] } as never,
        config: { id: 'c', name: null, motors: {} } as never,
        launch: { ...LAUNCH, latitudeDeg: 40, longitudeDeg: -105, weatherSource: source } as never,
        source,
        prefs: { randomSeed: 42 } as never,
        powerClass: 'model',
        flights: 1,
      },
      { now: () => start * 1000 },
    );
  };

  it('has no landing for an hour the time limit cut off', async () => {
    const hours = await fly(cut);
    expect(hours.length).toBeGreaterThan(0);
    for (const h of hours) expect(h.landings).toEqual([null]);
  });

  it('lands each hour where the kernel last sampled it', async () => {
    const hours = await fly(landed);
    for (const h of hours) expect(h.landings).toEqual([lastGroundSample(landed.series)]);
  });

  it('maps the hours that landed though the flown flight did not', async () => {
    next.result = landed;
    const st0 = st();
    const weatherSource = source;
    const sim = {
      ...st0.sims[0]!,
      launch: { ...st0.sims[0]!.launch, ...LAUNCH, latitudeDeg: 40, longitudeDeg: -105, weatherSource },
    };
    const key = resultKey(st0.tree, configOf(st0.configs, sim), sim, st0.simPrefs);
    useWorkspaceStore.setState({ sims: [{ ...sim, result: cut, resultKey: key }] });
    const flight = {
      id: sim.id,
      name: 'Sim',
      result: cut,
      launch: { latitudeDeg: 40, longitudeDeg: -105, weatherSource },
    } as unknown as ResultFlight;
    renderWithProviders(<EnvironmentLanding flight={flight} />);
    fireEvent.click(screen.getByRole('button', { name: t('env.landing.flyHours') }));
    const map = await screen.findByRole('img', { name: t('landing.mapLabelSamples') });
    const rows = screen.getAllByRole('row').slice(1);
    const p = lastGroundSample(landed.series);
    for (const row of rows) expect(row.textContent).toContain(fmtDistance(p.east, p.north));
    // One dot per hour that landed, and no ring for the flown flight, which did not.
    const circles = [...map.querySelectorAll('circle')];
    expect(circles.filter((c) => c.getAttribute('r') === '2.8')).toHaveLength(rows.length);
    expect(circles.filter((c) => c.getAttribute('r') === '5')).toHaveLength(0);
  });

  it('lands the booster and not the sustainer of a staged hour', async () => {
    const hours = await fly(staged);
    const booster = flightBranches(staged)[1]!;
    for (const h of hours) expect(h.landings).toEqual([null, lastGroundSample(booster.series)]);
  });
});
