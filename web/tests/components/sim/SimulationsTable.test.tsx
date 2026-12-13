// @vitest-environment jsdom
// cspell:ignore draglookup -- an OpenRocket .ork element name
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { SimulationsTable } from '../../../src/components/sim/SimulationsTable';
import { configOf, useWorkspaceStore } from '../../../src/state/store';
import { resultKey } from '../../../src/services/flight/simulations';
import { withAeroTable } from '../../../src/services/flight/aeroTables';
import { renderWithProviders } from '../../testing/renderWithProviders';
import type { FlightResult } from '../../../src/engine/types';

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

  it("counts a flight past its drag table's Mach range, as Results does", () => {
    const s = useWorkspaceStore.getState();
    const base = s.sims[0]!;
    const xmlExtra = withAeroTable(undefined, 'drag', { file: 'drag.csv', rows: ['mach,cd', '0,0.5', '0.3,0.45'] });
    const result = {
      summary: { maxMachNumber: 0.8, timeToApogee: 4, flightTime: 30 },
      events: [],
      series: { time: [0], aoa: [0], altitude: [0], velocity: [0] },
      warnings: [],
    } as unknown as FlightResult;
    const flown = { ...base, xmlExtra, result };
    const sim = { ...flown, resultKey: resultKey(s.tree, configOf(s.configs, flown), flown, s.simPrefs) };
    renderWithProviders(
      <SimulationsTable
        sims={[sim]}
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
    const count = screen.getByRole('button', { name: 'Flight warnings (1)' });
    expect(document.getElementById(count.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Drag table ends at Mach 0.3, but this flight reaches Mach 0.8.',
    );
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

describe('SimulationsTable rail length needed', () => {
  // The engine sends null for "no rod is long enough" and leaves the key out when it did not work it out.
  it('says a flight never reaches the speed, in the warning tone, and leaves a figure it did not work out empty', () => {
    {
      const s = useWorkspaceStore.getState();
      const base = s.sims[0]!;
      const flown = (id: string, rail: Record<string, unknown>) => ({
        ...base,
        id,
        name: id,
        result: {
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
            ...rail,
          },
          events: [],
          series: { time: [0] },
        } as unknown as FlightResult,
      });
      renderWithProviders(
        <SimulationsTable
          sims={[
            flown('never', { railLengthNeeded: null }),
            flown('unasked', {}),
            flown('reaches', { railLengthNeeded: 1 }),
          ]}
          activeId={base.id}
          selectedIds={[]}
          runs={{}}
          tree={s.tree}
          configs={s.configs}
          simPrefs={s.simPrefs}
          onPick={() => {}}
          onToggle={() => {}}
          onToggleAll={() => {}}
          onOpenResults={() => {}}
          order={['status', 'name', 'railNeeded']}
        />,
      );
      const heads = screen.getAllByRole('columnheader');
      // Worded for the launcher: Rod or Rail length needed.
      const col = heads.findIndex((h) => /length needed/.test(h.textContent ?? ''));
      expect(col).toBeGreaterThan(0);
      const cellOf = (name: string) => screen.getByText(name).closest('tr')!.children[col]!;
      expect(cellOf('never').textContent).toBe('Never reaches it');
      expect(cellOf('never').className).toContain('text-warn-400');
      expect(cellOf('unasked').textContent).not.toBe('Never reaches it');
      expect(cellOf('unasked').className).not.toContain('text-warn-400');
      expect(cellOf('reaches').textContent).toMatch(/\d/);
    }
  });
});
