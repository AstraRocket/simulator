import { useTranslation } from 'react-i18next';
import type { ComponentNode } from '../../engine/types';
import { useSettings } from '../../state/useSettings';
import { useWorkspaceStore } from '../../state/store';
import { useEngineStore } from '../../state/engineStore';
import { FieldSection } from './DimensionFields';
import { sectionFields } from './fieldHelpers';

/**
 * A fin set's RASAero section, shown only while the MMRocket model is in use: on the Astra engine, picked in the
 * settings or by any simulation for itself. FinSetCalc reads a section only then, so on OpenRocket's model the fields would do nothing.
 * A section already set keeps its value while hidden.
 */
export function AirfoilSection({
  node,
  onChange,
  onCommit,
}: {
  node: ComponentNode;
  onChange: (patch: Partial<ComponentNode>) => void;
  onCommit?: () => void;
}) {
  const { t } = useTranslation();
  // Only astra flies the MMRocket model.
  const onAstra = useEngineStore((s) => s.backend) === 'astra';
  const global = useSettings().settings.simulation.aeroModel === 'mmrocket';
  const anySim = useWorkspaceStore((s) => s.sims.some((x) => x.prefs?.aeroModel === 'mmrocket'));
  if (!onAstra || (!global && !anySim)) return null;
  return (
    <FieldSection
      node={node}
      title={t('prop.airfoil')}
      fields={sectionFields(node, 'airfoil')}
      onChange={onChange}
      onCommit={onCommit}
    >
      <p className="text-[11px] text-ink-faint">{t('prop.airfoilHint')}</p>
    </FieldSection>
  );
}
