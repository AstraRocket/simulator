// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { FlightResult, RocketTree } from '../../../../src/engine/types';
import { readSettings, renderWithProviders } from '../../../testing/renderWithProviders';

// jsdom has no WebGL, so only the HTML controls mount.
vi.mock('@react-three/fiber', () => ({
  Canvas: () => null,
  useFrame: () => {},
  useThree: () => ({}),
}));
vi.mock('@react-three/drei', () => ({ OrbitControls: () => null, Line: () => null, Html: () => null }));

// The real recorder, with the naming callback it is handed kept for the test to call.
const naming = vi.hoisted(() => ({ current: null as null | (() => { base: string; title: string }) }));
vi.mock('../../../../src/components/canvas/flight3d/useFlightRecorder', async (orig) => {
  const real = await orig<typeof import('../../../../src/components/canvas/flight3d/useFlightRecorder')>();
  return {
    ...real,
    useFlightRecorder: (...args: Parameters<typeof real.useFlightRecorder>) => {
      naming.current = args[3];
      return real.useFlightRecorder(...args);
    },
  };
});

const { FlightPath3D } = await import('../../../../src/components/canvas/flight3d/FlightPath3D');
const { clearLandingZone, setLandingZone } = await import('../../../../src/state/landingZoneStore');
const { useWorkspaceStore } = await import('../../../../src/state/store');

afterEach(cleanup);

const result = {
  summary: { timeToApogee: 2 },
  events: [],
  series: {
    time: [0, 1, 2, 3, 4],
    altitude: [0, 50, 80, 50, 0],
    velocity: [0, 40, 0, -20, -5],
    Px: [0, 1, 2, 3, 4],
    Py: [0, 1, 2, 3, 4],
  },
} as unknown as FlightResult;
const tree = { name: 'T', components: [] } as unknown as RocketTree;

const pointerReachable = (el: Element): boolean => {
  for (let n: Element | null = el; n; n = n.parentElement) {
    if (n.classList.contains('pointer-events-auto')) return true;
    if (n.classList.contains('pointer-events-none')) return false;
  }
  return true;
};

describe('the Landscape camera', () => {
  const launch = { windLevels: [], windAverage: 5, windDirectionDeg: 270 };
  const camera = () => screen.getByRole('option', { name: 'Landscape' }).closest('select')!;
  const open = () => {
    renderWithProviders(
      <FlightPath3D result={result} tree={tree} latitudeDeg={40} longitudeDeg={-105} launch={launch as never} />,
    );
    fireEvent.change(camera(), { target: { value: 'landscape' } });
  };
  const predict = () =>
    act(() =>
      setLandingZone(result, {
        kind: 'done',
        validUnix: 0,
        flights: { landings: [[{ east: 1, north: 1 }]], winds: 1, refused: 0, flights: 4 },
        outlooks: {
          bodies: [{ zones: [], radius90M: 1, hazards: null }],
          hazardMap: { kinds: ['water'], center: { east: 0, north: 0 }, halfM: 10, at: () => [] },
        },
      }),
    );
  afterEach(() => {
    clearLandingZone();
    localStorage.clear();
  });

  it('turns on the imagery and the terrain, which can be turned off again', () => {
    open();
    const satellite = screen.getByRole('button', { name: 'Satellite' });
    expect(satellite.getAttribute('aria-pressed')).toBe('true');
    const terrain = screen.getByRole('button', { name: /terrain/i });
    expect(terrain.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(terrain);
    expect(terrain.getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps a layer already chosen', () => {
    localStorage.clear();
    renderWithProviders(<FlightPath3D result={result} tree={tree} latitudeDeg={40} longitudeDeg={-105} />);
    fireEvent.click(screen.getByRole('button', { name: 'Street' }));
    const cameras = screen.getByRole('option', { name: 'Landscape' }).closest('select')!;
    fireEvent.change(cameras, { target: { value: 'landscape' } });
    expect(screen.getByRole('button', { name: 'Street' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('shares its wind arrows with every camera, off until asked for', () => {
    open();
    const arrows = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Wind arrows' });
    expect(arrows().checked).toBe(false);
    fireEvent.click(arrows());
    for (const view of ['overview', 'follow', 'pad', 'chase', 'onboard', 'director']) {
      fireEvent.change(camera(), { target: { value: view } });
      expect(arrows().checked).toBe(true);
    }
    expect(screen.queryByText(/predict it on the Landing view/)).toBeNull();
  });

  it('remembers the wind arrows the next time a flight is opened', () => {
    const show = () => renderWithProviders(<FlightPath3D result={result} tree={tree} launch={launch as never} />);
    const arrows = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Wind arrows' });
    const { unmount } = show();
    fireEvent.click(arrows());
    expect(readSettings()['flightWind']).toBe(true);
    unmount();
    show();
    expect(arrows().checked).toBe(true);
  });

  it('remembers the landing zone and hazards being turned off', () => {
    const show = () =>
      renderWithProviders(<FlightPath3D result={result} tree={tree} latitudeDeg={40} longitudeDeg={-105} />);
    const zone = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Landing zone and hazards' });
    predict();
    const { unmount } = show();
    expect(zone().checked).toBe(true);
    fireEvent.click(zone());
    expect(readSettings()['flightZone']).toBe(false);
    unmount();
    show();
    expect(zone().checked).toBe(false);
  });

  it('offers the arrows with no site, but not with no launch to take the wind from', () => {
    const { unmount } = renderWithProviders(<FlightPath3D result={result} tree={tree} launch={launch as never} />);
    expect(screen.getByRole('checkbox', { name: 'Wind arrows' })).toBeTruthy();
    unmount();
    renderWithProviders(<FlightPath3D result={result} tree={tree} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('says where to predict a landing zone, then names the hazards there is no data for', () => {
    open();
    expect(screen.getByText(/predict it on the Landing view/)).toBeTruthy();
    predict();
    expect(screen.getByRole('checkbox', { name: 'Landing zone and hazards' })).toBeTruthy();
    expect(screen.getByText('Water').textContent).toBe('Water');
    expect(screen.getByText(/^Roads/).textContent).toBe('Roads (no data)');
    expect(screen.getByRole('link', { name: 'Data from AltimeterCloud.com' })).toBeTruthy();
    for (const box of screen.getAllByRole('checkbox')) expect(pointerReachable(box)).toBe(true);
  });
});

describe('3D flight path controls', () => {
  it('lets a pointer reach the phase-color swatches', () => {
    renderWithProviders(<FlightPath3D result={result} tree={tree} />);
    const swatches = document.querySelectorAll('input[type="color"], label input');
    expect(swatches.length).toBeGreaterThanOrEqual(3);
    for (const s of swatches) expect(pointerReachable(s)).toBe(true);
  });

  it('names the playback slider and the speed select', () => {
    renderWithProviders(<FlightPath3D result={result} tree={tree} />);
    expect(screen.getByRole('slider').getAttribute('aria-label')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Playback speed' })).toBeTruthy();
  });

  it('offers no part to track on a flight of one', () => {
    renderWithProviders(<FlightPath3D result={result} tree={tree} />);
    expect(screen.queryByRole('combobox', { name: 'Part of the rocket to track' })).toBeNull();
  });

  it('tells apart the stages it offers to track, named alike', () => {
    const series = result.series;
    const branches = ['Sustainer', 'Booster', 'Booster'].map((name) => ({ name, events: [], series }));
    renderWithProviders(<FlightPath3D result={{ ...result, branches }} tree={tree} />);
    const options = [...screen.getByRole('combobox', { name: 'Part of the rocket to track' }).children];
    expect(options.map((o) => o.textContent)).toEqual(['Sustainer', 'Booster', 'Booster (3)']);
  });

  it('offers every camera, opening on the overview', () => {
    renderWithProviders(<FlightPath3D result={result} tree={tree} />);
    const camera = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Camera' });
    expect(camera.value).toBe('overview');
    expect([...camera.options].map((o) => o.text)).toEqual([
      'Overview',
      'Landscape',
      'Follow',
      'Launch pad',
      'Chase',
      'Onboard',
      'Director',
    ]);
    fireEvent.change(camera, { target: { value: 'director' } });
    expect(camera.value).toBe('director');
  });

  it('marks the events on the timeline and jumps to one', () => {
    const events = [
      { type: 'APOGEE', time: 2 },
      { type: 'SIM_WARN', time: 3 },
    ];
    renderWithProviders(<FlightPath3D result={{ ...result, events } as FlightResult} tree={tree} />);
    expect(document.querySelectorAll('[data-event-tick]')).toHaveLength(1);
    const jump = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Jump to event' });
    fireEvent.change(jump, { target: { value: jump.options[1]!.value } });
    expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('2.0 s');
  });

  it('switches the effects off, and keeps them off', () => {
    localStorage.clear();
    renderWithProviders(<FlightPath3D result={result} tree={tree} />);
    const effects = screen.getByRole('button', { name: 'Effects' });
    expect(effects.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(effects);
    expect(effects.getAttribute('aria-pressed')).toBe('false');
    expect(readSettings()['flightEffects']).toBe(false);
    localStorage.clear();
  });

  it('shows the wind the flight met, the arrow blowing the way it does', () => {
    const series = { ...result.series, Vw: [4, 4, 4, 4, 4], θw: Array(5).fill(Math.PI / 2) };
    renderWithProviders(<FlightPath3D result={{ ...result, series }} tree={tree} />);
    expect(screen.getByRole('img', { name: 'Wind speed 4.00 m/s, Wind direction 90°' })).toBeTruthy();
    expect(document.querySelector('[data-flight-wind]')!.getAttribute('transform')).toBe('rotate(270)');
  });

  it('keeps the compass, with no arrow, on a flight that recorded no wind', () => {
    renderWithProviders(<FlightPath3D result={result} tree={tree} />);
    expect(screen.getByRole('img', { name: 'N' })).toBeTruthy();
    expect(document.querySelector('[data-flight-wind]')).toBeNull();
  });

  it('names the flight video after the design as every other export does', () => {
    const saved = useWorkspaceStore.getState();
    const unnamed = { ...saved.tree, name: undefined } as unknown as RocketTree;
    useWorkspaceStore.setState({ tree: unnamed, loadedMeta: { ...saved.loadedMeta, name: 'Bertha' } as never });
    try {
      renderWithProviders(<FlightPath3D result={result} tree={unnamed} />);
      expect(naming.current!()).toEqual({ base: 'Bertha-flight', title: 'Bertha' });
    } finally {
      useWorkspaceStore.setState({ tree: saved.tree, loadedMeta: saved.loadedMeta });
    }
  });

  it('speaks the playback position as a flight time, not a fraction', () => {
    renderWithProviders(<FlightPath3D result={result} tree={tree} />);
    expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('0.0 s');
  });
});
