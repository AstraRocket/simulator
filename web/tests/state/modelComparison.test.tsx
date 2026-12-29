// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, renderHook, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';

const simulateMock = vi.hoisted(() => vi.fn());
vi.mock('../../src/engine/simClient', async (orig) => ({
  ...(await orig<typeof import('../../src/engine/simClient')>()),
  simulateInWorker: simulateMock,
}));

import { useWorkspaceStore, isModelComparisonStale } from '../../src/state/store';
import { useEngineStore } from '../../src/state/engineStore';
import { ModelComparisonCard } from '../../src/components/sim/ModelComparisonCard';
import { RunButton } from '../../src/components/sim/RunButton';
import { seatMotor } from '../testing/seatMotor';
import { renderWithProviders, seedSettings } from '../testing/renderWithProviders';
import i18n from '../../src/i18n';
import { useStageTraces } from '../../src/components/canvas/charts/useChartSeries';
import { C6 } from '../../src/engine/api';
import type { FlightResult } from '../../src/engine/types';
import type { SimPayload } from '../../src/engine/simProtocol';

const st = () => useWorkspaceStore.getState();
const id = () => st().sims[0]!.id;
const backend = useEngineStore.getState().backend;
const prefs = st().simPrefs;

const flight = (maxMachNumber: number) =>
  ({ summary: { maxMachNumber }, events: [], series: { time: [0, 1] }, warnings: [] }) as unknown as FlightResult;

const machRow = (name: RegExp) =>
  within(screen.getByRole('columnheader', { name: /mach/i }).closest('table')!).getByRole('row', { name });

describe('one simulation flown with every model', () => {
  let calls: SimPayload[];

  beforeEach(() => {
    calls = [];
    simulateMock.mockReset();
    simulateMock.mockImplementation((p: SimPayload) => {
      calls.push(p);
      return Promise.resolve(flight(p.options.aeroModel === 'mmrocket' ? 1.25 : 1.5));
    });
    st().setSimPrefs({ ...prefs, engine: 'astra', aeroModel: 'openrocket', randomSeed: null });
    useWorkspaceStore.setState({
      sims: st().sims.map((x) => ({ ...x, result: null, prefs: undefined })),
      modelComparison: null,
      err: null,
    });
    seatMotor(st().sims[0]!.name, C6);
  });
  afterEach(() =>
    act(() => {
      useEngineStore.setState({ backend });
      st().setSimPrefs(prefs);
    }),
  );

  it('flies each model once, on one seed, without adding a simulation', async () => {
    const before = st().sims.length;
    await st().runAllModels(id());
    expect(calls.map((c) => c.options.aeroModel)).toEqual(['openrocket', 'mmrocket']);
    expect(new Set(calls.map((c) => c.options.randomSeed)).size).toBe(1);
    expect(calls[0]!.options.randomSeed).toBeTypeOf('number');
    expect(st().sims).toHaveLength(before);
    expect(st().modelComparisonRun).toBeNull();
    expect(st()).toMatchObject({ tab: 'results', view: 'summary', resultSimId: id() });
  });

  it("keeps the simulation's own model's flight as its result", async () => {
    st().setSimPref('aeroModel', 'mmrocket');
    await st().runAllModels(id());
    expect(st().modelComparison!.own).toBe('mmrocket');
    expect(st().sims[0]!.result!.summary.maxMachNumber).toBe(1.25);
  });

  it('keeps the model that flew when the other fails, and says which failed', async () => {
    simulateMock.mockImplementation((p: SimPayload) =>
      p.options.aeroModel === 'mmrocket' ? Promise.reject(new Error('boom')) : Promise.resolve(flight(1.5)),
    );
    await st().runAllModels(id());
    expect(st().modelComparison!.flights.map((f) => f.model)).toEqual(['openrocket']);
    expect(st().err).toMatch(/MMRocket.*boom/);
  });

  it('leaves everything alone when canceled', async () => {
    let settle = () => {};
    simulateMock.mockImplementation(() => new Promise((resolve) => (settle = () => resolve(flight(1)))));
    simulateMock.mockImplementationOnce(() => Promise.resolve(flight(1)));
    const done = st().runAllModels(id());
    st().cancelAllModels();
    settle();
    await done;
    expect(st().modelComparison).toBeNull();
    expect(st().modelComparisonRun).toBeNull();
    expect(st().sims[0]!.result).toBeNull();
  });

  it('does not fly off astra', async () => {
    st().setSimPrefs({ ...prefs, engine: undefined });
    await st().runAllModels(id());
    expect(calls).toHaveLength(0);
  });

  it('is stale once the simulation changes', async () => {
    await st().runAllModels(id());
    expect(isModelComparisonStale(st(), st().modelComparison!)).toBe(false);
    st().patchLaunch({ launchRodAngleDeg: 7 });
    expect(isModelComparisonStale(st(), st().modelComparison!)).toBe(true);
  });

  it('shows each model on a line with its difference', async () => {
    await st().runAllModels(id());
    renderWithProviders(<ModelComparisonCard />);
    expect(machRow(/^OpenRocket/).textContent).toContain('1.50');
    expect(machRow(/^MMRocket/).textContent).toMatch(/1\.25\s*\([-−]0\.25\)/);
  });

  it('shows no difference where both models read the same', async () => {
    simulateMock.mockImplementation((p: SimPayload) =>
      Promise.resolve(flight(p.options.aeroModel === 'mmrocket' ? 1.5001 : 1.5)),
    );
    await st().runAllModels(id());
    renderWithProviders(<ModelComparisonCard />);
    expect(machRow(/^MMRocket/).textContent).not.toContain('(');
  });

  it('opens the Results view picked in the settings, for this and for a plain run', async () => {
    seedSettings({ simulation: { viewAfterRun: 'ground' } });
    await st().runAllModels(id());
    expect(st().view).toBe('ground');
    st().setView('flight');
    await st().runSims([id()]);
    expect(st().view).toBe('ground');
    seedSettings({ simulation: { viewAfterRun: 'nowhere' } });
    await st().runSims([id()]);
    expect(st().view).toBe('summary');
    localStorage.clear();
  });

  it('gives the charts a line for each model, until the simulation is run again', async () => {
    await st().runAllModels(id());
    const shown = () => ({ id: id(), name: 'x', result: st().sims[0]!.result! });
    const { result, rerender } = renderHook(({ f }) => useStageTraces(f), {
      initialProps: { f: shown() },
      wrapper: ({ children }) => <I18nextProvider i18n={i18n}>{children}</I18nextProvider>,
    });
    expect(result.current.map((b) => [b.name, b.model])).toEqual([
      ['OpenRocket', undefined],
      ['MMRocket', 'mmrocket'],
    ]);
    expect(new Set(result.current.map((b) => b.color)).size).toBe(2);
    rerender({ f: { ...shown(), result: flight(1.5) } });
    expect(result.current).toHaveLength(1);
  });

  it('is offered on astra only', async () => {
    useWorkspaceStore.setState({ info: { length: 0.3, mass: 0.07 } as never });
    useEngineStore.setState({ backend: 'astra' });
    const { unmount } = renderWithProviders(<RunButton />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Run all models' })));
    expect(calls).toHaveLength(2);
    unmount();
    useEngineStore.setState({ backend: 'wasm' as never });
    renderWithProviders(<RunButton />);
    expect(screen.queryByRole('button', { name: 'Run all models' })).toBeNull();
  });
});
