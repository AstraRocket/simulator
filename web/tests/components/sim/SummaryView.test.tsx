// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { useWorkspaceStore } from '../../../src/state/store';
import { SummaryView } from '../../../src/components/sim/SummaryView';
import { ResultsColumn } from '../../../src/components/layout/AppPanes';
import { RESULT_VIEWS } from '../../../src/state/tabs';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { FlightResult } from '../../../src/engine/types';

const flown = {
  summary: {
    maxAltitude: 100,
    maxVelocity: 50,
    maxAcceleration: 100,
    maxMachNumber: 0.2,
    timeToApogee: 4,
    flightTime: 30,
    groundHitVelocity: 5,
    launchRodVelocity: 20,
    deploymentVelocity: null,
    optimumDelay: null,
  },
  events: [{ type: 'APOGEE', time: 1 }],
  series: { time: [0, 1, 2], altitude: [0, 100, 0], velocity: [0, 0, 5] },
} as unknown as FlightResult;

describe('SummaryView', () => {
  const before = useWorkspaceStore.getState();
  afterEach(() =>
    act(() =>
      useWorkspaceStore.setState({ sims: before.sims, activeId: before.activeId, view: before.view, tab: before.tab }),
    ),
  );

  it('comes first, before Flight, among the result views', () => {
    expect(RESULT_VIEWS.slice(0, 2)).toEqual(['summary', 'flight']);
  });

  it('shows the summary cards and the flight events of the shown simulation', () => {
    act(() =>
      useWorkspaceStore.setState({
        sims: [{ id: 'x', name: 'X', configId: 'c', launch: {}, result: flown }],
        activeId: 'x',
        resultSimId: null,
      } as never),
    );
    renderWithProviders(<SummaryView />);
    expect(screen.getByText('Apogee', { selector: 'div' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Flight events' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download flight summary (.pdf)' })).toBeTruthy();
  });

  describe('with several aerodynamic models flown', () => {
    const own = {
      ...flown,
      summary: { ...flown.summary, maxAltitude: 321 },
      events: [
        { type: 'APOGEE', time: 1 },
        { type: 'GROUND_HIT', time: 2 },
      ],
    } as unknown as FlightResult;
    const other = {
      ...flown,
      summary: { ...flown.summary, maxAltitude: 287 },
      events: [
        { type: 'BURNOUT', time: 0.5 },
        { type: 'APOGEE', time: 1.25 },
      ],
    } as unknown as FlightResult;
    const fly = (hiddenModels: string[] = []) =>
      act(() =>
        useWorkspaceStore.setState({
          sims: [{ id: 'x', name: 'X', configId: 'c', launch: {}, result: own }],
          activeId: 'x',
          resultSimId: null,
          hiddenModels,
          modelComparison: {
            simId: 'x',
            own: 'openrocket',
            flights: [
              { model: 'openrocket', result: own },
              { model: 'mmrocket', result: other },
            ],
            inputs: {},
          },
        } as never),
      );
    afterEach(() => act(() => useWorkspaceStore.setState({ modelComparison: null, hiddenModels: [] })));

    it('compares the figures and the events in place of cards, above each model’s own events', () => {
      fly();
      renderWithProviders(<SummaryView />);
      expect(screen.queryByRole('region', { name: /^Simulation results/ })).toBeNull();
      const figures = within(screen.getByRole('region', { name: 'Aerodynamic models' }));
      expect(figures.getAllByRole('row', { name: /^OpenRocket.* 321/ })).toHaveLength(1);
      expect(figures.getAllByRole('row', { name: /^MMRocket.* 287.*\([-−]34/ })).toHaveLength(1);
      expect(screen.getAllByRole('region', { name: /^Flight events · / })).toHaveLength(2);

      const compared = within(screen.getByRole('region', { name: 'Flight events compared' }));
      const cells = (name: RegExp) =>
        [...compared.getByRole('rowheader', { name }).closest('tbody')!.rows].map(
          (r) => within(r).getAllByRole('cell')[0]!.textContent,
        );
      expect(cells(/^Apogee/)).toEqual(['1.00', '1.25(+0.25)']);
      // An event only one of them has.
      expect(cells(/^Burnout/)).toEqual(['', '0.50']);
      expect(cells(/^Landing/)).toEqual(['2.00', '']);
      expect(
        compared.getAllByRole('rowheader', { name: /^(Burnout|Apogee|Landing)/ }).map((h) => h.textContent.trim()),
      ).toEqual(['Burnout', 'Apogee', 'Landing']);
    });

    it('lists the figures by name in its Columns menu, and keeps the ones turned off out', () => {
      fly();
      const { unmount } = renderWithProviders(<SummaryView />);
      const region = () => within(screen.getByRole('region', { name: 'Aerodynamic models' }));
      const boxes = region().getAllByRole('checkbox', { hidden: true });
      const names = boxes.map((b) => b.closest('label')!.textContent.trim());
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
      fireEvent.click(boxes[names.indexOf('Apogee')]!);
      expect(region().queryByRole('columnheader', { name: 'Apogee' })).toBeNull();
      unmount();
      renderWithProviders(<SummaryView />);
      expect(region().queryByRole('columnheader', { name: 'Apogee' })).toBeNull();
      localStorage.clear();
    });

    it('goes back to the cards with one model shown', () => {
      fly(['openrocket']);
      renderWithProviders(<SummaryView />);
      expect(screen.queryByText('Aerodynamic models')).toBeNull();
      expect(screen.queryByRole('region', { name: 'Flight events compared' })).toBeNull();
      const cards = screen.getByRole('region', { name: 'Simulation results · MMRocket' });
      expect(within(cards).getByText(/^287(\.0+)?$/)).toBeTruthy();
    });

    it('shows only the cards once the simulation has run again on its own', () => {
      fly();
      act(() =>
        useWorkspaceStore.setState((st) => ({ sims: st.sims.map((x) => ({ ...x, result: { ...own } })) }) as never),
      );
      renderWithProviders(<SummaryView />);
      expect(screen.queryByText('Aerodynamic models')).toBeNull();
      expect(screen.queryByRole('region', { name: 'Flight events compared' })).toBeNull();
      expect(screen.getByRole('region', { name: 'Simulation results' })).toBeTruthy();
    });

    it('keeps each model’s cards in the side panel', () => {
      fly();
      const split = { width: 300, reserve: 0, onDrag: () => {}, onCommit: () => {} };
      renderWithProviders(<ResultsColumn open desktop split={split} style={{}} />);
      expect(screen.getAllByRole('region', { name: /^Simulation results · / })).toHaveLength(2);
    });
  });

  it('opens from the side panel, which no longer lists the events itself', () => {
    act(() =>
      useWorkspaceStore.setState({
        sims: [{ id: 'x', name: 'X', configId: 'c', launch: {}, result: flown }],
        activeId: 'x',
        resultSimId: null,
      } as never),
    );
    const split = { width: 300, reserve: 0, onDrag: () => {}, onCommit: () => {} };
    renderWithProviders(<ResultsColumn open desktop split={split} style={{}} />);
    expect(screen.queryByRole('region', { name: 'Flight events' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open full summary' }));
    expect(useWorkspaceStore.getState().view).toBe('summary');
  });
});
