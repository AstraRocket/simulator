import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../state/useSettings';
import { ModelKey } from '../../common/ModelKey';
import { ColorInput } from '../../common/ColorInput';

/** A path's colors by phase of flight, each a button to change it; `title` and `edge` tell its model from the others. */
function PhaseLegend({ title, edge }: { title: string | null; edge?: string }) {
  const { t } = useTranslation();
  const { settings, updateSection } = useSettings();
  const phase = settings.phaseColors;
  const setBoost = useCallback((c: string) => updateSection('phaseColors', { boost: c }), [updateSection]);
  const setCoast = useCallback((c: string) => updateSection('phaseColors', { coast: c }), [updateSection]);
  const setDescent = useCallback((c: string) => updateSection('phaseColors', { descent: c }), [updateSection]);
  return (
    <div
      role="group"
      aria-label={title ?? undefined}
      className="flex flex-col gap-1 rounded-lg bg-surface/80 px-2 py-1.5 text-[10px] ring-1 ring-line/10"
    >
      {title && <span className="text-ink-soft">{title}</span>}
      <Legend edge={edge} color={phase.boost} label={t('flight.boost')} onChange={setBoost} />
      <Legend edge={edge} color={phase.coast} label={t('flight.coast')} onChange={setCoast} />
      <Legend edge={edge} color={phase.descent} label={t('flight.descent')} onChange={setDescent} />
    </div>
  );
}

/** The shown path's phases, then each other model's; with `phases` off, only which edge is which model. */
export function PathKey({
  own,
  ownEdge,
  models,
  phases,
}: {
  own: string | null;
  ownEdge?: string;
  models: readonly { name: string; edge: string }[];
  phases: boolean;
}) {
  if (phases)
    return (
      <div className="flex flex-col gap-2">
        <PhaseLegend title={own} edge={ownEdge} />
        {models.map((m) => (
          <PhaseLegend key={m.name} title={m.name} edge={m.edge} />
        ))}
      </div>
    );
  if (!models.length) return null;
  return (
    <div className="rounded-lg bg-surface/80 px-2 py-1.5 ring-1 ring-line/10">
      <ModelKey items={models.map((m) => ({ name: m.name, color: m.edge }))} />
    </div>
  );
}

// `pointer-events-auto` overrides the legend box's inherited `pointer-events-none`.
function Legend({
  color,
  edge,
  label,
  onChange,
}: {
  color: string;
  edge?: string;
  label: string;
  onChange: (c: string) => void;
}) {
  return (
    <label className="pointer-events-auto flex cursor-pointer items-center gap-1.5 text-ink-soft" title={label}>
      <ColorInput
        value={color}
        onCommit={onChange}
        className="h-3 w-3 cursor-pointer appearance-none rounded-sm border border-line/20 bg-transparent p-0"
        style={{ background: color, boxShadow: edge && `0 0 0 1.5px ${edge}` }}
      />
      {label}
    </label>
  );
}
