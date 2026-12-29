import { useTranslation } from 'react-i18next';
import { AERO_MODEL_LABELS, type AeroModel } from '../../services/flight/aeroModel';
import { selectShownSim, selectSimModels, useWorkspaceStore } from '../../state/store';
import { ToggleButton } from '../common/ToggleButton';
import { JOINED, ToolGroup } from './ViewBtn';

/** Which aerodynamic models every Results view shows; nothing unless the shown flight was flown with several. */
export function ModelPicker() {
  const { t, i18n } = useTranslation();
  const comparison = useWorkspaceStore((s) => selectSimModels(s, selectShownSim(s)));
  const hidden = useWorkspaceStore((s) => s.hiddenModels);
  const setHidden = useWorkspaceStore((s) => s.setHiddenModels);
  if (!comparison) return null;

  const models = comparison.flights
    .map(({ model }) => ({ model, name: t(AERO_MODEL_LABELS[model]), on: !hidden.includes(model) }))
    .sort((a, b) => a.name.localeCompare(b.name, i18n.language));
  const last = models.filter((m) => m.on).length === 1;
  const toggle = (model: AeroModel) =>
    setHidden(hidden.includes(model) ? hidden.filter((m) => m !== model) : [...hidden, model]);
  return (
    <ToolGroup label={t('models.title')}>
      {models.map((m) => {
        const locked = m.on && last;
        return (
          <ToggleButton
            key={m.model}
            active={m.on}
            locked={locked}
            onClick={() => toggle(m.model)}
            title={locked ? t('models.lastShown') : undefined}
            className={`${JOINED} whitespace-nowrap border-l-2 border-canvas first:border-l-0`}
          >
            {m.name}
          </ToggleButton>
        );
      })}
    </ToolGroup>
  );
}
