// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { useWorkspaceStore } from '../../../src/state/store';
import { FlightWarnings } from '../../../src/components/sim/FlightWarnings';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { FlightResult } from '../../../src/engine/api';

describe('FlightWarnings priority', () => {
  const sim = (priority: string) =>
    ({ warnings: [{ key: 'w', message: 'Something happened', priority }] }) as unknown as FlightResult;

  it('names a HIGH warning as serious', () => {
    renderWithProviders(<FlightWarnings sim={sim('HIGH')} />);
    expect(screen.getByRole('listitem').textContent).toMatch(/^⚠Serious: /);
  });

  it('adds nothing to a NORMAL one', () => {
    renderWithProviders(<FlightWarnings sim={sim('NORMAL')} />);
    expect(screen.getByRole('listitem').textContent).not.toContain('Serious');
  });
});

describe('FlightWarnings acknowledging', () => {
  const before = useWorkspaceStore.getState();
  afterEach(() =>
    act(() => useWorkspaceStore.setState({ sims: before.sims, activeId: before.activeId, warningAcks: {} })),
  );

  const flown = (speed: number, extra: object[] = []) =>
    ({
      warnings: [
        {
          key: 'RECOVERY_HIGH_SPEED',
          message: `[Warning.RECOVERY_HIGH_SPEED] (${speed} m/s):  "Parachute"`,
          priority: 'NORMAL',
          sourceIds: ['chute'],
        },
        ...extra,
      ],
    }) as unknown as FlightResult;

  const show = (result: FlightResult) =>
    act(() =>
      useWorkspaceStore.setState({
        sims: [{ id: 'x', name: 'X', configId: 'c', launch: {}, result }],
        activeId: 'x',
        resultSimId: null,
      } as never),
    );

  it('folds an acknowledged warning, keeps it folded when slower, and returns it when faster', () => {
    const first = flown(24.6);
    show(first);
    const view = renderWithProviders(<FlightWarnings sim={first} />);
    const again = (result: FlightResult) => {
      view.unmount();
      show(result);
      return renderWithProviders(<FlightWarnings sim={result} />);
    };
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge' }));
    expect(screen.queryByText(/Recovery device deployed at high speed/)).toBeNull();
    expect(screen.getByRole('button', { name: /^Acknowledged \(1\)/ })).toBeTruthy();

    const slowerView = again(flown(20));
    expect(screen.queryByText(/Recovery device deployed at high speed/)).toBeNull();

    slowerView.unmount();
    const faster = flown(30);
    show(faster);
    renderWithProviders(<FlightWarnings sim={faster} />);
    expect(screen.getByText(/Recovery device deployed at high speed/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Acknowledged/ })).toBeNull();
  });

  it('offers no button on a serious warning, or on a flight that is not the shown simulation', () => {
    const serious = flown(24.6, [{ key: 'w', message: '[Warning.TUMBLE_UNDER_THRUST]', priority: 'HIGH' }]);
    show(serious);
    renderWithProviders(<FlightWarnings sim={serious} />);
    expect(screen.getAllByRole('button', { name: 'Acknowledge' })).toHaveLength(1);
  });

  it('shows everything, with no buttons, for a flight the workspace is not showing', () => {
    show(flown(24.6));
    renderWithProviders(<FlightWarnings sim={flown(24.6)} />);
    expect(screen.queryByRole('button', { name: 'Acknowledge' })).toBeNull();
    expect(screen.getByText(/Recovery device deployed at high speed/)).toBeTruthy();
  });
});
