import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VoiceSettings } from '../../../services/storage/settings';

export interface Callout {
  time: number;
  /** As the screen shows it ("Apogee 275 m"). */
  text: string;
  /** As the voice says it ("Apogee 275 meters"), where it differs. */
  spoken?: string;
}

/** Which voice and how fast. */
export type VoiceChoice = Pick<VoiceSettings, 'name' | 'rate'>;

// A step longer than this much real time, times the playback speed, is a jump, not play.
const JUMP_S = 0.5;

/** Whether this browser can speak. */
export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * The callouts play passes going from `from` to `to` seconds of flight; none on a jump or going back.
 * From 0 the step includes 0, so an event at liftoff still speaks.
 */
export function calloutsCrossed(callouts: readonly Callout[], from: number, to: number, speed: number): Callout[] {
  if (to <= from || to - from > JUMP_S * speed) return [];
  return callouts.filter((c) => (from <= 0 ? c.time >= from : c.time > from) && c.time <= to);
}

// Android reports `en_US`.
const baseOf = (lang: string) => lang.replace('_', '-').split('-')[0]!.toLowerCase();

/** The voices that speak `lang`, in any of its regions. */
export function voicesFor(voices: readonly SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice[] {
  const base = baseOf(lang);
  return voices.filter((v) => baseOf(v.lang) === base);
}

/**
 * The chosen voice where this device has it in `lang`, else one for the language's region, else any in the
 * language. Null leaves it to the browser, whose default may speak another language.
 */
export function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  lang: string,
  name: string,
): SpeechSynthesisVoice | null {
  const mine = voicesFor(voices, lang);
  return mine.find((v) => v.name === name) ?? mine.find((v) => v.lang === lang) ?? mine[0] ?? null;
}

function say(text: string, lang: string, choice: VoiceChoice) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = choice.rate;
  utterance.voice = pickVoice(speechSynthesis.getVoices(), lang, choice.name);
  speechSynthesis.speak(utterance);
}

/** Says `text` now, cutting off anything still speaking: the settings' sample. */
export function sayNow(text: string, lang: string, choice: VoiceChoice) {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  say(text, lang, choice);
}

/** The installed voices for the app's language; browsers fill the list in after the page loads. */
export function useVoices(): SpeechSynthesisVoice[] {
  const { i18n } = useTranslation();
  const [all, setAll] = useState<SpeechSynthesisVoice[]>(() => (canSpeak() ? speechSynthesis.getVoices() : []));
  useEffect(() => {
    if (!canSpeak()) return;
    const synth = speechSynthesis;
    const load = () => setAll(synth.getVoices());
    synth.addEventListener('voiceschanged', load);
    return () => synth.removeEventListener('voiceschanged', load);
  }, []);
  return useMemo(() => voicesFor(all, i18n.language), [all, i18n.language]);
}

/** Speaks the countdown and each callout as play passes it, while the voice is on. */
export function useFlightVoice(
  voice: VoiceSettings | null,
  playback: { countdown: number | null; playing: boolean; speed: number },
  nowT: number,
  callouts: readonly Callout[],
) {
  const { countdown, playing, speed } = playback;
  const on = voice?.on === true;
  const name = voice?.name ?? '';
  const rate = voice?.rate ?? 1;
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const lastT = useRef(nowT);
  // The last tick and the end land in one render, with `playing` already false.
  const wasPlaying = useRef(playing);

  useEffect(() => {
    if (!on || countdown === null || !canSpeak()) return;
    // Newest first: a number left over from a canceled count must not run on.
    sayNow(String(countdown), lang, { name, rate });
  }, [on, countdown, lang, name, rate]);

  useEffect(() => {
    const from = lastT.current;
    const played = playing || wasPlaying.current;
    lastT.current = nowT;
    wasPlaying.current = playing;
    if (!on || !played || !canSpeak()) return;
    for (const c of calloutsCrossed(callouts, from, nowT, speed)) say(c.spoken ?? c.text, lang, { name, rate });
  }, [on, playing, nowT, speed, callouts, lang, name, rate]);

  useEffect(() => {
    if (!on || !canSpeak()) return;
    const synth = speechSynthesis;
    return () => synth.cancel();
  }, [on]);
}
