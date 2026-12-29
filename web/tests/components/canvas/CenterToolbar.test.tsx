// @vitest-environment jsdom
import { afterEach, describe, it, expect, beforeEach } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';

import { CenterToolbar } from '../../../src/components/canvas/CenterToolbar';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import { resultKey, type SimRun } from '../../../src/services/flight/simulations';
import { configOf } from '../../../src/state/workspaceSelectors';
import { selectShownFlight } from '../../../src/state/store';

const st = () => useWorkspaceStore.getState();

const renderToolbar = () =>
  renderWithProviders(
    <CenterToolbar
      resultName="Simulation 1"
      onCtrlSlot={() => {}}
      onPresetSlot={() => {}}
      maxed={false}
      onToggleMaxed={() => {}}
    />,
  );

describe('CenterToolbar model buttons', () => {
  const own = { summary: {} } as never;
  const other = { summary: {} } as never;
  const fly = (result: unknown = own) =>
    useWorkspaceStore.setState({
      tab: 'results',
      view: 'summary',
      resultSimId: null,
      sims: [{ ...st().sims[0]!, result: result as never }],
      activeId: st().sims[0]!.id,
      hiddenModels: [],
      modelComparison: {
        simId: st().sims[0]!.id,
        own: 'openrocket',
        flights: [
          { model: 'openrocket', result: own },
          { model: 'mmrocket', result: other },
        ],
      } as never,
    });
  afterEach(() => act(() => useWorkspaceStore.setState({ modelComparison: null, hiddenModels: [] })));
  const group = () => screen.getByRole('group', { name: 'Aerodynamic models' });
  const button = (name: RegExp) => within(group()).getByRole('button', { name });
  const on = (name: RegExp) => button(name).getAttribute('aria-pressed') === 'true';

  it('starts with every model on, by name', () => {
    fly();
    renderToolbar();
    const names = within(group()).getAllByRole('button');
    expect(names.map((n) => n.textContent.split(' ')[0])).toEqual(['MMRocket', 'OpenRocket']);
    expect(names.every((n) => n.getAttribute('aria-pressed') === 'true')).toBe(true);
  });

  it("shows the other model's flight with the simulation's own off, and keeps the last one on", () => {
    fly();
    renderToolbar();
    expect(selectShownFlight(st()).result).toBe(own);
    fireEvent.click(button(/^OpenRocket/));
    expect(selectShownFlight(st()).result).toBe(other);
    expect(selectShownFlight(st())).toBe(selectShownFlight(st()));
    expect(button(/^MMRocket/).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button(/^MMRocket/));
    expect(on(/^MMRocket/)).toBe(true);
    fireEvent.click(button(/^OpenRocket/));
    expect(selectShownFlight(st()).result).toBe(own);
    expect(on(/^MMRocket/) && on(/^OpenRocket/)).toBe(true);
  });

  it('is gone, with nothing hidden, once the simulation has flown again', () => {
    const again = { summary: {} };
    fly(again);
    useWorkspaceStore.setState({ hiddenModels: ['openrocket'] });
    renderToolbar();
    expect(screen.queryByRole('group', { name: 'Aerodynamic models' })).toBeNull();
    expect(selectShownFlight(st()).result).toBe(again);
  });
});

describe('CenterToolbar run state', () => {
  const setRun = (run: SimRun | undefined) => {
    const id = st().sims[0]!.id;
    // A result with no resultKey reads as outdated against any design.
    useWorkspaceStore.setState({
      tab: 'results',
      view: 'flight',
      resultSimId: null,
      sims: [{ ...st().sims[0]!, result: {} as never, resultKey: undefined }],
      activeId: id,
      simRuns: run ? { [id]: run } : {},
    });
  };

  beforeEach(() => setRun(undefined));

  it('shows Outdated and no Running chip when nothing is flying', () => {
    renderToolbar();
    expect(screen.getByText('Outdated')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows Running in place of Outdated while the shown flight runs', () => {
    setRun({ phase: 'running' });
    renderToolbar();
    expect(screen.getByRole('status').textContent).toBe('Running');
    expect(screen.queryByText('Outdated')).toBeNull();
  });

  it('shows Queued while the shown flight waits its turn in a batch', () => {
    setRun({ phase: 'queued' });
    renderToolbar();
    expect(screen.getByRole('status').textContent).toBe('Queued');
    expect(screen.queryByText('Outdated')).toBeNull();
  });

  it('shows Failed when the shown flight failed on this design', () => {
    setRun({ phase: 'failed', tree: st().tree });
    renderToolbar();
    expect(screen.getByRole('status').textContent).toBe('Failed');
  });
});

describe('CenterToolbar Outdated chip', () => {
  const setRows = (activeFresh: boolean, shownFresh: boolean) => {
    st().resetWorkspace();
    st().addSim();
    const [a, b] = st().sims.map((x) => ({ ...x, result: {} as never }));
    const keyed = (sim: NonNullable<typeof a>, fresh: boolean) => ({
      ...sim,
      resultKey: fresh ? resultKey(st().tree, configOf(st().configs, sim), sim, st().simPrefs) : undefined,
    });
    useWorkspaceStore.setState({
      tab: 'results',
      view: 'flight',
      sims: [keyed(a!, activeFresh), keyed(b!, shownFresh)],
      activeId: a!.id,
      resultSimId: b!.id,
      simRuns: {},
    });
  };

  it('shows when the picked flight is stale and the active row is fresh', () => {
    setRows(true, false);
    renderToolbar();
    expect(screen.getByText('Outdated')).toBeTruthy();
  });

  it('stays hidden when the picked flight is fresh and the active row is stale', () => {
    setRows(false, true);
    renderToolbar();
    expect(screen.queryByText('Outdated')).toBeNull();
  });
});

describe('CenterToolbar button names', () => {
  beforeEach(() => useWorkspaceStore.setState({ tab: 'design', view: '2d' }));

  it('names each ruler toggle for its side, not its letter', () => {
    renderToolbar();
    for (const side of ['Top', 'Bottom', 'Left', 'Right']) {
      expect(screen.getByRole('button', { name: `${side} ruler` })).toBeTruthy();
    }
  });

  it('keeps the maximize toggle on one name, with the state in aria-pressed', () => {
    const name = 'Expand the drawing to the whole window';
    const { unmount } = renderToolbar();
    expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('false');
    unmount();
    renderWithProviders(
      <CenterToolbar
        resultName="Simulation 1"
        onCtrlSlot={() => {}}
        onPresetSlot={() => {}}
        maxed={true}
        onToggleMaxed={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('true');
  });
});
