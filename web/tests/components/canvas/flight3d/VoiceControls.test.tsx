// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { VoiceBarControls, VoiceSettingsRows } from '../../../../src/components/canvas/flight3d/VoiceControls';
import { readSettings, renderWithProviders, seedSettings } from '../../../testing/renderWithProviders';

const VOICES = [
  { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha' },
  { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel' },
  { name: 'Anna', lang: 'de-DE', voiceURI: 'anna' },
];
const speak = vi.fn();

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('speechSynthesis', {
    speak,
    cancel: vi.fn(),
    getVoices: () => VOICES,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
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
});

const voiceSetting = () => readSettings()['flightVoice'] as { on: boolean; name: string; rate: number };

describe('VoiceBarControls', () => {
  it('shows the voice list only while the voice is on, and stores the pick', () => {
    renderWithProviders(<VoiceBarControls buttonClass="" selectClass="" />);
    expect(screen.queryByRole('combobox', { name: 'Voice' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Voice callouts' }));
    expect(voiceSetting().on).toBe(true);
    const list = screen.getByRole('combobox', { name: 'Voice' });
    expect([...list.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Default voice',
      'Samantha',
      'Daniel',
    ]);
    fireEvent.change(list, { target: { value: 'Daniel' } });
    expect(voiceSetting().name).toBe('Daniel');
  });
});

describe('VoiceSettingsRows', () => {
  it('stores the speed and plays a sample in the chosen voice', () => {
    seedSettings({ flightVoice: { on: true, name: 'Daniel', rate: 1 } });
    renderWithProviders(<VoiceSettingsRows />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Voice speed' }), { target: { value: '1.5' } });
    expect(voiceSetting().rate).toBe(1.5);
    fireEvent.click(screen.getByRole('button', { name: 'Test' }));
    const said = speak.mock.calls[0]![0] as { text: string; rate: number; voice: { name: string } };
    expect(said.text).toBe('3, 2, 1. Liftoff. Apogee, 275 meters.');
    expect(said.voice.name).toBe('Daniel');
    expect(said.rate).toBe(1.5);
  });
});
