import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../state/useSettings';
import { ColorInput } from '../../common/ColorInput';

/** The path's colors by phase of flight, each a button to change it. */
export function PhaseLegend() {
  const { t } = useTranslation();
  const { settings, updateSection } = useSettings();
  const phase = settings.phaseColors;
  const setBoost = useCallback((c: string) => updateSection('phaseColors', { boost: c }), [updateSection]);
  const setCoast = useCallback((c: string) => updateSection('phaseColors', { coast: c }), [updateSection]);
  const setDescent = useCallback((c: string) => updateSection('phaseColors', { descent: c }), [updateSection]);
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-surface/80 px-2 py-1.5 text-[10px] ring-1 ring-line/10">
      <Legend color={phase.boost} label={t('flight.boost')} onChange={setBoost} />
      <Legend color={phase.coast} label={t('flight.coast')} onChange={setCoast} />
      <Legend color={phase.descent} label={t('flight.descent')} onChange={setDescent} />
    </div>
  );
}

// `pointer-events-auto` overrides the legend box's inherited `pointer-events-none`.
function Legend({ color, label, onChange }: { color: string; label: string; onChange: (c: string) => void }) {
  return (
    <label className="pointer-events-auto flex cursor-pointer items-center gap-1.5 text-ink-soft" title={label}>
      <ColorInput
        value={color}
        onCommit={onChange}
        className="h-3 w-3 cursor-pointer appearance-none rounded-sm border border-line/20 bg-transparent p-0"
        style={{ background: color }}
      />
      {label}
    </label>
  );
}
