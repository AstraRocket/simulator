// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The page's backend is read once per module load, so each case starts from fresh modules.
beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

afterEach(() => localStorage.clear());

const modules = async () => ({
  ...(await import('../../src/engine/backend')),
  ...(await import('../../src/state/workspaceSelectors')),
  ...(await import('../../src/services/storage/settings')),
});

describe('the engine in the result keys', () => {
  it('stays the one the page loaded when another tab stores astra', async () => {
    const { ENGINE_PREF_KEY, pageBackendPref, simPrefsOf, loadSettings } = await modules();
    expect(pageBackendPref()).toBe('auto');
    localStorage.setItem(ENGINE_PREF_KEY, 'astra');
    expect(pageBackendPref()).toBe('auto');
    expect(simPrefsOf(loadSettings()).engine).toBeUndefined();
  });

  it('stays astra on an astra page when another tab stores OpenRocket', async () => {
    const { ENGINE_PREF_KEY, pageBackendPref, simPrefsOf, loadSettings } = await modules();
    localStorage.setItem(ENGINE_PREF_KEY, 'astra');
    expect(pageBackendPref()).toBe('astra');
    localStorage.setItem(ENGINE_PREF_KEY, 'auto');
    expect(simPrefsOf(loadSettings()).engine).toBe('astra');
  });

  it('is the preference the backend loaded with, as a switch whose reload was canceled leaves it', async () => {
    const { ENGINE_PREF_KEY, engine, pageBackendPref, storeBackendPref, simPrefsOf, loadSettings } = await modules();
    const { astraBackend } = await import('../../src/engine/backends/astra');
    vi.spyOn(astraBackend, 'load').mockResolvedValue('astra');
    await expect(engine().load(undefined, 'astra')).resolves.toBe('astra');
    expect(storeBackendPref('auto')).toBe(true);
    expect(localStorage.getItem(ENGINE_PREF_KEY)).toBe('auto');
    expect(pageBackendPref()).toBe('astra');
    expect(simPrefsOf(loadSettings()).engine).toBe('astra');
  });
});
