// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { CatalogMotor } from '../../../src/services/motors/motorDb';
import type { MotorSpec } from '../../../src/engine/openRocketEngine';
import type {
  SimpleFigures,
  SimpleGuide,
  SimpleGuideRow,
  SimpleInputs,
} from '../../../src/services/flight/simpleRocket';

const curve = {
  src: 'Certified',
  samples: [
    [0, 0],
    [0.5, 80],
    [1, 0],
  ] as [number, number][],
};
const H: CatalogMotor = {
  manufacturer: 'AeroTech',
  designation: 'H128W',
  class: 'H',
  diameter: 29,
  impulse: 200,
  burn: 1.6,
  mass: 200,
  delays: '6,10,14',
  curves: [curve],
};
const G: CatalogMotor = { ...H, designation: 'G80T', class: 'G', impulse: 120, burn: 1.5, delays: '4,7' };
const BARE: CatalogMotor = { ...H, designation: 'H999X', curves: undefined, delays: undefined };

const loadCatalog = vi.hoisted(() => vi.fn());
vi.mock('../../../src/services/motors/motorDb', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  loadCatalog: () => loadCatalog(),
}));
const catalogMotorSpec = vi.hoisted(() => vi.fn());
vi.mock('../../../src/services/motors/motorSpec', () => ({
  catalogMotorSpec: (m: CatalogMotor, d: number) => catalogMotorSpec(m, d),
}));
const flySimple = vi.hoisted(() => vi.fn());
vi.mock('../../../src/components/tools/simpleFlight', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  flySimple,
}));
const download = vi.hoisted(() => vi.fn());
vi.mock('../../../src/services/files/saveFile', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  download,
}));

const { SimpleMotorGuide } = await import('../../../src/components/tools/SimpleMotorGuide');

const INPUTS: SimpleInputs = { diameterM: 0.054, lengthM: 1, dryMassKg: 0.6, mountDiameterM: 0.029, cgM: 0.6 };
const LAUNCH = { rodLengthM: 1, launchAltitudeM: 0, temperatureC: null };

const FIGURES: SimpleFigures = {
  railExit: 20,
  railTwr: 8,
  maxAcceleration: 90,
  burnoutTime: 1.6,
  burnoutAltitude: 80,
  apogee: 400,
  maxVelocity: 120,
  maxMach: 0.35,
  timeToApogee: 9,
  optimumDelay: 7,
  railStability: null,
  deployVelocity: null,
  landingVelocity: null,
  flightTime: 30,
};

const specOf = (m: CatalogMotor, delay: number): MotorSpec => ({
  designation: m.designation,
  manufacturer: m.manufacturer,
  diameter: 0.029,
  length: 0.2,
  times: [0, 1],
  thrusts: [80, 0],
  masses: [0.2, 0.1],
  cgX: 0.1,
  ejectionDelay: delay,
});

const row = (m: CatalogMotor, figures: Partial<SimpleFigures>, nearest: number | null = 7): SimpleGuideRow => ({
  key: `${m.manufacturer}|${m.designation}`,
  motor: m,
  spec: specOf(m, nearest ?? 7),
  figures: { ...FIGURES, ...figures },
  nearest,
});

interface Props {
  guide?: SimpleGuide | null;
  flownKey?: string;
  inputs?: SimpleInputs;
}
function render({ guide = null, flownKey = 'k1', inputs = INPUTS }: Props = {}) {
  const onGuide = vi.fn();
  const onUse = vi.fn();
  const onClose = vi.fn();
  const view = renderWithProviders(
    <SimpleMotorGuide
      inputs={inputs}
      launch={LAUNCH}
      flownKey={flownKey}
      guide={guide}
      onGuide={onGuide}
      onUse={onUse}
      onClose={onClose}
    />,
  );
  return { ...view, onGuide, onUse, onClose };
}

const tick = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name: `Fly ${name}` });
const flyButton = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Fly( \d+ motors?)?$/ });

const setDesktop = (desktop: boolean) => {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: desktop,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
};

beforeEach(() => {
  localStorage.clear();
  loadCatalog.mockReset().mockResolvedValue([H, G, BARE]);
  catalogMotorSpec.mockReset().mockImplementation(async (m: CatalogMotor, d: number) => specOf(m, d));
  flySimple.mockReset().mockResolvedValue(FIGURES);
  download.mockReset();
  setDesktop(true);
});

describe('the benchtop motor guide candidates', () => {
  it('ticks every motor with a curve and lists a curveless one without a box', async () => {
    render();
    await screen.findByText('H128W');
    expect(tick('H128W').checked).toBe(true);
    expect(tick('G80T').checked).toBe(true);
    expect(screen.queryByRole('checkbox', { name: 'Fly H999X' })).toBeNull();
    expect(screen.getByText('no curve')).toBeTruthy();
    expect(flyButton().textContent).toBe('Fly 2 motors');
    expect(screen.getByText(/1 more matches but has no thrust curve/)).toBeTruthy();
    expect(screen.getByText(/straight up in calm air/)).toBeTruthy();
  });

  it('unticks by box, by row and all at once, and disables Fly with none ticked', async () => {
    render();
    await screen.findByText('H128W');
    fireEvent.click(tick('H128W'));
    expect(tick('H128W').checked).toBe(false);
    expect(flyButton().textContent).toBe('Fly 1 motor');

    fireEvent.click(screen.getByText('G80T').closest('tr')!);
    expect(tick('G80T').checked).toBe(false);
    expect(flyButton().disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Select none' }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(tick('H128W').checked).toBe(true);
    expect(tick('G80T').checked).toBe(true);

    const all = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Fly every motor listed' });
    expect(all.checked).toBe(true);
    fireEvent.click(all);
    expect(tick('H128W').checked).toBe(false);
    fireEvent.click(all);
    expect(tick('H128W').checked).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Select none' }));
    expect(flyButton().disabled).toBe(true);
  });

  it('says so when no motor matches the filters', async () => {
    loadCatalog.mockResolvedValue([]);
    render();
    expect(await screen.findByText('No matching motors.')).toBeTruthy();
  });
});

describe('flying the benchtop motor guide', () => {
  it('flies each ticked motor at its middle delay and hands back the rows in the order asked', async () => {
    const { onGuide } = render({ flownKey: 'flown-1' });
    await screen.findByText('H128W');
    fireEvent.click(flyButton());
    await waitFor(() => expect(onGuide).toHaveBeenCalledTimes(2));

    expect(onGuide.mock.calls[0]![0]).toBeNull();
    expect(catalogMotorSpec).toHaveBeenCalledWith(H, 10);
    expect(catalogMotorSpec).toHaveBeenCalledWith(G, 7);
    // Without a parachute nothing flies twice.
    expect(flySimple).toHaveBeenCalledTimes(2);
    const guide = onGuide.mock.calls[1]![0] as SimpleGuide;
    expect(guide.key).toBe('flown-1');
    expect(guide.asked).toBe(2);
    expect(guide.partial).toBe(false);
    expect(guide.rows.map((r) => r.motor.designation)).toEqual(['H128W', 'G80T']);
    expect(guide.rows[0]!.nearest).toBe(6);
    expect(guide.rows[0]!.spec.ejectionDelay).toBe(6);
  });

  it('flies again at the nearest delay when the rocket has a parachute', async () => {
    const { onGuide } = render({ inputs: { ...INPUTS, chute: { diameterM: 0.5, cd: 0.8 } } });
    await screen.findByText('H128W');
    fireEvent.click(tick('G80T'));
    fireEvent.click(flyButton());
    await waitFor(() => expect(onGuide).toHaveBeenCalledTimes(2));
    expect(catalogMotorSpec.mock.calls.map((c) => c[1])).toEqual([10, 6]);
    expect(flySimple).toHaveBeenCalledTimes(2);
  });

  it('lists a motor whose flight fails with the reason', async () => {
    flySimple.mockImplementation(async (_i: unknown, _l: unknown, spec: MotorSpec) => {
      if (spec.designation === 'G80T') throw new Error('kernel refused');
      return FIGURES;
    });
    const { onGuide } = render();
    await screen.findByText('H128W');
    fireEvent.click(flyButton());
    await waitFor(() => expect(onGuide).toHaveBeenCalledTimes(2));
    const guide = onGuide.mock.calls[1]![0] as SimpleGuide;
    expect(guide.rows.map((r) => r.motor.designation)).toEqual(['H128W']);
    expect(guide.failed).toHaveLength(1);
    expect(guide.failed[0]!.reason).toMatch(/kernel refused/);
  });

  it('shows progress while flying and stops with a partial guide on cancel', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    flySimple.mockImplementation(async (_i: unknown, _l: unknown, _s: unknown, signal: AbortSignal) => {
      await gate;
      if (signal.aborted) throw new Error('canceled');
      return FIGURES;
    });
    const { onGuide } = render();
    await screen.findByText('H128W');
    fireEvent.click(flyButton());
    expect((await screen.findByRole('status')).textContent).toBe('0 / 2 motors');
    expect(tick('H128W').disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await act(async () => release());
    await waitFor(() => expect(onGuide).toHaveBeenCalledTimes(2));
    const guide = onGuide.mock.calls[1]![0] as SimpleGuide;
    expect(guide.partial).toBe(true);
    expect(guide.rows).toEqual([]);
    expect(guide.failed).toEqual([]);
  });

  it('drops a run whose dialog closed before it finished', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    flySimple.mockImplementation(async () => {
      await gate;
      return FIGURES;
    });
    const { onGuide, unmount } = render();
    await screen.findByText('H128W');
    fireEvent.click(flyButton());
    await screen.findByRole('status');
    unmount();
    await act(async () => release());
    expect(onGuide).toHaveBeenCalledTimes(1);
  });
});

describe('the benchtop motor guide results', () => {
  const guide: SimpleGuide = {
    key: 'k1',
    asked: 3,
    partial: false,
    rows: [
      row(H, { apogee: 600, maxMach: 0.9, railExit: 10 }),
      row(G, { apogee: 300, deployVelocity: 10, landingVelocity: 4 }, null),
    ],
    failed: [{ key: 'x', motor: BARE, reason: 'no curve to fly' }],
  };

  const motorOrder = () =>
    screen
      .getAllByRole('row')
      .slice(1)
      .map((r) => within(r).getByRole('rowheader').querySelector('.font-data')!.textContent);

  it('sorts by apogee, highest first, and flips on the header', async () => {
    render({ guide });
    await screen.findByText('2 of 3 motors flown.');
    expect(motorOrder()).toEqual(['H128W', 'G80T']);
    fireEvent.click(screen.getByRole('button', { name: /^Apogee/ }));
    expect(motorOrder()).toEqual(['G80T', 'H128W']);
    fireEvent.click(screen.getByRole('button', { name: /^Motor/ }));
    expect(motorOrder()).toEqual(['G80T', 'H128W']);
    fireEvent.click(screen.getByRole('button', { name: /^Motor/ }));
    expect(motorOrder()).toEqual(['H128W', 'G80T']);
  });

  it('names the issues a row raises, says OK for a clean one, and lists the motors not flown', async () => {
    render({ guide });
    await screen.findByText('2 of 3 motors flown.');
    const [hRow, gRow] = screen.getAllByRole('row').slice(1);
    expect(within(hRow!).getByText(/Slow off the launcher, Near Mach 1, rough drag/)).toBeTruthy();
    expect(within(gRow!).getByText('OK')).toBeTruthy();
    expect(screen.getByText('1 motor not flown')).toBeTruthy();
    expect(screen.getByText(/no curve to fly/)).toBeTruthy();
    expect(screen.getByText(/stand-in nose, so these are estimates/)).toBeTruthy();
  });

  it('notes a marginal or an unstable margin off the launcher as the Simulations motor guide does', async () => {
    render({ guide: { ...guide, rows: [row(H, { railStability: 0.9 }), row(G, { railStability: 0.5 })] } });
    await screen.findByText('2 of 3 motors flown.');
    const [hRow, gRow] = screen.getAllByRole('row').slice(1);
    expect(within(hRow!).getByText('Marginal at exit')).toBeTruthy();
    expect(within(gRow!).getByText('Unstable at exit')).toBeTruthy();
  });

  it('notes an over-stable margin off the launcher as the Simulations motor guide does', async () => {
    render({ guide: { ...guide, rows: [row(H, { railStability: 7 }), row(G, { railStability: 3 })] } });
    await screen.findByText('2 of 3 motors flown.');
    const [hRow, gRow] = screen.getAllByRole('row').slice(1);
    expect(within(hRow!).getByText('Over-stable at exit')).toBeTruthy();
    expect(within(gRow!).getByText('OK')).toBeTruthy();
  });

  it('shows the optional columns only when some row has the figure', async () => {
    const { unmount } = render({ guide });
    await screen.findByText('2 of 3 motors flown.');
    expect(screen.getByRole('button', { name: /^Deploy speed/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Stability/ })).toBeNull();
    unmount();

    render({ guide: { ...guide, rows: [row(H, {})] } });
    await screen.findByText('1 of 3 motors flown.');
    expect(screen.queryByRole('button', { name: /^Deploy speed/ })).toBeNull();
  });

  it('hands the picked row to Use, and refuses Use once the inputs have changed', async () => {
    const { onUse, unmount } = render({ guide });
    await screen.findByText('2 of 3 motors flown.');
    fireEvent.click(screen.getByRole('button', { name: 'Use G80T' }));
    expect(onUse).toHaveBeenCalledWith(guide.rows[1]);
    unmount();

    render({ guide, flownKey: 'k2' });
    await screen.findByText('2 of 3 motors flown.');
    expect(screen.getByText('The rocket or launch has changed since these motors were flown.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Use G80T' }).disabled).toBe(true);
  });

  it('clears the guide and exports it as CSV in the order shown', async () => {
    const { onGuide } = render({ guide });
    await screen.findByText('2 of 3 motors flown.');
    fireEvent.click(screen.getByRole('button', { name: /Download the motor guide table as CSV/ }));
    expect(download).toHaveBeenCalledOnce();
    const [name, csv] = download.mock.calls[0]! as [string, string];
    expect(name).toMatch(/motor-guide\.csv$/);
    expect(csv.indexOf('H128W')).toBeLessThan(csv.indexOf('G80T'));
    expect(csv).toMatch(/Near Mach 1/);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onGuide).toHaveBeenCalledWith(null);
  });

  it('shows cards with a sort menu on a narrow screen and hides the filters', async () => {
    setDesktop(false);
    render({ guide });
    await screen.findByText('2 of 3 motors flown.');
    expect(screen.queryByRole('table')).toBeNull();
    const sortBy = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Sort by' });
    fireEvent.change(sortBy, { target: { value: 'motor' } });
    const names = () => screen.getAllByRole('listitem').map((li) => li.querySelector('.font-data')?.textContent);
    expect(names().slice(0, 2)).toEqual(['G80T', 'H128W']);
  });
});
