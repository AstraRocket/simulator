// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const flyForecastHours = vi.hoisted(() => vi.fn(async () => []));
vi.mock('../../../../src/services/flight/forecastHours', async (orig) => ({
  ...(await orig<typeof import('../../../../src/services/flight/forecastHours')>()),
  flyForecastHours,
}));

import { EnvironmentLanding } from '../../../../src/components/canvas/environment/EnvironmentLanding';
import { clearLandingHours, setLandingFlights } from '../../../../src/state/landingZoneStore';
import { LANDING_FLIGHTS } from '../../../../src/services/landing/landingFlights';
import { renderWithProviders, seedSettings } from '../../../testing/renderWithProviders';
import { resultKey, type ResultFlight } from '../../../../src/services/flight/simulations';
import { configOf, useWorkspaceStore } from '../../../../src/state/store';
import { NO_VALUE } from '../../../../src/i18n/noValue';

const flight = {
  id: 's1',
  name: 'Sim',
  result: { events: [{ type: 'GROUND_HIT', time: 1 }], series: { time: [0, 1], Px: [0, 300], Py: [0, 400] } },
  launch: { latitudeDeg: 39.7392, longitudeDeg: -104.9903 },
} as unknown as ResultFlight;

afterEach(clearLandingHours);

describe('EnvironmentLanding', () => {
  beforeEach(() => localStorage.clear());

  it('reads the landing distance in the Downrange unit', () => {
    seedSettings({ unitOverrides: { 'sim.downrange': 'ft' } });
    renderWithProviders(<EnvironmentLanding flight={flight} />);
    // 500 m from the pad is 1,640 ft, at 0 decimals past 100.
    expect(screen.getByText(/^1,640 ft, /)).toBeTruthy();
  });
});

describe('EnvironmentLanding with nothing to place', () => {
  it('says the launch needs a site, or that there is no track', () => {
    const { unmount } = renderWithProviders(<EnvironmentLanding flight={{ ...flight, launch: {} } as never} />);
    expect(screen.getByText(/^Give the launch a latitude and longitude/)).toBeTruthy();
    unmount();
    const still = { ...flight, result: { events: [], series: { time: [0] } } };
    renderWithProviders(<EnvironmentLanding flight={still as never} />);
    expect(screen.getByText('This flight has no horizontal track to draw.')).toBeTruthy();
  });
});

describe('EnvironmentLanding bearing', () => {
  beforeEach(() => localStorage.clear());

  it('prints the landing bearing in the angle unit', () => {
    seedSettings({ units: { angle: 'rad' } });
    renderWithProviders(<EnvironmentLanding flight={flight} />);
    // 300 m east and 400 m north of the pad: 36.87 degrees.
    expect(screen.getByText(/^500 m, 0.64 rad/)).toBeTruthy();
  });
});

describe('EnvironmentLanding coordinates', () => {
  beforeEach(() => localStorage.clear());

  it('prints the latitude and longitude the kernel recorded at landing', () => {
    const kernel = {
      ...flight,
      result: {
        events: [{ type: 'GROUND_HIT', time: 1 }],
        series: { time: [0, 1], Px: [0, 300], Py: [0, 400], φ: [39.7392, 39.75], λ: [-104.9903, -104.95] },
      },
    } as unknown as ResultFlight;
    renderWithProviders(<EnvironmentLanding flight={kernel} />);
    expect(screen.getByText('39.75000° N, 104.95000° W')).toBeTruthy();
  });

  it('shows no coordinate for a result that carries no kernel latitude and longitude', () => {
    renderWithProviders(<EnvironmentLanding flight={flight} />);
    const row = screen.getByText('Lands at').parentElement!;
    const [value, detail] = Array.from(row.querySelectorAll('dd')).map((dd) => dd.textContent);
    expect(value).toBe(NO_VALUE);
    expect(detail).toMatch(/^500 m, /);
    expect(screen.queryByText(/° [NS], .*° [EW]/)).toBeNull();
  });
});

describe('EnvironmentLanding forecast hours', () => {
  beforeEach(() => localStorage.clear());

  it('waits for a fresh run when the result is outdated', () => {
    const st = useWorkspaceStore.getState();
    useWorkspaceStore.setState({
      sims: [{ ...st.sims[0]!, id: 's1', result: {} as never, resultKey: undefined }],
    });
    const forecast = {
      ...flight,
      launch: { ...flight.launch, weatherSource: { endpoint: 'forecast', timezone: 'UTC' } },
    } as unknown as ResultFlight;
    renderWithProviders(<EnvironmentLanding flight={forecast} />);
    const btn = screen.getByRole('button', { name: 'Fly the hours around this forecast' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(screen.getByText(/outdated/i)).toBeTruthy();
  });
});

describe('EnvironmentLanding forecast hours preferences', () => {
  beforeEach(() => localStorage.clear());

  it('flies with the length unit a run uses', async () => {
    flyForecastHours.mockClear();
    const st = useWorkspaceStore.getState();
    const simPrefs = { ...st.simPrefs, lengthUnit: 'in' };
    const weatherSource = { endpoint: 'forecast', timezone: 'UTC' };
    const sim = { ...st.sims[0]!, id: 's1', launch: { ...st.sims[0]!.launch, weatherSource } } as never;
    const key = resultKey(st.tree, configOf(st.configs, sim), sim, simPrefs);
    useWorkspaceStore.setState({ simPrefs, sims: [{ ...(sim as object), result: {}, resultKey: key } as never] });
    const forecast = {
      ...flight,
      launch: { ...flight.launch, weatherSource },
    } as unknown as ResultFlight;
    renderWithProviders(<EnvironmentLanding flight={forecast} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fly the hours around this forecast' }));
    await waitFor(() => expect(flyForecastHours).toHaveBeenCalledTimes(1));
    const [q] = flyForecastHours.mock.calls[0] as unknown as [{ prefs: { lengthUnit?: string } }];
    expect(q.prefs.lengthUnit).toBe('in');
  });
});

describe('EnvironmentLanding flown hour', () => {
  beforeEach(() => localStorage.clear());

  it('names the hour this flight used', async () => {
    flyForecastHours.mockClear();
    const hour = (offset: number) => ({ offset, validMs: Date.UTC(2026, 9, 10, 12 + offset), landings: [null] });
    flyForecastHours.mockResolvedValueOnce([hour(-1), hour(0), hour(1)] as never);
    const st = useWorkspaceStore.getState();
    const weatherSource = { endpoint: 'forecast', timezone: 'UTC' };
    const sim = { ...st.sims[0]!, id: 's1', launch: { ...st.sims[0]!.launch, weatherSource } } as never;
    const key = resultKey(st.tree, configOf(st.configs, sim), sim, st.simPrefs);
    useWorkspaceStore.setState({ sims: [{ ...(sim as object), result: {}, resultKey: key } as never] });
    const forecast = { ...flight, launch: { ...flight.launch, weatherSource } } as unknown as ResultFlight;
    renderWithProviders(<EnvironmentLanding flight={forecast} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fly the hours around this forecast' }));
    const marks = await screen.findAllByText('(this flight)');
    expect(marks).toHaveLength(1);
    expect(marks[0]!.closest('tr')!.className).toContain('text-accent-300');
  });

  it('says an hour that did not land so, with no distance or bearing', async () => {
    flyForecastHours.mockClear();
    flyForecastHours.mockResolvedValueOnce([
      { offset: 0, validMs: Date.UTC(2026, 9, 10, 12), landings: [null] },
    ] as never);
    const st = useWorkspaceStore.getState();
    const weatherSource = { endpoint: 'forecast', timezone: 'UTC' };
    const sim = { ...st.sims[0]!, id: 's1', launch: { ...st.sims[0]!.launch, weatherSource } } as never;
    const key = resultKey(st.tree, configOf(st.configs, sim), sim, st.simPrefs);
    useWorkspaceStore.setState({ sims: [{ ...(sim as object), result: {}, resultKey: key } as never] });
    const forecast = { ...flight, launch: { ...flight.launch, weatherSource } } as unknown as ResultFlight;
    renderWithProviders(<EnvironmentLanding flight={forecast} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fly the hours around this forecast' }));
    const cell = await screen.findByText('Did not land within Max sim time');
    expect(cell.closest('td')!.colSpan).toBe(2);
    expect(cell.closest('tr')!.textContent).not.toContain(NO_VALUE);
  });

  it('lists each safety code an hour breaks as a reason of its own', async () => {
    flyForecastHours.mockClear();
    const outsideLimits = [
      { field: 'windSpeed', value: 12, limit: 9, powerClass: 'model' },
      { field: 'rodAngle', value: 0.6, limit: 0.52, powerClass: 'model' },
    ];
    flyForecastHours.mockResolvedValueOnce([
      { offset: 0, validMs: Date.UTC(2026, 9, 10, 12), landings: [], outsideLimits },
    ] as never);
    const st = useWorkspaceStore.getState();
    const weatherSource = { endpoint: 'forecast', timezone: 'UTC' };
    const sim = { ...st.sims[0]!, id: 's1', launch: { ...st.sims[0]!.launch, weatherSource } } as never;
    const key = resultKey(st.tree, configOf(st.configs, sim), sim, st.simPrefs);
    useWorkspaceStore.setState({ sims: [{ ...(sim as object), result: {}, resultKey: key } as never] });
    const forecast = { ...flight, launch: { ...flight.launch, weatherSource } } as unknown as ResultFlight;
    renderWithProviders(<EnvironmentLanding flight={forecast} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fly the hours around this forecast' }));
    const wind = await screen.findByText('Not flown: wind over the safety limit');
    const angle = screen.getByText('Not flown: launch angle over the safety limit');
    expect(wind).not.toBe(angle);
    expect(wind.closest('td')!.textContent).not.toContain(';');
  });
});

describe('EnvironmentLanding flights', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => setLandingFlights(LANDING_FLIGHTS.start));

  it('flies the hours with the one count both buttons share, and shows no other', async () => {
    flyForecastHours.mockClear();
    const st = useWorkspaceStore.getState();
    const weatherSource = { endpoint: 'forecast', timezone: 'UTC' };
    const sim = { ...st.sims[0]!, id: 's1', launch: { ...st.sims[0]!.launch, weatherSource } } as never;
    const key = resultKey(st.tree, configOf(st.configs, sim), sim, st.simPrefs);
    useWorkspaceStore.setState({ sims: [{ ...(sim as object), result: {}, resultKey: key } as never] });
    const forecast = { ...flight, launch: { ...flight.launch, weatherSource } } as unknown as ResultFlight;
    renderWithProviders(<EnvironmentLanding flight={forecast} />);
    const box = screen.getByRole('spinbutton', { name: 'Flights' }) as HTMLInputElement;
    expect(box.value).toBe('124');
    expect(screen.queryByText(/\d flights$/)).toBeNull();
    const slider = box.parentElement!.querySelector('input[type="range"]') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '200' } });
    expect(box.value).toBe('200');
    fireEvent.change(box, { target: { value: '50' } });
    expect(slider.value).toBe('50');
    fireEvent.click(screen.getByRole('button', { name: 'Fly the hours around this forecast' }));
    await waitFor(() => expect(flyForecastHours).toHaveBeenCalledTimes(1));
    const [q] = flyForecastHours.mock.calls[0] as unknown as [{ flights: number }];
    expect(q.flights).toBe(50);
  });
});
