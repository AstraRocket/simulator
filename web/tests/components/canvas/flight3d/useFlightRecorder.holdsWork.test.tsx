// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { FlightPlayback } from '../../../../src/components/canvas/flight3d/useFlightPlayback';

vi.mock('../../../../src/services/exports/flightVideo', () => ({
  recordFlightVideo: () => ({ stop: () => Promise.resolve({ blob: new Blob() }) }),
}));

import { useFlightRecorder } from '../../../../src/components/canvas/flight3d/useFlightRecorder';
import { workInProgress } from '../../../../src/state/workInProgress';

const playback = { seek: vi.fn(), setLoop: vi.fn(), setPlaying: vi.fn() } as unknown as FlightPlayback;

describe('a flight video recording', () => {
  it('counts as work in progress until the take ends', async () => {
    const container = document.createElement('div');
    container.appendChild(document.createElement('canvas'));
    const { result } = renderHook(() =>
      useFlightRecorder(
        { current: container },
        playback,
        () => ({}) as never,
        () => ({ base: 'f', title: 'f' }),
      ),
    );
    act(() => result.current.toggle());
    expect(result.current.recording).toBe(true);
    expect(workInProgress()).toBe(true);
    await act(async () => result.current.toggle());
    expect(workInProgress()).toBe(false);
  });
});
