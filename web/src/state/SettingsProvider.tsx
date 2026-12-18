import { useCallback, useMemo, useState, type ReactNode, useEffect, useRef } from 'react';
import {
  defaultSettings,
  isSettingsStorageKey,
  loadSettings,
  loadStoredSettings,
  saveSettings,
  unknownStoredSettings,
  type Settings,
} from '../services/storage/settings';
import { applyTheme, followSystemTheme } from '../services/app/theme';
import { useWorkspaceStore } from './store';
import { SettingsContext, type SettingsSection } from './useSettings';

// Deferred: a zustand write inside `setSettings`'s updater is a store write during render.
const reportRefused = () => {
  queueMicrotask(() => useWorkspaceStore.getState().warnStorageFull());
};

/**
 * `next` with every value that did not change taken from `prev`. Settings are re-read from storage on each change,
 * so without this every section would be a new object, and a view memoized on one (the 3D path's colors) would
 * rebuild, and lose its camera, when an unrelated switch is flipped.
 */
function keepUnchanged(prev: Settings, next: Settings): Settings {
  const out: Record<string, unknown> = { ...next };
  for (const [k, v] of Object.entries(out)) {
    const was = (prev as unknown as Record<string, unknown>)[k];
    if (was !== v && typeof v === 'object' && v !== null && JSON.stringify(was) === JSON.stringify(v)) out[k] = was;
  }
  return out as unknown as Settings;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);

  useEffect(() => {
    applyTheme(settings.theme);
    return followSystemTheme(settings.theme);
  }, [settings.theme]);

  // Only read, never written, so two tabs cannot echo one change.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isSettingsStorageKey(e.key)) setSettings((s) => keepUnchanged(s, loadSettings()));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Persist from events, never an effect on `settings`: that would drop a newer build's keys on mount.
  const unsaved = useRef<Partial<Settings>>({});
  const apply = useCallback(
    (make: (base: Settings) => Partial<Settings>) =>
      setSettings((s) => {
        const base = { ...(loadStoredSettings() ?? s), ...unsaved.current };
        const patch = make(base);
        const next = { ...base, ...patch };
        if (saveSettings({ ...unknownStoredSettings(), ...next })) unsaved.current = {};
        else {
          unsaved.current = { ...unsaved.current, ...patch };
          reportRefused();
        }
        return keepUnchanged(s, next);
      }),
    [],
  );
  const update = useCallback((patch: Partial<Settings>) => apply(() => patch), [apply]);
  const updateSection = useCallback(
    <K extends SettingsSection>(key: K, patch: Partial<Settings[K]>) =>
      apply((base) => ({ [key]: { ...base[key], ...patch } })),
    [apply],
  );
  // A refused reset is held like a refused change: the next change lays it over what storage still holds.
  const reset = useCallback(() => {
    const fresh = defaultSettings();
    if (saveSettings(fresh)) unsaved.current = {};
    else {
      unsaved.current = fresh;
      reportRefused();
    }
    setSettings(fresh);
  }, []);
  const value = useMemo(() => ({ settings, update, updateSection, reset }), [settings, update, updateSection, reset]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
