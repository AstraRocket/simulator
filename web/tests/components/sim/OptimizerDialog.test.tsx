// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import type { OptPointPayload } from '../../../src/services/flight/optimizer/optPoint';
import type { OptPoint } from '../../../src/services/flight/optimizer/optGoals';
import type { ComponentNode } from '../../../src/engine/types';

const pointMock = vi.hoisted(() => vi.fn<(p: OptPointPayload) => Promise<OptPoint>>());
vi.mock('../../../src/engine/simClient', async (orig) => ({
  ...(await orig<typeof import('../../../src/engine/simClient')>()),
  optimizePointInWorker: pointMock,
}));

const download = vi.hoisted(() => vi.fn<(name: string, data: BlobPart, mime?: string) => void>());
vi.mock('../../../src/services/files/saveFile', async (orig) => ({
  ...(await orig<typeof import('../../../src/services/files/saveFile')>()),
  download,
}));

import { OptimizerDialog } from '../../../src/components/sim/OptimizerDialog';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { seatMotor } from '../../testing/seatMotor';
import { useWorkspaceStore } from '../../../src/state/store';
import type { OptEval, Optimization, OptSetup } from '../../../src/state/optimizerSlice';
import { C6 } from '../../../src/engine/api';
import { walkNodes } from '../../../src/tree/treeWalk';
import { workInProgress } from '../../../src/state/workInProgress';

const st = () => useWorkspaceStore.getState();
const simId = () => st().sims[0]!.id;
const nose = (components = st().tree.components) =>
  [...walkNodes(components)].find((n) => n.type === 'nosecone') as ComponentNode;

/** Apogee peaks at a 0.15 m nose; stability rises with nose length. */
function pointFor(p: OptPointPayload): OptPoint {
  const len = nose(p.tree.components)['length'] as number;
  return {
    static: { cp: 0.5, cg: 0.4, calibers: 10 * len },
    distance: -1,
    figures: {
      apogee: 300 - 1e4 * (len - 0.15) ** 2,
      maxVelocity: 90,
      maxAcceleration: 120,
      groundHitVelocity: 5,
      deploymentVelocity: 4,
      landingDistance: 40,
      flightTime: 60,
    },
  };
}

// A workspace reset keeps the actions, so a test that stubs one gets the real one back here.
const realActions = { runOptimizer: st().runOptimizer, cancelOptimizer: st().cancelOptimizer };

beforeEach(() => {
  useWorkspaceStore.setState(realActions);
  pointMock.mockReset().mockImplementation(async (p) => pointFor(p));
  download.mockReset();
  st().resetWorkspace();
  while (st().sims.length > 1) st().deleteSims([st().sims[st().sims.length - 1]!.id]);
  useWorkspaceStore.setState({ optimizer: null, optimizerRun: null, err: null });
  seatMotor(st().sims[0]!.name, C6);
});

const open = (id = simId()) => {
  const onClose = vi.fn();
  renderWithProviders(<OptimizerDialog simId={id} onClose={onClose} />);
  return onClose;
};

const available = () => within(screen.getByRole('list', { name: 'Available parameters' }));
const runButton = () => screen.getByRole('button', { name: 'Optimize' }) as HTMLButtonElement;
// The default design's nose cone is unnamed, so it goes by its type name, as desktop's toString() gives it.
const noseName = () => 'Nose cone';
/** Adds the nose cone length, the parameter whose figures `pointFor` shapes. */
const addNoseLength = () => {
  const row = available().getByText(noseName()).closest('li') as HTMLElement;
  fireEvent.doubleClick(within(row).getAllByRole('button', { name: 'Length' })[0]!);
};
const setRange = (min: string, max: string) => {
  fireEvent.change(screen.getByLabelText(`${noseName()} · Length Minimum`), { target: { value: min } });
  fireEvent.change(screen.getByLabelText(`${noseName()} · Length Maximum`), { target: { value: max } });
};

const runToEnd = async () => {
  addNoseLength();
  setRange('5', '30');
  fireEvent.click(runButton());
  await vi.waitFor(() => expect(st().optimizer?.outcome).toBe('converged'));
  return st().optimizer!;
};

describe('the optimizer dialog', () => {
  it('says there is nothing to vary for a simulation that is gone', () => {
    open('no-such-sim');
    expect(screen.getByText('This design has no parameters the optimizer can vary.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Optimize' })).toBeNull();
  });

  it('closes on Escape', () => {
    const onClose = open();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('holds the tab from an update reload while it has parameters picked', () => {
    const view = renderWithProviders(<OptimizerDialog simId={simId()} onClose={() => {}} />);
    expect(workInProgress()).toBe(false);
    addNoseLength();
    expect(workInProgress()).toBe(true);
    view.unmount();
    expect(workInProgress()).toBe(false);
  });

  it('asks for a parameter before it can run, and names the search a single one uses', () => {
    open();
    expect(runButton().disabled).toBe(true);
    expect(runButton().title).toBe('Add at least one parameter to optimize.');
    expect(screen.getByText(/Each improvement the search finds is listed here/)).toBeTruthy();
    addNoseLength();
    setRange('5', '30');
    expect(runButton().disabled).toBe(false);
    expect(screen.getByText('One parameter: golden-section search.')).toBeTruthy();
  });

  it('names the search several parameters use', () => {
    open();
    addNoseLength();
    setRange('5', '30');
    const row = available().getByText(noseName()).closest('li') as HTMLElement;
    fireEvent.doubleClick(within(row).getByRole('button', { name: 'Base diameter' }));
    expect(screen.getByText('Several parameters: multidirectional search.')).toBeTruthy();
  });

  it('blocks a range whose minimum is not below its maximum', () => {
    open();
    addNoseLength();
    setRange('20', '10');
    expect(runButton().disabled).toBe(true);
    expect(screen.getAllByText('Each parameter to optimize needs a minimum below its maximum.').length).toBe(1);
  });

  it('blocks stability limits with the maximum not above the minimum', () => {
    open();
    addNoseLength();
    setRange('5', '30');
    fireEvent.click(screen.getByRole('checkbox', { name: /Maximum/ }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Maximum' }), { target: { value: '0.5' } });
    expect(runButton().disabled).toBe(true);
    expect(screen.getByText('The stability maximum must be above the minimum.')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: /Minimum/ }));
    expect(runButton().disabled).toBe(false);
  });

  it('enables a limit box only while its limit is ticked', () => {
    open();
    expect((screen.getByRole('spinbutton', { name: 'Minimum' }) as HTMLInputElement).disabled).toBe(false);
    expect((screen.getByRole('spinbutton', { name: 'Maximum' }) as HTMLInputElement).disabled).toBe(true);
  });

  it('starts the limits over when the stability unit changes, as calibers and lengths do not convert', () => {
    open();
    const min = () => screen.getByRole('spinbutton', { name: 'Minimum' }) as HTMLInputElement;
    const unit = screen.getByDisplayValue('Calibers');
    fireEvent.change(min(), { target: { value: '2' } });
    fireEvent.blur(min());
    fireEvent.change(unit, { target: { value: 'calibers' } });
    expect(min().value).toBe('2');
    fireEvent.change(unit, { target: { value: 'length' } });
    expect(min().value).toBe('0');
    fireEvent.change(unit, { target: { value: 'calibers' } });
    expect(min().value).toBe('1');
  });

  it('starts a stability target over when the stability unit changes, and keeps any other', () => {
    open();
    fireEvent.change(screen.getByLabelText('Maximize, minimize or aim for a value'), { target: { value: 'seek' } });
    const goal = screen.getByLabelText('Flight figure to optimize');
    const target = () => screen.getByLabelText('Target value') as HTMLInputElement;
    const unit = screen.getByDisplayValue('Calibers');
    fireEvent.change(goal, { target: { value: 'stability' } });
    fireEvent.change(target(), { target: { value: '2' } });
    fireEvent.blur(target());
    fireEvent.change(unit, { target: { value: 'length' } });
    expect(target().value).toBe('0');
    fireEvent.change(goal, { target: { value: 'flightTime' } });
    fireEvent.change(target(), { target: { value: '60' } });
    fireEvent.blur(target());
    fireEvent.change(unit, { target: { value: 'calibers' } });
    expect(target().value).toBe('60');
  });

  it('offers a target only when aiming for a value, in the goal unit', () => {
    open();
    expect(screen.queryByLabelText('Target value')).toBeNull();
    fireEvent.change(screen.getByLabelText('Maximize, minimize or aim for a value'), { target: { value: 'seek' } });
    fireEvent.change(screen.getByLabelText('Flight figure to optimize'), { target: { value: 'flightTime' } });
    const target = screen.getByLabelText('Target value') as HTMLInputElement;
    expect(target.nextElementSibling?.textContent).toBe('s');
    fireEvent.change(target, { target: { value: '42' } });
    expect(target.value).toBe('42');
    fireEvent.change(target, { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Flight figure to optimize'), { target: { value: 'stability' } });
    expect(screen.getByLabelText('Target value').nextElementSibling?.textContent).toBe('cal');
  });

  it('hands the chosen goal and target to the search, with no limits when none is ticked', () => {
    const runOptimizer = vi.fn(async () => {});
    useWorkspaceStore.setState({ runOptimizer });
    open();
    fireEvent.change(screen.getByLabelText('Maximize, minimize or aim for a value'), { target: { value: 'seek' } });
    fireEvent.change(screen.getByLabelText('Flight figure to optimize'), { target: { value: 'flightTime' } });
    fireEvent.change(screen.getByLabelText('Target value'), { target: { value: '60' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Minimum/ }));
    addNoseLength();
    setRange('5', '30');
    fireEvent.click(runButton());
    expect(runOptimizer).toHaveBeenCalledTimes(1);
    const [id, setup] = runOptimizer.mock.calls[0]! as unknown as [string, OptSetup];
    expect(id).toBe(simId());
    expect(setup).toMatchObject({ goal: 'flightTime', aim: 'seek', target: 60, unit: 'calibers', limits: null });
  });

  it('passes the ticked limits in the stability unit', () => {
    const runOptimizer = vi.fn(async () => {});
    useWorkspaceStore.setState({ runOptimizer });
    open();
    fireEvent.click(screen.getByRole('checkbox', { name: /Maximum/ }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Maximum' }), { target: { value: '4' } });
    addNoseLength();
    setRange('5', '30');
    fireEvent.click(runButton());
    expect(runOptimizer.mock.calls[0]!).toMatchObject([
      simId(),
      {
        limits: { min: 1, max: 4, unit: 'calibers' },
        params: [{ min: expect.closeTo(0.05), max: expect.closeTo(0.3) }],
      },
    ]);
  });

  it('shows the progress and a cancel while a run is under way', () => {
    const cancelOptimizer = vi.fn();
    useWorkspaceStore.setState({ optimizerRun: { simId: simId(), done: 7, total: 500 }, cancelOptimizer });
    open();
    expect(screen.getByText('7 designs tried (at most 500)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Optimize' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(cancelOptimizer).toHaveBeenCalledTimes(1);
  });
});

describe('the optimizer results', () => {
  it('lists the path from the start to the best design and applies it', async () => {
    open();
    const o = await runToEnd();
    expect(screen.getByText(/Done: the step fell below/)).toBeTruthy();
    expect(screen.getByText(new RegExp(`${o.evaluations.length} designs tried\\.`))).toBeTruthy();
    const table = within(screen.getAllByRole('table').at(-1)!);
    expect(table.getByRole('rowheader', { name: 'Start' })).toBeTruthy();
    expect(table.getAllByRole('row')).toHaveLength(o.path.length + 1);

    const apply = screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement;
    expect(apply.disabled).toBe(false);
    fireEvent.click(apply);
    expect(nose()['length']).toBeCloseTo(o.path.at(-1)!.values[0]!, 6);
    expect(screen.getByText(/Each improvement the search finds is listed here/)).toBeTruthy();
  });

  it('will not apply a result the design has moved on from', async () => {
    open();
    await runToEnd();
    act(() =>
      useWorkspaceStore.setState((s) => ({
        tree: { ...s.tree, components: s.tree.components.map((c) => ({ ...c, name: 'Renamed' })) },
      })),
    );
    expect(screen.getByText('The design or this simulation has changed since this optimization ran.')).toBeTruthy();
    const apply = screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
    expect(apply.title).toBe('Optimize again first: the design or this simulation has changed since');
  });

  it('downloads every design tried as CSV, in display units', async () => {
    open();
    const o = await runToEnd();
    fireEvent.click(screen.getByRole('button', { name: 'Download every design tried as CSV' }));
    expect(download).toHaveBeenCalledTimes(1);
    const [name, csv, mime] = download.mock.calls[0]!;
    expect(name).toMatch(/optimization.*\.csv$/);
    expect(mime).toMatch(/^text\/csv/);
    const lines = (csv as string).trim().split(/\r?\n/);
    expect(lines).toHaveLength(o.evaluations.length + 1);
    expect(lines[0]).toContain('Stability');
    expect(lines[0]).toContain('Apogee');
  });

  it('clears the result', async () => {
    open();
    await runToEnd();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(st().optimizer).toBeNull();
    expect(screen.getByText(/Each improvement the search finds is listed here/)).toBeTruthy();
  });

  it.each([
    ['running', /Searching, step 25(\.0)?%/],
    ['limit', /Stopped after 500 designs\./],
    ['canceled', /Canceled\./],
  ] as const)('reports a %s search', async (outcome, text) => {
    open();
    const o = await runToEnd();
    act(() => useWorkspaceStore.setState({ optimizer: { ...o, outcome, step: 0.25 } }));
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('counts the designs that failed, and marks those outside the limits', async () => {
    open();
    const o = await runToEnd();
    const outside: OptEval = { values: [0.1], stability: NaN, figure: NaN, feasible: false, failed: true };
    const crafted: Optimization = { ...o, evaluations: [outside, outside], path: [outside] };
    act(() => useWorkspaceStore.setState({ optimizer: crafted }));
    expect(screen.getByText(/2 could not be built or flown\./)).toBeTruthy();
    expect(screen.getByText('No design tried was within the stability limits.')).toBeTruthy();
    expect(screen.getByText('Outside limits')).toBeTruthy();
    // Only the start: nothing to apply.
    expect((screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Download every design tried as CSV' }));
    const lines = (download.mock.calls[0]![1] as string).trim().split(/\r?\n/);
    expect(
      lines[1]!
        .split(',')
        .slice(1)
        .every((c) => c === ''),
    ).toBe(true);
  });

  it('cannot export a search that tried nothing', async () => {
    open();
    const o = await runToEnd();
    act(() => useWorkspaceStore.setState({ optimizer: { ...o, evaluations: [], path: [] } }));
    expect(
      (screen.getByRole('button', { name: 'Download every design tried as CSV' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('reads a stability result in the unit it ran in', async () => {
    open();
    fireEvent.change(screen.getByLabelText('Flight figure to optimize'), { target: { value: 'stability' } });
    fireEvent.change(screen.getByDisplayValue('Calibers'), { target: { value: 'length' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Minimum/ }));
    await runToEnd();
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads.filter((h) => h?.startsWith('Stability'))).toHaveLength(2);
  });
});
