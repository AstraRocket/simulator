// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { specToTree, type RocketSpec } from '../../testing/specTree';
import { configOf, useWorkspaceStore } from '../../../src/state/store';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import { resultKey, simInputs } from '../../../src/services/flight/simulations';
import type { CatalogMotor } from '../../../src/services/motors/motorDb';
import type { ComponentNode, MotorSpec, RocketTree } from '../../../src/engine/openRocketEngine';
import type { GuideRow, MotorGuide } from '../../../src/services/flight/motorGuide';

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
const E: CatalogMotor = { ...H, designation: 'E30T', class: 'E', diameter: 24, impulse: 40, burn: 1.2, delays: '4,7' };
const BARE: CatalogMotor = { ...H, designation: 'H999X', curves: undefined, delays: undefined };

const loadCatalog = vi.hoisted(() => vi.fn());
vi.mock('../../../src/services/motors/motorDb', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  loadCatalog: () => loadCatalog(),
}));
const download = vi.hoisted(() => vi.fn());
vi.mock('../../../src/services/files/saveFile', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  download,
}));

const { MotorGuideDialog } = await import('../../../src/components/sim/MotorGuideDialog');

const SPEC: RocketSpec = {
  noseCone: { length: 0.2, aftRadius: 0.027, thickness: 0.002 },
  bodyTube: { length: 0.8, outerRadius: 0.027, thickness: 0.001 },
  fins: { count: 3, rootChord: 0.1, tipChord: 0.05, sweep: 0.05, height: 0.06, thickness: 0.003 },
  // 29 mm bore.
  motorMount: { length: 0.2, outerRadius: 0.015, thickness: 0.0005 },
};

const st = () => useWorkspaceStore.getState();
const sim = () => st().sims[0]!;

/** `extra` adds a second, 24 mm mount named "Booster mount"; `ignored` marks it ignored. */
function seedTree({ extra = false, noMount = false, ignored = false } = {}): RocketTree {
  const { tree } = specToTree(SPEC);
  const body = tree.components[0]!.children![1]!;
  const kids = (body.children ?? []).filter((c) => !noMount || c.type !== 'innertube');
  if (extra) {
    kids.push({
      type: 'innertube',
      id: 'mount2',
      name: 'Booster mount',
      motorMount: true,
      length: 0.1,
      outerRadius: 0.0125,
      thickness: 0.0005,
      position: { method: 'bottom', offset: 0 },
      ...(ignored ? { ignored: true } : {}),
    } as ComponentNode);
  }
  body.children = kids;
  useWorkspaceStore.setState({ tree, motorGuide: null, motorGuideRun: null });
  return tree;
}

const spec = (m: CatalogMotor, delay: number): MotorSpec => ({
  designation: m.designation,
  manufacturer: m.manufacturer,
  diameter: m.diameter / 1000,
  length: 0.2,
  times: [0, 0.5, 1],
  thrusts: [0, 80, 0],
  masses: [0.2, 0.15, 0.1],
  cgX: 0.1,
  ejectionDelay: delay,
});

const guideRow = (m: CatalogMotor, over: Partial<GuideRow>): GuideRow => ({
  key: `${m.manufacturer}|${m.designation}`,
  motor: m,
  spec: spec(m, 6),
  delay: 6,
  apogee: 400,
  maxVelocity: 120,
  maxAcceleration: 90,
  maxMach: 0.35,
  timeToApogee: 9,
  railExit: 25,
  railMargin: 2,
  railTwr: 8,
  deployVelocity: null,
  landingVelocity: 5,
  optimumDelay: 7,
  warnings: [],
  deployEvents: [],
  ...over,
});

function seedGuide(rows: GuideRow[], { stale = false } = {}): MotorGuide {
  const s = st();
  const config = configOf(s.configs, sim());
  const guide: MotorGuide = {
    simId: sim().id,
    mountId: 'mount',
    tree: stale ? { ...s.tree } : s.tree,
    inputs: simInputs(sim(), config),
    key: resultKey(s.tree, config, sim(), s.simPrefs),
    asked: rows.length + 1,
    partial: false,
    rows,
    failed: [{ key: 'bare', motor: BARE, reason: 'no curve to fly' }],
  };
  useWorkspaceStore.setState({ motorGuide: guide });
  return guide;
}

const setDesktop = (desktop: boolean) => {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: desktop,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
};

const render = (simId = sim().id) => {
  const onClose = vi.fn();
  renderWithProviders(<MotorGuideDialog simId={simId} onClose={onClose} />);
  return { onClose };
};

const tick = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name: `Fly ${name}` });
const motorOrder = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getByRole('rowheader').querySelector('.font-data')!.textContent);

const saved = { tree: st().tree, sims: st().sims, configs: st().configs, activeId: st().activeId };

beforeEach(() => {
  localStorage.clear();
  loadCatalog.mockReset().mockResolvedValue([H, G, E, BARE]);
  download.mockReset();
  setDesktop(true);
});
afterEach(() => {
  act(() => useWorkspaceStore.setState({ ...saved, motorGuide: null, motorGuideRun: null }));
});

describe('the motor guide without a mount to fly in', () => {
  it('says so for a design with no motor mount', () => {
    seedTree({ noMount: true });
    render();
    expect(screen.getByText('This design has no motor mount to fly candidates in.')).toBeTruthy();
  });

  it('says so for a simulation that is gone', () => {
    seedTree();
    render('gone');
    expect(screen.getByText('This design has no motor mount to fly candidates in.')).toBeTruthy();
  });
});

describe('the motor guide candidates', () => {
  it('lists the motors that fit the mount, ticked, with the curveless one left out of Fly', async () => {
    seedTree();
    render();
    await screen.findByText('H128W');
    expect(tick('H128W').checked).toBe(true);
    expect(tick('G80T').checked).toBe(true);
    expect(screen.queryByRole('checkbox', { name: 'Fly H999X' })).toBeNull();
    expect(screen.getByText(/1 more matches but has no thrust curve/)).toBeTruthy();
    // A single mount needs no picker.
    expect(screen.queryByRole('combobox', { name: 'Mount' })).toBeNull();
  });

  it('flies the ticked motors in the chosen mount', async () => {
    seedTree();
    const runMotorGuide = vi.fn().mockResolvedValue(undefined);
    useWorkspaceStore.setState({ runMotorGuide });
    render();
    await screen.findByText('H128W');
    fireEvent.click(tick('G80T'));
    fireEvent.click(screen.getByRole('button', { name: /^Fly \d+ motors?$/ }));
    expect(runMotorGuide).toHaveBeenCalledOnce();
    const [simId, mountId, motors] = runMotorGuide.mock.calls[0]! as [string, string, CatalogMotor[]];
    expect(simId).toBe(sim().id);
    expect(mountId).toBe('mount');
    expect(motors.map((m) => m.designation)).toEqual(expect.arrayContaining(['H128W', 'E30T']));
    expect(motors.map((m) => m.designation)).not.toContain('G80T');
  });

  it('shows the run progress and locks the list while a guide flies', async () => {
    seedTree();
    const cancelMotorGuide = vi.fn();
    useWorkspaceStore.setState({ cancelMotorGuide, motorGuideRun: { simId: sim().id, done: 1, total: 3 } });
    render();
    await screen.findByText('H128W');
    expect(screen.getByRole('status').textContent).toBe('1 / 3 motors');
    expect(tick('H128W').disabled).toBe(true);
    fireEvent.click(screen.getByText('H128W').closest('tr')!);
    expect(tick('H128W').checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(cancelMotorGuide).toHaveBeenCalledOnce();
  });

  it('offers a mount picker that reseeds the fit filter from the chosen bore', async () => {
    seedTree({ extra: true });
    render();
    await screen.findByText('H128W');
    const picker = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Mount' });
    expect([...picker.options].map((o) => o.textContent)).toEqual(['Inner tube', 'Booster mount']);
    fireEvent.change(picker, { target: { value: 'mount2' } });
    await screen.findByText('E30T');
    expect(screen.queryByText('H128W')).toBeNull();
  });

  it('opens on the mount the configuration seats a flyable motor in', async () => {
    seedTree({ extra: true });
    const config = newFlightConfig({ mount2: { spec: spec(E, 4) } });
    useWorkspaceStore.setState({
      configs: [...st().configs, config],
      sims: st().sims.map((x, i) => (i === 0 ? { ...x, configId: config.id } : x)),
    });
    render();
    await screen.findByText('E30T');
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Mount' }).value).toBe('mount2');
  });
});

describe('the motor guide with an ignored mount', () => {
  it('offers the mounts of the design without it, even when a flyable motor is seated there', async () => {
    seedTree({ extra: true, ignored: true });
    const config = newFlightConfig({ mount2: { spec: spec(E, 4) } });
    useWorkspaceStore.setState({
      configs: [...st().configs, config],
      sims: st().sims.map((x, i) => (i === 0 ? { ...x, configId: config.id } : x)),
    });
    render();
    // One mount left, so no picker; the H fits its 29 mm bore and not the ignored 24 mm one.
    await screen.findByText('H128W');
    expect(screen.queryByRole('combobox', { name: 'Mount' })).toBeNull();
  });
});

describe('the motor guide results', () => {
  const rows = () => [
    guideRow(H, { apogee: 600, railExit: 10, delay: 10 }),
    guideRow(G, { apogee: 300, warnings: [{ key: 'w', message: 'Something odd' }], delay: 4 }),
    guideRow(E, { apogee: 150 }),
  ];

  it('sorts by apogee, highest first, then by delay, motor and status from the headers', async () => {
    seedTree();
    seedGuide(rows());
    render();
    await screen.findByText('3 of 4 motors flown.');
    expect(motorOrder()).toEqual(['H128W', 'G80T', 'E30T']);

    fireEvent.click(screen.getByRole('button', { name: /^Delay/ }));
    expect(motorOrder()).toEqual(['H128W', 'E30T', 'G80T']);

    fireEvent.click(screen.getByRole('button', { name: /^Motor/ }));
    expect(motorOrder()).toEqual(['E30T', 'G80T', 'H128W']);

    fireEvent.click(screen.getByRole('button', { name: /^Status/ }));
    expect(motorOrder()[0]).toBe('E30T');
    expect(motorOrder()[2]).toBe('H128W');

    fireEvent.click(screen.getByRole('button', { name: /^Burn/ }));
    expect(motorOrder()).toEqual(['H128W', 'G80T', 'E30T']);
  });

  it('names each row verdict and lists the motors not flown', async () => {
    seedTree();
    seedGuide(rows());
    render();
    await screen.findByText('3 of 4 motors flown.');
    const [hRow, gRow, eRow] = screen.getAllByRole('row').slice(1);
    expect(within(hRow!).getByText('Slow off the launcher')).toBeTruthy();
    const warned = within(gRow!).getByText('1 warning');
    expect(warned.getAttribute('title')).toBe('Something odd');
    expect(within(eRow!).getByText('OK')).toBeTruthy();
    expect(within(hRow!).getByTitle('6,10,14').textContent).toBe('10');
    expect(screen.getByText('1 motor not flown')).toBeTruthy();
  });

  it('keeps a picked motor as a new simulation and closes', async () => {
    seedTree();
    seedGuide(rows());
    const before = st().sims.length;
    const { onClose } = render();
    await screen.findByText('3 of 4 motors flown.');
    fireEvent.click(screen.getByRole('button', { name: 'Use G80T' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(st().sims).toHaveLength(before + 1);
    expect(st().sims.some((x) => x.name.endsWith('(G80T)'))).toBe(true);
  });

  it('refuses Use once the design has changed since the guide flew', async () => {
    seedTree();
    seedGuide(rows(), { stale: true });
    const { onClose } = render();
    await screen.findByText('3 of 4 motors flown.');
    expect(screen.getByText('The design or this simulation has changed since these motors were flown.')).toBeTruthy();
    const use = screen.getByRole<HTMLButtonElement>('button', { name: 'Use G80T' });
    expect(use.disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('exports the rows in the order shown and clears back to the candidates', async () => {
    seedTree();
    seedGuide(rows());
    render();
    await screen.findByText('3 of 4 motors flown.');
    fireEvent.click(screen.getByRole('button', { name: /Download the motor guide table as CSV/ }));
    expect(download).toHaveBeenCalledOnce();
    const [name, csv] = download.mock.calls[0]! as [string, string];
    expect(name).toMatch(/motor-guide\.csv$/);
    expect(csv.indexOf('H128W')).toBeLessThan(csv.indexOf('E30T'));
    expect(csv).toMatch(/Slow off the launcher/);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(st().motorGuide).toBeNull();
    expect(await screen.findByRole('checkbox', { name: 'Fly H128W' })).toBeTruthy();
  });

  it('shows a guide flown in another mount as not yet flown here', async () => {
    seedTree({ extra: true });
    useWorkspaceStore.setState({ motorGuide: { ...seedGuide(rows()), mountId: 'mount2' } });
    render();
    expect(await screen.findByRole('checkbox', { name: 'Fly H128W' })).toBeTruthy();
    expect(screen.queryByText('3 of 4 motors flown.')).toBeNull();
  });

  it('shows cards on a narrow screen with the filters tucked away', async () => {
    setDesktop(false);
    seedTree();
    seedGuide(rows());
    render();
    await screen.findByText('3 of 4 motors flown.');
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), { target: { value: 'status' } });
    const first = screen.getAllByRole('listitem')[0]!;
    expect(first.querySelector('.font-data')!.textContent).toBe('E30T');
  });
});
