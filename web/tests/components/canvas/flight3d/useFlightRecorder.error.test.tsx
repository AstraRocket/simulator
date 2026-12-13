// @vitest-environment jsdom
// cspell:ignore Dieser kann kein aufnehmen Videorecorder einen Fehler gemeldet -- German, from the de locale the test reads in
import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { FlightPlayback } from '../../../../src/components/canvas/flight3d/useFlightPlayback';
import { KeyedError } from '../../../../src/i18n/keyedError';
import i18n from '../../../../src/i18n';

const failure = vi.hoisted(() => ({ error: null as Error | null, saveError: null as Error | null }));
vi.mock('../../../../src/services/exports/flightVideo', () => ({
  recordFlightVideo: () => {
    if (failure.error) throw failure.error;
    return { stop: async () => ({ blob: new Blob(['frames']) }) };
  },
}));
vi.mock('../../../../src/services/exports/videoMarkers', () => ({
  flightVideoZip: async () => new Blob(['zip']),
}));
vi.mock('../../../../src/services/files/saveFile', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  saveBlob: async () => {
    if (failure.saveError) throw failure.saveError;
    return true;
  },
}));

import { useFlightRecorder } from '../../../../src/components/canvas/flight3d/useFlightRecorder';

const playback = { seek: vi.fn(), setLoop: vi.fn(), setPlaying: vi.fn() } as unknown as FlightPlayback;

function renderRecorder() {
  const container = document.createElement('div');
  container.appendChild(document.createElement('canvas'));
  return renderHook(() =>
    useFlightRecorder(
      { current: container },
      playback,
      () => ({}) as never,
      () => ({ base: 'f', title: 'f' }),
    ),
  ).result;
}

function startFailing(error: Error) {
  failure.error = error;
  const result = renderRecorder();
  act(() => result.current.toggle());
  return result.current.error;
}

describe('a failed flight video recording', () => {
  afterEach(async () => {
    failure.error = null;
    failure.saveError = null;
    await i18n.changeLanguage('en');
  });

  it('shows the reason in the app language', async () => {
    await i18n.changeLanguage('de');
    expect(startFailing(new KeyedError('flight.recordUnsupported'))).toBe(i18n.t('flight.recordUnsupported'));
    expect(i18n.t('flight.recordUnsupported')).toBe('Dieser Browser kann kein Video aufnehmen.');
  });

  it("shows a browser's own message as the translated generic failure", async () => {
    await i18n.changeLanguage('de');
    expect(startFailing(new Error('NotSupportedError: something English'))).toBe(
      'Der Videorecorder hat einen Fehler gemeldet.',
    );
  });

  it('says the video file could not be saved when the save throws', async () => {
    failure.saveError = new Error('NotAllowedError: something English');
    const result = renderRecorder();
    act(() => result.current.toggle());
    expect(result.current.recording).toBe(true);
    await act(async () => result.current.toggle());
    expect(result.current.error).toBe('Could not save the video file.');
  });
});
