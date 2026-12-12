// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, cleanup } from '@testing-library/react';
import { PlaybackTab, SimTab } from '../../../src/components/layout/SettingsTabs';
import { useConfirmStore } from '../../../src/state/confirmStore';
import { useEngineStore } from '../../../src/state/engineStore';
import { readSettings, renderWithProviders, seedSettings } from '../../testing/renderWithProviders';

beforeEach(() => localStorage.clear());

describe('a Settings tab alone', () => {
  it('writes the playback speed', () => {
    seedSettings({ replaySpeed: 1 });
    renderWithProviders(<PlaybackTab />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '4' } });
    expect(readSettings()['replaySpeed']).toBe(4);
  });

  it('writes the flight path effects', () => {
    renderWithProviders(<PlaybackTab />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Effects' }));
    expect(readSettings()['flightEffects']).toBe(false);
  });

  it('shows the simulation defaults', () => {
    renderWithProviders(<SimTab />);
    expect(screen.getByLabelText('Time step')).toBeTruthy();
    expect(screen.getByLabelText('Max angle step')).toBeTruthy();
  });

  it('explains the max angle step, as the simulation editor does', () => {
    renderWithProviders(<SimTab />);
    expect(screen.getByText(/The most the rocket may rotate in one integration step/)).toBeTruthy();
  });
});

describe('a numeric setting', () => {
  const timeStep = () => (readSettings()['simulation'] as Record<string, number> | undefined)?.['timeStep'];

  it('is written on blur, not on each key', () => {
    renderWithProviders(<SimTab />);
    const box = screen.getByRole('spinbutton', { name: 'Time step' });
    const before = timeStep();
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: '0.0' } });
    fireEvent.change(box, { target: { value: '0.02' } });
    expect(timeStep()).toBe(before);
    fireEvent.blur(box);
    expect(timeStep()).toBe(0.02);
  });
});

describe('a speed warning limit', () => {
  it('takes a 0 as the smallest limit it keeps, not as the default it would come back as', () => {
    renderWithProviders(<SimTab />);
    const box = screen.getByRole('spinbutton', { name: 'Min launcher-exit velocity' });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: '0' } });
    fireEvent.blur(box);
    const sim = readSettings()['simulation'] as Record<string, number>;
    expect(sim['railExitVelocityMin']).toBeCloseTo(0.1, 9);
  });

  it("offers desktop's drogue low-speed warning, and says no run warns on it", () => {
    renderWithProviders(<SimTab />);
    const box = screen.getByRole('spinbutton', { name: 'Drogue deploy speed (min)' });
    expect(screen.getByText(/does not warn on it yet, so neither does this app/)).toBeTruthy();
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: '5' } });
    fireEvent.blur(box);
    expect((readSettings()['simulation'] as Record<string, number>)['drogueLowSpeedWarn']).toBe(5);
  });
});

describe('the aerodynamic model', () => {
  const model = () => (readSettings()['simulation'] as Record<string, unknown> | undefined)?.['aeroModel'];
  const select = () => screen.getByRole('combobox', { name: /Aerodynamic model/ });
  const asked = () => useConfirmStore.getState().request;

  beforeEach(() => {
    useConfirmStore.getState().settle(false);
    // The MMRocket model runs on astra only.
    useEngineStore.setState({ backend: 'astra' });
  });
  afterEach(() => useEngineStore.setState({ backend: null }));

  it('is not offered on OpenRocket', () => {
    useEngineStore.setState({ backend: 'or-wasm' });
    renderWithProviders(<SimTab />);
    expect(screen.queryByRole('combobox', { name: /Aerodynamic model/ })).toBeNull();
  });

  it('asks before the MMRocket model, and stays on OpenRocket when the warning is canceled', async () => {
    renderWithProviders(<SimTab />);
    fireEvent.change(select(), { target: { value: 'mmrocket' } });
    expect(asked()?.message).toMatch(/no longer match desktop OpenRocket/);
    useConfirmStore.getState().settle(false);
    await waitFor(() => expect(asked()).toBeNull());
    expect(model()).not.toBe('mmrocket');
  });

  it('switches once confirmed', async () => {
    renderWithProviders(<SimTab />);
    fireEvent.change(select(), { target: { value: 'mmrocket' } });
    useConfirmStore.getState().settle(true);
    await waitFor(() => expect(model()).toBe('mmrocket'));
  });

  it('goes back to OpenRocket without asking', () => {
    seedSettings({ simulation: { aeroModel: 'mmrocket' } });
    renderWithProviders(<SimTab />);
    fireEvent.change(select(), { target: { value: 'openrocket' } });
    expect(asked()).toBeNull();
    expect(model()).toBe('openrocket');
  });

  it('reads settings saved with either RASAero switch on as the MMRocket model', () => {
    for (const old of [{ rogersKbf: true }, { supersonicAero: true }]) {
      seedSettings({ simulation: old });
      renderWithProviders(<SimTab />);
      expect((select() as HTMLSelectElement).value).toBe('mmrocket');
      cleanup();
    }
    seedSettings({ simulation: { rogersKbf: false } });
    renderWithProviders(<SimTab />);
    expect((select() as HTMLSelectElement).value).toBe('openrocket');
  });
});
