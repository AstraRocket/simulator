import { useCallback, useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { ComponentNode } from '../../../engine/types';
import { partLabel } from '../../../i18n/format';

/** What a schematic's shapes are labeled with: its clipPath id prefix, a part's name and a part type's tag. */
export function useSchematicLabels() {
  const { t } = useTranslation();
  // Namespaces clipPath ids: url(#id) resolves to the first match in the document.
  const uid = useId().replace(/:/g, '');
  const partName = useCallback((n: ComponentNode) => partLabel(t, n), [t]);
  const typeTag = useCallback((type: string) => t(`schematic.tag.${type}`), [t]);
  return { uid, partName, typeTag };
}
