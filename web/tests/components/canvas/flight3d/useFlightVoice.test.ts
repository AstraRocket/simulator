// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import {
  calloutsCrossed,
  pickVoice,
  useFlightVoice,
  voicesFor,
  type Callout,
} from '../../../../src/components/canvas/flight3d/useFlightVoice';

const voice = (name: string, lang: string) => ({ name, lang }) as SpeechSynthesisVoice;
const VOICES = [
  voice('Samantha', 'en-US'),
  voice('Daniel', 'en-GB'),
  voice('Anna', 'de-DE'),
  voice('Android English', 'en_AU'),
];

describe('voicesFor', () => {
  it("lists the language's voices in every region", () => {
    expect(voicesFor(VOICES, 'en').map((v) => v.name)).toEqual(['Samantha', 'Daniel', 'Android English']);
    expect(voicesFor(VOICES, 'pt-BR')).toEqual([]);
  });
});

describe('pickVoice', () => {
  it('takes the chosen voice in the language', () => {
    expect(pickVoice(VOICES, 'en', 'Daniel')?.name).toBe('Daniel');
  });

  it('falls back to the region, then any voice in the language, when the choice is missing', () => {
    expect(pickVoice(VOICES, 'en-GB', 'Gone')?.name).toBe('Daniel');
    expect(pickVoice(VOICES, 'en', '')?.name).toBe('Samantha');
  });

  it("never speaks one language in another's voice", () => {
    expect(pickVoice(VOICES, 'de', 'Samantha')?.name).toBe('Anna');
    expect(pickVoice(VOICES, 'ja', 'Samantha')).toBeNull();
  });
});

const CALLOUTS: Callout[] = [
  { time: 0, text: 'Liftoff' },
  { time: 1.2, text: 'Burnout' },
  { time: 1.2, text: 'Separation' },
  { time: 9, text: 'Apogee 275 m', spoken: 'Apogee 275 meters' },
];

describe('calloutsCrossed', () => {
  it('includes an event at 0 when play starts from 0', () => {
    expect(calloutsCrossed(CALLOUTS, 0, 0.1, 1).map((c) => c.text)).toEqual(['Liftoff']);
  });

  it('speaks each event once, and both of a pair at one instant', () => {
    expect(calloutsCrossed(CALLOUTS, 0.1, 1.1, 4)).toEqual([]);
    expect(calloutsCrossed(CALLOUTS, 1.1, 1.3, 1).map((c) => c.text)).toEqual(['Burnout', 'Separation']);
    expect(calloutsCrossed(CALLOUTS, 1.2, 1.4, 1)).toEqual([]);
  });

  it('says nothing on a jump or going back', () => {
    expect(calloutsCrossed(CALLOUTS, 0.1, 9.5, 1)).toEqual([]);
    expect(calloutsCrossed(CALLOUTS, 9.5, 0.5, 1)).toEqual([]);
  });

  it('allows longer steps at a faster speed', () => {
    expect(calloutsCrossed(CALLOUTS, 8, 9.5, 4).map((c) => c.text)).toEqual(['Apogee 275 m']);
  });
});

describe('useFlightVoice', () => {
  const speak = vi.fn();
  const cancel = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('speechSynthesis', { speak, cancel, getVoices: () => VOICES });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        rate = 1;
        voice: unknown = null;
        constructor(public text: string) {}
      },
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    speak.mockReset();
    cancel.mockReset();
  });

  const spoken = () => speak.mock.calls.map((call) => (call[0] as { text: string }).text);
  type Props = { on: boolean; countdown: number | null; playing: boolean; speed: number; nowT: number };
  const base: Props = { on: true, countdown: null, playing: false, speed: 1, nowT: 0 };
  const useVoice = (p: Props) => useFlightVoice({ on: p.on, name: '', rate: 1 }, p, p.nowT, CALLOUTS);

  it('counts down, then calls out events as play passes them', () => {
    const { rerender } = renderHook<void, Props>(useVoice, {
      initialProps: { ...base, countdown: 2 },
    });
    rerender({ ...base, countdown: 1 });
    rerender({ ...base, playing: true });
    rerender({ ...base, playing: true, nowT: 0.1 });
    rerender({ ...base, playing: true, nowT: 0.5 });
    rerender({ ...base, playing: true, nowT: 0.9 });
    rerender({ ...base, playing: true, nowT: 1.25 });
    expect(spoken()).toEqual(['2', '1', 'Liftoff', 'Burnout', 'Separation']);
  });

  it('says units in full, and speaks the event the last tick reaches as play ends', () => {
    const { rerender } = renderHook<void, Props>(useVoice, {
      initialProps: { ...base, playing: true, nowT: 8.8 },
    });
    rerender({ ...base, playing: false, nowT: 9 });
    expect(spoken()).toEqual(['Apogee 275 meters']);
  });

  it('is silent while off, and stops speaking when turned off', () => {
    const { rerender } = renderHook<void, Props>(useVoice, {
      initialProps: { ...base, on: false, playing: true },
    });
    rerender({ ...base, on: false, playing: true, nowT: 0.1 });
    expect(speak).not.toHaveBeenCalled();
    rerender({ ...base, playing: true, nowT: 0.2 });
    rerender({ ...base, on: false, playing: true, nowT: 0.3 });
    expect(cancel).toHaveBeenCalled();
  });

  it('speaks in the chosen voice at the chosen speed', () => {
    renderHook(() => useFlightVoice({ on: true, name: 'Daniel', rate: 1.5 }, { ...base, countdown: 3 }, 0, CALLOUTS));
    const said = speak.mock.calls[0]![0] as { voice: SpeechSynthesisVoice; rate: number };
    expect(said.voice.name).toBe('Daniel');
    expect(said.rate).toBe(1.5);
  });
});
