import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../state/useSettings';
import { playbackLabel, VOICE_RATES } from '../../../services/storage/settings';
import { Check } from '../../common/Check';
import { SelectRow } from '../../common/SelectRow';
import { ToggleButton } from '../../common/ToggleButton';
import { smallButton } from '../../common/smallButton';
import { sayNow, useVoices } from './useFlightVoice';

/** The installed voices for the app's language, the language's default first. */
function VoiceOptions() {
  const { t } = useTranslation();
  const voices = useVoices();
  return (
    <>
      <option value="">{t('flight.voiceDefault')}</option>
      {voices.map((v) => (
        <option key={v.voiceURI} value={v.name}>
          {v.name}
        </option>
      ))}
    </>
  );
}

/** On the playback bar: the voice switch and, while it is on, which voice speaks. */
export function VoiceBarControls({ buttonClass, selectClass }: { buttonClass: string; selectClass: string }) {
  const { t } = useTranslation();
  const { settings, updateSection } = useSettings();
  const { on, name } = settings.flightVoice;
  return (
    <>
      <ToggleButton
        active={on}
        onClick={() => updateSection('flightVoice', { on: !on })}
        title={t('flight.voiceTitle')}
        label={t('flight.voice')}
        className={buttonClass}
      >
        {on ? '🔊' : '🔇'}
      </ToggleButton>
      {on && (
        <select
          value={name}
          aria-label={t('flight.voiceName')}
          title={t('flight.voiceName')}
          onChange={(e) => updateSection('flightVoice', { name: e.target.value })}
          className={`max-w-24 sm:max-w-40 ${selectClass}`}
        >
          <VoiceOptions />
        </select>
      )}
    </>
  );
}

/** Settings ▸ Playback: the switch, the voice, its speed and a sample to hear them. */
export function VoiceSettingsRows() {
  const { t, i18n } = useTranslation();
  const { settings, updateSection } = useSettings();
  const voice = settings.flightVoice;
  return (
    <>
      <Check label={t('flight.voice')} checked={voice.on} onChange={(on) => updateSection('flightVoice', { on })} />
      <p className="text-[11px] leading-snug text-ink-faint">{t('flight.voiceTitle')}</p>
      <SelectRow
        label={t('flight.voiceName')}
        value={voice.name}
        onChange={(name) => updateSection('flightVoice', { name })}
        width="min-w-0 max-w-60"
        labelClassName="text-sm text-ink-soft"
      >
        <VoiceOptions />
      </SelectRow>
      <SelectRow
        label={t('flight.voiceRate')}
        value={voice.rate}
        onChange={(v) => updateSection('flightVoice', { rate: parseFloat(v) })}
        labelClassName="text-sm text-ink-soft"
      >
        {VOICE_RATES.map((r) => (
          <option key={r} value={r}>
            {playbackLabel(r)}
          </option>
        ))}
      </SelectRow>
      <button
        type="button"
        onClick={() => sayNow(t('flight.voiceSample'), i18n.language, voice)}
        className={smallButton('bar', 'ink', 'self-start')}
      >
        {t('flight.voiceTest')}
      </button>
    </>
  );
}
