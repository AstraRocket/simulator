// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { ensembleAnswer } from '../../../testing/altimeterCloudFixture';

const VALID = Date.UTC(2026, 9, 10, 12) / 1000;
const fake = vi.hoisted(() => ({ reply: (_url: URL): unknown => null, fly: async (): Promise<unknown> => null }));
vi.mock('../../../../src/services/weather/anonymousFetch', async (orig) => ({
  ...(await orig<typeof import('../../../../src/services/weather/anonymousFetch')>()),
  anonymousGet: async (url: string) => ({ status: 200, text: JSON.stringify(fake.reply(new URL(url))) }),
}));
vi.mock('../../../../src/engine/simClient', async (orig) => ({
  ...(await orig<typeof import('../../../../src/engine/simClient')>()),
  simulateInWorker: () => fake.fly(),
}));

vi.mock('../../../../src/components/canvas/flight3d/FlightPath3D', () => ({
  FlightPath3D: ({ opening }: { opening: { view: string; tracked: number; lead: ReactNode } }) => (
    <div>
      <p>
        {opening.view} {opening.tracked}
      </p>
      {opening.lead}
    </div>
  ),
}));

import { EnvironmentLandingZone } from '../../../../src/components/canvas/environment/EnvironmentLandingZone';
import { ConfirmDialog } from '../../../../src/components/common/ConfirmDialog';
import { LandingResults } from '../../../../src/components/canvas/environment/LandingResults';
import { LANDING_FLIGHTS } from '../../../../src/services/landing/landingFlights';
import { resetAltimeterCloud } from '../../../../src/services/altimeterCloud/altimeterCloud';
import {
  clearLandingHours,
  clearLandingZone,
  setLandingHours,
  setLandingFlights,
  setLandingIn3d,
} from '../../../../src/state/landingZoneStore';
import {
  groundImagery,
  groundTerrain,
  rememberGroundImagery,
  rememberGroundTerrain,
} from '../../../../src/services/map/tileLayer';
import { altimeterCloudKeyStore } from '../../../../src/services/altimeterCloud/altimeterCloudKey';
import { useHelpStore } from '../../../../src/state/helpStore';
import { useWorkspaceStore } from '../../../../src/state/store';
import { readSettings, renderWithProviders } from '../../../testing/renderWithProviders';
import type { ResultFlight } from '../../../../src/services/flight/simulations';

const landed = { events: [{ type: 'GROUND_HIT', time: 1 }], series: { time: [0, 1], Px: [0, 300], Py: [0, 400] } };
const flight = { id: 's1', name: 'Sim', result: landed, launch: {} } as unknown as ResultFlight;
const source = {
  endpoint: 'forecast',
  timezone: 'UTC',
  date: '2026-10-10',
  hour: 12,
  validAt: new Date(VALID * 1000).toISOString(),
  latitudeDeg: 40,
  longitudeDeg: -105,
} as never;

const landingView = (
  <>
    <ConfirmDialog />
    <EnvironmentLandingZone flight={flight} source={source} outdated={false} />
    <LandingResults flight={flight} latitudeDeg={40} longitudeDeg={-105} timezone="UTC" controls={null} />
  </>
);

const ask = () => {
  const st = useWorkspaceStore.getState();
  const launch = { ...st.sims[0]!.launch, launchAltitudeM: 0, latitudeDeg: 40, longitudeDeg: -105 };
  useWorkspaceStore.setState({ sims: [{ ...st.sims[0]!, id: 's1', launch }] });
  const shown = renderWithProviders(landingView);
  fireEvent.click(screen.getByRole('button', { name: 'Predict the landing zone' }));
  return shown;
};
const show = () => {
  const shown = ask();
  fireEvent.click(screen.getByRole('button', { name: 'Predict' }));
  return shown;
};

beforeEach(() => {
  resetAltimeterCloud();
  // Four under each of the three winds the fixture holds.
  setLandingFlights(12);
  fake.fly = async () => landed;
  fake.reply = (url) =>
    url.pathname === '/api/weather/'
      ? ensembleAnswer([VALID], [1, 2, 3])
      : { success: true, built: true, turbines: [] };
});
afterEach(() => {
  clearLandingZone();
  clearLandingHours();
  setLandingIn3d(false);
  setLandingFlights(LANDING_FLIGHTS.start);
  rememberGroundImagery(false);
  rememberGroundTerrain(false);
  localStorage.clear();
});

describe('EnvironmentLandingZone', () => {
  it('flies the ensemble and gives the zone and the hazards under it', async () => {
    show();
    expect(await screen.findByText(/^12 flights under 3 ensemble winds/)).toBeTruthy();
    expect(screen.getByText('90% land within')).toBeTruthy();
    expect(screen.getByRole('row', { name: 'Wind turbines 0%' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Data from AltimeterCloud.com' })).toBeTruthy();
  });

  it('switches the map to the 3D path on its Landscape camera, fetching no ground until then', async () => {
    const first = show();
    await screen.findByText('90% land within');
    expect([groundImagery(), groundTerrain()]).toEqual([false, false]);
    fireEvent.click(screen.getByRole('button', { name: '3D' }));
    expect(await screen.findByText('landscape 0')).toBeTruthy();
    expect([groundImagery(), groundTerrain()]).toEqual([true, true]);
    expect(screen.getByText('90% land within')).toBeTruthy();

    // Still in 3D when the view is opened again.
    first.unmount();
    renderWithProviders(landingView);
    expect(await screen.findByText('landscape 0')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '2D' }));
    expect(screen.getByRole('checkbox', { name: 'Show hazards on the map' })).toBeTruthy();
  });

  it('shows the hours and the zone on one map, both, either one, and remembers which', async () => {
    const hour = (offset: number) => ({
      offset,
      validMs: (VALID + offset * 3600) * 1000,
      landings: [{ east: 300 + 40 * offset, north: 400 }],
    });
    const { container } = show();
    await screen.findByText('90% land within');
    const switchOf = (name: string) => screen.queryByRole<HTMLInputElement>('checkbox', { name });
    // With only the zone there is nothing to choose between.
    expect(switchOf('Landing zone')).toBeNull();

    act(() => setLandingHours(landed, { kind: 'done', hours: [-1, 0, 1].map(hour), timezone: 'UTC' }));
    expect(screen.getAllByRole('img', { name: /seen from above/ })).toHaveLength(1);
    const labels = () => [...container.querySelectorAll('[data-hour-landings] text')].map((e) => e.textContent);
    const zoneDots = () => container.querySelectorAll('circle[r="1.6"]').length;
    expect(labels()).toEqual(['11:00 AM', '12:00 PM', '01:00 PM']);
    expect(zoneDots()).toBeGreaterThan(0);

    fireEvent.click(switchOf('Landings by hour')!);
    expect(labels()).toEqual([]);
    expect(readSettings()['landingHours']).toBe(false);
    fireEvent.click(switchOf('Landings by hour')!);
    fireEvent.click(switchOf('Landing zone')!);
    expect(zoneDots()).toBe(0);
    expect(labels()).toHaveLength(3);
    expect(readSettings()['flightZone']).toBe(false);
  });

  it('asks first, with the limit that applies, and asks the service nothing on Cancel', () => {
    const reply = vi.fn(() => null);
    fake.reply = reply;
    const first = ask();
    expect(screen.getByRole('alertdialog').textContent).toContain('about 3 in 5 minutes and 20 in an hour');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    first.unmount();

    altimeterCloudKeyStore.write('mine');
    ask();
    expect(screen.getByRole('alertdialog').textContent).toContain('about 10 in 5 minutes and 66 in an hour');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(reply).not.toHaveBeenCalled();
  });

  it('suggests a key while there is none, and Help says how to get one', () => {
    renderWithProviders(landingView);
    expect(screen.getByText(/^Add your own free AltimeterCloud key/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'How to get one' }));
    expect(useHelpStore.getState().page).toBe('settings#altimetercloud-key');
    act(() => useHelpStore.getState().closeHelp());
    act(() => void altimeterCloudKeyStore.write('mine'));
    expect(screen.queryByText(/^Add your own free AltimeterCloud key/)).toBeNull();
  });

  it('says when the limit is used up, not that no ensemble is held', async () => {
    fake.reply = () => ({ success: false, error: { code: '429' } });
    show();
    expect(await screen.findByText(/^AltimeterCloud’s limit is used up for now/)).toBeTruthy();
    expect(screen.queryByText(/^No ensemble forecast/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Predict the landing zone' })).toBeTruthy();
  });

  it('says where the ensemble is held when there is none here', async () => {
    fake.reply = () => ({ success: true, gefs: { available: false } });
    show();
    expect(await screen.findByText(/^No ensemble forecast could be fetched/)).toBeTruthy();
  });

  it('keeps a finished prediction for the 3D path, and drops one left unfinished', async () => {
    const first = show();
    await screen.findByText('90% land within');
    first.unmount();
    renderWithProviders(landingView).unmount();
    const again = renderWithProviders(landingView);
    expect(screen.getByText('90% land within')).toBeTruthy();
    again.unmount();

    fake.fly = () => new Promise(() => {});
    const second = show();
    expect(await screen.findByRole('button', { name: 'Cancel' })).toBeTruthy();
    second.unmount();
    renderWithProviders(landingView);
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  it('can be canceled, and goes back to the button', async () => {
    fake.fly = () => new Promise(() => {});
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('button', { name: 'Predict the landing zone' })).toBeTruthy();
  });
});
