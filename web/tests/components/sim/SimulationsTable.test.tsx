// @vitest-environment jsdom
// cspell:ignore draglookup -- an OpenRocket .ork element name
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { SimulationsTable } from '../../../src/components/sim/SimulationsTable';
import { useWorkspaceStore } from '../../../src/state/store';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { FlightResult } from '../../../src/engine/openRocketEngine';

describe('SimulationsTable warning count', () => {
  it('is a button that opens the results and describes each warning', () => {
    const s = useWorkspaceStore.getState();
    const sim = s.sims[0]!;
    const result = {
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
      events: [],
      series: { time: [0] },
      warnings: [{ key: 'Other', message: 'Something odd happened', priority: 'NORMAL' }],
    } as unknown as FlightResult;
    const onOpenResults = vi.fn();
    renderWithProviders(
      <SimulationsTable
        sims={[{ ...sim, result }]}
        activeId={sim.id}
        selectedIds={[]}
        runs={{}}
        tree={s.tree}
        configs={s.configs}
        simPrefs={s.simPrefs}
        onPick={() => {}}
        onToggle={() => {}}
        onToggleAll={() => {}}
        onOpenResults={onOpenResults}
      />,
    );
    const count = screen.getByRole('button', { name: 'Flight warnings (1)' });
    expect(count.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(count.getAttribute('aria-describedby')!)?.textContent).toContain(
      'Something odd happened',
    );
    fireEvent.click(count);
    expect(onOpenResults).toHaveBeenCalledWith(sim.id);
  });
});

describe('SimulationsTable custom aerodynamic data', () => {
  const render = (xmlExtra?: string[]) => {
    const s = useWorkspaceStore.getState();
    const sim = s.sims[0]!;
    renderWithProviders(
      <SimulationsTable
        sims={[{ ...sim, ...(xmlExtra ? { xmlExtra } : {}) }]}
        activeId={sim.id}
        selectedIds={[]}
        runs={{}}
        tree={s.tree}
        configs={s.configs}
        simPrefs={s.simPrefs}
        onPick={() => {}}
        onToggle={() => {}}
        onToggleAll={() => {}}
        onOpenResults={() => {}}
      />,
    );
  };

  it('tags a simulation that flies a desktop table, saying what it replaces', () => {
    render(['<conditions><draglookup><row>mach,cd</row><row>0,0.5</row></draglookup></conditions>']);
    const tag = screen.getByText('Custom aero');
    expect(tag.getAttribute('title')).toContain('Drag table, Extended Barrowman stability');
  });

  it('tags nothing else', () => {
    render();
    expect(screen.queryByText('Custom aero')).toBeNull();
  });
});

describe('SimulationsPane run-table export', () => {
  it('is named for what it does, not for its arrow glyph', async () => {
    // jsdom has no matchMedia; answer "desktop".
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    })) as unknown as typeof window.matchMedia;
    const { SimulationsPane } = await import('../../../src/components/sim/SimulationsPane');
    renderWithProviders(<SimulationsPane />);
    expect(
      screen.getByRole('button', { name: 'Download the run table: every simulation and its results, as CSV' }),
    ).toBeTruthy();
  });
});

describe('SimulationsTable time columns', () => {
  it('name seconds through the translated unit', async () => {
    const { default: i18n } = await import('../../../src/i18n');
    await i18n.changeLanguage('ru');
    try {
      const s = useWorkspaceStore.getState();
      renderWithProviders(
        <SimulationsTable
          sims={s.sims}
          activeId={s.sims[0]!.id}
          selectedIds={[]}
          runs={{}}
          tree={s.tree}
          configs={s.configs}
          simPrefs={s.simPrefs}
          onPick={() => {}}
          onToggle={() => {}}
          onToggleAll={() => {}}
          onOpenResults={() => {}}
        />,
      );
      const second = i18n.t('units.second');
      expect(second).not.toBe('s');
      const heads = screen.getAllByRole('columnheader').map((h) => h.textContent ?? '');
      for (const key of ['sim.toApogee', 'sim.flightTime']) {
        const head = heads.find((h) => h.startsWith(i18n.t(key)));
        expect(head, key).toBe(`${i18n.t(key)} ${second}`);
      }
    } finally {
      await i18n.changeLanguage('en');
    }
  });
});

describe('SimulationsTable row picking', () => {
  const render = (onPick: (id: string, how: string) => void) => {
    const s = useWorkspaceStore.getState();
    const sim = s.sims[0]!;
    renderWithProviders(
      <SimulationsTable
        sims={[sim]}
        activeId={sim.id}
        selectedIds={[]}
        runs={{}}
        tree={s.tree}
        configs={s.configs}
        simPrefs={s.simPrefs}
        onPick={onPick}
        onToggle={() => {}}
        onToggleAll={() => {}}
        onOpenResults={() => {}}
      />,
    );
    return sim;
  };

  it('reads the modifier keys off a click on the row', () => {
    const onPick = vi.fn();
    const sim = render(onPick);
    const row = screen.getByRole('button', { name: sim.name }).closest('tr')!;
    fireEvent.click(row, { shiftKey: true });
    fireEvent.click(row, { metaKey: true });
    fireEvent.click(row);
    expect(onPick.mock.calls).toEqual([
      [sim.id, 'range'],
      [sim.id, 'toggle'],
      [sim.id, 'only'],
    ]);
  });

  it('reports a click on the name once, or a Ctrl-click would undo itself', () => {
    const onPick = vi.fn();
    const sim = render(onPick);
    fireEvent.click(screen.getByRole('button', { name: sim.name }), { ctrlKey: true });
    expect(onPick.mock.calls).toEqual([[sim.id, 'toggle']]);
  });
});
