// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { DesignWarnings } from '../../../src/components/canvas/DesignWarnings';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import type { StaticInfo } from '../../../src/engine/types';

const setInfo = (warningTexts: string[]) =>
  useWorkspaceStore.setState({ info: { warnings: warningTexts.length, warningTexts } as StaticInfo });

const initialTree = useWorkspaceStore.getState().tree;

describe('DesignWarnings', () => {
  beforeEach(() => {
    setInfo([]);
    useWorkspaceStore.setState({ tree: initialTree, sizeNotes: [], warningAcks: {} });
  });

  it('renders nothing when the design is clean', () => {
    const { container } = renderWithProviders(<DesignWarnings />);
    expect(container.innerHTML).toBe('');
  });

  it('translates the kernel key and keeps the component names', () => {
    // TeaVM ships no resource bundles, so the kernel hands back its lookup key.
    setInfo(['[Warning.DISCONTINUITY]:  "Nose cone", "Body tube"']);
    renderWithProviders(<DesignWarnings />);
    expect(screen.getByText('Body diameter discontinuity: "Nose cone", "Body tube"')).toBeTruthy();
  });

  it('counts them, and shows every one', () => {
    setInfo(['[Warning.DISCONTINUITY]:  "Nose cone"', '[Warning.ZERO_AREA_FIN]:  "Fins"']);
    renderWithProviders(<DesignWarnings />);
    expect(screen.getByLabelText('Design warnings (2)')).toBeTruthy();
    expect(screen.getByText('Fin has zero area: "Fins"')).toBeTruthy();
  });

  it('adds a recovery material far outside real densities to the kernel warnings', () => {
    setInfo(['[Warning.DISCONTINUITY]:  "Nose cone"']);
    useWorkspaceStore.setState({
      tree: {
        components: [
          {
            type: 'stage',
            id: 's',
            children: [{ type: 'streamer', id: 'st', name: 'STD-660', surfaceDensity: 90 }],
          },
        ],
      },
    });
    renderWithProviders(<DesignWarnings />);
    expect(screen.getByLabelText('Design warnings (2)')).toBeTruthy();
    expect(screen.getByText(/^STD-660: a fabric density of .+ is far outside what real fabrics weigh/)).toBeTruthy();
  });

  it('folds an acknowledged warning into a counted line, and brings it back on request', () => {
    setInfo(['[Warning.DISCONTINUITY]:  "Nose cone"', '[Warning.ZERO_AREA_FIN]:  "Fins"']);
    renderWithProviders(<DesignWarnings />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Acknowledge' })[0]!);
    // Still counted, no longer listed.
    expect(screen.getByLabelText('Design warnings (2)')).toBeTruthy();
    expect(screen.queryByText('Body diameter discontinuity: "Nose cone"')).toBeNull();
    expect(screen.getByText('Fin has zero area: "Fins"')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Acknowledged \(1\)/ }));
    expect(screen.getByText('Body diameter discontinuity: "Nose cone"')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Un-acknowledge' }));
    expect(screen.queryByRole('button', { name: /^Acknowledged/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Acknowledge' })).toHaveLength(2);
  });

  it('shows an acknowledged warning again when it reads differently', () => {
    setInfo(['[Warning.DISCONTINUITY]:  "Nose cone"']);
    renderWithProviders(<DesignWarnings />);
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge' }));
    expect(screen.queryByText(/^Body diameter discontinuity/)).toBeNull();
    act(() => setInfo(['[Warning.DISCONTINUITY]:  "Nose cone", "Body tube"']));
    expect(screen.getByText('Body diameter discontinuity: "Nose cone", "Body tube"')).toBeTruthy();
  });

  it('shows a size note under the warnings until it is dismissed', () => {
    useWorkspaceStore.setState({
      sizeNotes: [{ id: 'b', rule: 'R1', key: 'sizeNote.tubeWall', values: { part: 'Airframe' } }],
    });
    renderWithProviders(<DesignWarnings />);
    const text =
      'Airframe: the wall was thicker than the radius, so it was set to the radius and the part is now solid.';
    expect(screen.getByText(text)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss note' }));
    expect(screen.queryByText(text)).toBeNull();
    expect(useWorkspaceStore.getState().sizeNotes).toEqual([]);
  });

  it('warns that tube fins 0.1 mm or less in radius are too thin to be hollow', () => {
    useWorkspaceStore.setState({
      tree: {
        components: [
          {
            type: 'stage',
            id: 's',
            children: [
              {
                type: 'bodytube',
                id: 'b',
                name: 'Airframe',
                length: 0.3,
                outerRadius: 0.012,
                thickness: 0.001,
                children: [
                  { type: 'tubefinset', id: 'f', name: 'Straws', finCount: 6, length: 0.1, outerRadius: 0.0001 },
                ],
              },
            ],
          },
        ],
      },
    });
    renderWithProviders(<DesignWarnings />);
    expect(screen.getByText(/^Straws: the tube fins are 0\.1 mm or less in radius/)).toBeTruthy();
  });
});
