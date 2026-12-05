import { create } from 'zustand';
import { engine, storeBackendPref, type SelectableBackend } from '../engine/backend';
import type { BackendId, EngineLoadStatus } from '../engine/contract';
import { errorReason, type Keyed } from '../i18n/keyedError';

// A stalled fetch neither resolves nor rejects, so the app mounts before the engine loads.
type EnginePhase = 'loading' | 'ready' | 'failed';

const SLOW_AFTER_MS = 15_000;

interface EngineState {
  phase: EnginePhase;
  backend: BackendId | null;
  status: EngineLoadStatus | null;
  slow: boolean;
  error: string | Keyed | null;
  needsReload: boolean;
  start: () => void;
  retry: () => void;
  reload: () => void;
}

export const useEngineStore = create<EngineState>((set) => {
  // An abandoned (stalled) load keeps running; its callbacks must not overwrite a newer attempt.
  let attempt = 0;
  let slowTimer: ReturnType<typeof setTimeout> | null = null;
  let offLost: (() => void) | null = null;

  const clearSlowTimer = () => {
    if (slowTimer !== null) clearTimeout(slowTimer);
    slowTimer = null;
  };

  const run = () => {
    const mine = attempt;
    clearSlowTimer();
    slowTimer = setTimeout(() => {
      if (mine === attempt) set({ slow: true, needsReload: !engine().retryCanRecover() });
    }, SLOW_AFTER_MS);
    set({ phase: 'loading', status: null, error: null, slow: false });

    engine()
      .load((s) => {
        if (mine === attempt) set({ status: s, needsReload: !engine().retryCanRecover() });
      })
      .then((backend) => {
        if (mine !== attempt) return;
        clearSlowTimer();
        set({ phase: 'ready', backend, status: null, error: null, slow: false });
        // A loaded engine that is lost (astra's kernel trapped) is loading again: this waits for that load, through
        // `load`, as for the first; a failed reload ends `failed`, with Retry.
        offLost?.();
        offLost = engine().onLost(() => {
          attempt++;
          run();
        });
      })
      .catch((e: unknown) => {
        if (mine !== attempt) return;
        clearSlowTimer();
        console.warn('engine load failed', e);
        set({ phase: 'failed', error: errorReason(e), status: null, needsReload: !engine().retryCanRecover() });
      });
  };

  return {
    phase: 'loading',
    backend: null,
    status: null,
    slow: false,
    error: null,
    needsReload: false,
    start: run,
    retry: () => {
      attempt++;
      engine().resetLoad();
      run();
    },
    reload: () => location.reload(),
  };
});

export const useEngineReady = (): boolean => useEngineStore((s) => s.phase === 'ready');

/**
 * Settings' engine choice. A backend is chosen once per page, the sim workers' included, so the choice is stored
 * and the page reloads to load it; the workspace is kept by the unload flush and the reload's restore. Where the
 * browser refuses to store it, nothing changes and this returns false.
 */
export function switchBackend(pref: SelectableBackend): boolean {
  if (!storeBackendPref(pref)) return false;
  location.reload();
  return true;
}
