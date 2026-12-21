// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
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

  it('comes right after Flight among the result views', () => {
    expect(RESULT_VIEWS.slice(0, 2)).toEqual(['flight', 'summary']);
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
