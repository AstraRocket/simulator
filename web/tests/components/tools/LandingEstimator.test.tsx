// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { ConfirmDialog } from '../../../src/components/common/ConfirmDialog';
import { LandingEstimator } from '../../../src/components/tools/LandingEstimator';
import { forgetLandingEstimator } from '../../../src/components/tools/landingEstimatorMemory';
import type { DescentPath3D } from '../../../src/components/canvas/flight3d/DescentPath3D';
import { setLandingFlights, setLandingIn3d } from '../../../src/state/landingZoneStore';
import { LANDING_FLIGHTS } from '../../../src/services/landing/landingFlights';
import { minutesSeconds } from '../../../src/components/tools/minutesSeconds';
import { renderWithProviders, seedSettings } from '../../testing/renderWithProviders';
import { answer } from '../../testing/openMeteoFixture';
import { ensembleAnswer } from '../../testing/altimeterCloudFixture';
import { resetAltimeterCloud } from '../../../src/services/altimeterCloud/altimeterCloud';
import { resetWeatherState, setWeatherTransport } from '../../../src/services/weather/openMeteo';

const mapSites = vi.hoisted(() => [] as { lat: number; lon: number }[]);
vi.mock('../../../src/components/common/map/LandingMap', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../src/components/common/map/LandingMap')>();
  return {
    LandingMap: (p: Parameters<typeof real.LandingMap>[0]) => {
      mapSites.push({ lat: p.latitudeDeg, lon: p.longitudeDeg });
      return real.LandingMap(p);
    },
  };
});

// WebGL does not run under jsdom: the view stands in as what it was handed.
const broken = vi.hoisted(() => ({ view: false }));
vi.mock('../../../src/components/canvas/flight3d/DescentPath3D', () => ({
  DescentPath3D: (p: Parameters<typeof DescentPath3D>[0]) => {
    if (broken.view) throw new Error('no such view');
    return (
      <div data-testid="descent">
        {[p.path[0]!.aglM, p.samples.length, p.zones?.length, p.zones?.[0]?.lines.length, p.hours.length].join(' ')}
      </div>
    );
  },
}));

const altimeterCloud = vi.hoisted(() => ({ reply: (_url: URL): unknown => ({ success: false }) }));
vi.mock('../../../src/services/weather/anonymousFetch', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/weather/anonymousFetch')>()),
  anonymousGet: async (url: string) => ({ status: 200, text: JSON.stringify(altimeterCloud.reply(new URL(url))) }),
}));

const estimator = (
  <>
    <ConfirmDialog />
    <LandingEstimator />
  </>
);
const pressEstimate = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Estimate landing' }));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Estimate landing' }));
};

beforeEach(() => {
  altimeterCloud.reply = () => ({ success: false });
  resetAltimeterCloud();
  mapSites.length = 0;
  resetWeatherState();
  forgetLandingEstimator();
  setLandingIn3d(false);
  setWeatherTransport(((url: string) => {
    const u = new URL(url);
    const body =
      u.pathname === '/v1/elevation'
        ? {
            elevation: u.searchParams
              .get('longitude')!
              .split(',')
              .map(() => 3),
          }
        : answer(Number(u.searchParams.get('elevation') ?? 0), {
            start: Math.floor(Date.now() / 3_600_000) * 3600 - 86_400,
            hours: 96,
          });
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  }) as typeof fetch);
});
afterEach(() => {
  setWeatherTransport(null);
  broken.view = false;
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('LandingEstimator', () => {
  it('starts from a single chute, and gives a drogue its own faster rate', () => {
    renderWithProviders(estimator);
    expect((screen.getByLabelText('Descent rate') as HTMLInputElement).value).toBe('6');
    fireEvent.click(screen.getByRole('radio', { name: 'Dual' }));
    expect((screen.getByLabelText('Drogue descent rate') as HTMLInputElement).value).toBe('25');
    expect((screen.getByLabelText('Main descent rate') as HTMLInputElement).value).toBe('6');
    expect(screen.getByLabelText('Main opens above the pad at')).toBeTruthy();
  });

  it('says the main must open below apogee, and will not estimate until it does', () => {
    renderWithProviders(estimator);
    fireEvent.click(screen.getByRole('radio', { name: 'Dual' }));
    fireEvent.change(screen.getByLabelText('Main opens above the pad at'), { target: { value: '400' } });
    expect(screen.getByText('The main has to open below apogee.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Estimate landing' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('estimates, and labels the result an estimate with its credit', async () => {
    renderWithProviders(estimator);
    pressEstimate();
    await screen.findByText('Lands at');
    expect(
      screen.getByRole('img', { name: /^Landing estimate seen from above, landing .* from the pad$/ }),
    ).toBeTruthy();
    expect(
      screen.getByText(/^An estimate from typed descent rates\. The zone covers 135 descents: 5 forecast hours/),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toBeTruthy();
  });
});

it('asks first, naming the limit, and estimates nothing on Cancel', () => {
  const reply = vi.fn(() => ({ success: false }));
  altimeterCloud.reply = reply;
  renderWithProviders(estimator);
  fireEvent.click(screen.getByRole('button', { name: 'Estimate landing' }));
  expect(screen.getByRole('alertdialog').textContent).toContain('about 3 in 5 minutes');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByText(/^Set the site, the hour and the flight/)).toBeTruthy();
  expect(reply).not.toHaveBeenCalled();
});

it('labels where each hour lands, on the map and in a table, and turns them or the zone off', async () => {
  const { container } = renderWithProviders(estimator);
  pressEstimate();
  await screen.findByText('Lands at');
  const labels = () => container.querySelectorAll('[data-hour-landings] text').length;
  const dots = () => container.querySelectorAll('circle[r="1.6"]').length;
  expect(labels()).toBe(5);
  expect(dots()).toBe(135);
  expect(screen.getByRole('row', { name: /\(the hour you chose\)/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Landings by hour' }));
  expect([labels(), dots()]).toEqual([0, 135]);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Landings by hour' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Landing zone' }));
  expect([labels(), dots()]).toEqual([5, 0]);
});

it('shows the same estimate in 3D and back, with the ellipse for a zone', async () => {
  renderWithProviders(estimator);
  pressEstimate();
  await screen.findByText('Lands at');
  fireEvent.click(screen.getByRole('button', { name: '3D' }));
  expect((await screen.findByTestId('descent')).textContent).toBe('300 135 1 72 5');
  expect(screen.queryByRole('img', { name: /seen from above/ })).toBeNull();
  act(() => setLandingIn3d(false));
  expect(screen.getByRole('img', { name: /seen from above/ })).toBeTruthy();
});

it('offers the 2D map where the 3D view fails, which a reload would open again', async () => {
  broken.view = true;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  renderWithProviders(estimator);
  pressEstimate();
  await screen.findByText('Lands at');
  fireEvent.click(screen.getByRole('button', { name: '3D' }));
  await screen.findByText('no such view');
  fireEvent.click(screen.getByRole('button', { name: '2D' }));
  expect(screen.getByRole('img', { name: /seen from above/ })).toBeTruthy();
});

describe('with an ensemble forecast', () => {
  afterEach(() => setLandingFlights(LANDING_FLIGHTS.start));

  it('flies its winds in place of the fixed changes, and gives the hazards under the landings', async () => {
    // Five descent rates under each of the three winds the fixture holds.
    setLandingFlights(15);
    const hour = Math.floor(Date.now() / 3_600_000) * 3600;
    altimeterCloud.reply = (url) =>
      url.pathname === '/api/weather/'
        ? ensembleAnswer([hour], [2, 4, 6])
        : url.pathname === '/api/turbines/'
          ? { success: true, built: true, turbines: [] }
          : { success: false };
    renderWithProviders(estimator);
    pressEstimate();
    await screen.findByText('Lands at');
    expect(screen.getByText(/The zone covers 15 descents: 3 ensemble winds/)).toBeTruthy();
    expect(screen.getByText('90% land within')).toBeTruthy();
    expect(screen.queryByText('Landing zone (2σ)')).toBeNull();
    expect(screen.getByRole('row', { name: 'Wind turbines 0%' })).toBeTruthy();
    expect(screen.getByRole('row', { name: 'Water no data' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Data from AltimeterCloud.com' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '3D' }));
    expect((await screen.findByTestId('descent')).textContent).toMatch(/^300 15 3 \d+ 5$/);
  });

  it('says the estimate is outdated once Flights changes', async () => {
    const hour = Math.floor(Date.now() / 3_600_000) * 3600;
    altimeterCloud.reply = (url) =>
      url.pathname === '/api/weather/' ? ensembleAnswer([hour], [2, 4, 6]) : { success: false };
    renderWithProviders(estimator);
    pressEstimate();
    await screen.findByText('Lands at');
    expect(screen.queryByText(/have changed since this estimate/)).toBeNull();
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Flights' }), { target: { value: '60' } });
    expect(screen.getByText(/descent rates or flights have changed since this estimate/)).toBeTruthy();
  });

  it('says so when the hazards cannot be fetched, and keeps the estimate', async () => {
    renderWithProviders(estimator);
    pressEstimate();
    await screen.findByText('Landing zone (2σ)');
    expect(screen.getByText('The hazards under the landings could not be fetched.')).toBeTruthy();
  });
});

it('prints the landing bearing in the angle unit', async () => {
  seedSettings({ units: { angle: 'rad' } });
  renderWithProviders(estimator);
  pressEstimate();
  await screen.findByText('Lands at');
  expect(screen.getByText('Bearing from the pad', { selector: 'dt' }).nextElementSibling?.textContent).toMatch(
    /^[\d.,]+ rad$/,
  );
});

const OUTDATED = /have changed since this estimate/;

describe('a result after its inputs change', () => {
  const estimate = async () => {
    pressEstimate();
    await screen.findByText('Lands at');
  };

  it('stays drawn over the site it was computed for, and says the site moved', async () => {
    renderWithProviders(estimator);
    await estimate();
    const at = mapSites.at(-1)!;
    expect(screen.queryByText(OUTDATED)).toBeNull();

    fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: String(at.lat + 1) } });

    expect(mapSites.at(-1)).toEqual(at);
    expect(screen.getByText(OUTDATED)).toBeTruthy();
  });

  it('keeps a real site under the map when a coordinate is cleared', async () => {
    renderWithProviders(estimator);
    await estimate();
    const at = mapSites.at(-1)!;

    fireEvent.change(screen.getByLabelText('Longitude'), { target: { value: '' } });

    expect(mapSites.at(-1)).toEqual(at);
    expect(Number.isFinite(mapSites.at(-1)!.lon)).toBe(true);
    expect(screen.getByText(OUTDATED)).toBeTruthy();
  });

  it('says so when the apogee or a descent rate changes, and not when it is put back', async () => {
    renderWithProviders(estimator);
    await estimate();
    const apogee = screen.getByLabelText('Apogee above the pad');

    fireEvent.change(apogee, { target: { value: '400' } });
    expect(screen.getByText(OUTDATED)).toBeTruthy();
    fireEvent.change(apogee, { target: { value: '300' } });
    expect(screen.queryByText(OUTDATED)).toBeNull();

    fireEvent.change(screen.getByLabelText('Descent rate'), { target: { value: '7' } });
    expect(screen.getByText(OUTDATED)).toBeTruthy();
  });

  it('clears the mark when estimated again', async () => {
    renderWithProviders(estimator);
    await estimate();
    fireEvent.change(screen.getByLabelText('Descent rate'), { target: { value: '7' } });
    expect(screen.getByText(OUTDATED)).toBeTruthy();

    await estimate();
    expect(screen.queryByText(OUTDATED)).toBeNull();
  });
});

describe('the descent time', () => {
  it('rounds to the second before splitting, so a minute never reads :60', () => {
    expect(minutesSeconds(119.6)).toBe('2:00');
    expect(minutesSeconds(59.5)).toBe('1:00');
    expect(minutesSeconds(65.2)).toBe('1:05');
  });
});

it("prints the ground elevation at landing in the site elevation field's unit", async () => {
  seedSettings({ unitOverrides: { 'launch.altitude': 'ft' } });
  renderWithProviders(estimator);
  pressEstimate();
  await screen.findByText('Lands at');
  // The terrain fixture serves 3 m everywhere: 9.8 ft.
  expect(screen.getByText('Ground at landing').nextElementSibling?.textContent).toMatch(/^9\.8 ft$/);
});
