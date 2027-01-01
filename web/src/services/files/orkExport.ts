import { asStageNodes } from '../design/orkTree';
import { designNotesXml } from './ork/orkDesignNotes';
import { findStages } from '../../tree/findParts';
import { escapeXml } from './xmlUtil';
import { uuid } from '../app/uuid';
import { appName } from '../app/appInfo';
import type { OrkTreeExportInput } from './orkTypes';
import { createOrkWriter } from './ork/exportWriter';
import { motorConfigurationsXml, resolveWriteConfigs } from './ork/exportMotorConfigs';
import { stageXml } from './ork/exportWriters';
import { simulationsXml } from './ork/exportSimulation';
import { designInfoXml } from './ork/exportDesignInfo';
import { DOC_EXTRA_KEY, ROCKET_EXTRA_KEY, passthroughOf } from './ork/passthrough';
import { withDocumentMaterialsXml } from './ork/docMaterials';
import { documentMaterialsOf } from '../materials/documentMaterials';
import { decalPaths } from './ork/exportDecals';
import { flightPlotsXml } from './ork/flightPlots';
import { photoStudioXml } from './ork/photoStudio';
import { customExpressionsXml } from './ork/dataTypes';
import { customExpressionsOf } from '../flight/customExpressions';
import { withBaseDragHack } from '../design/engineTree';
import i18n from '../../i18n';

export function exportOrk({
  name,
  tree: designTree,
  launch,
  simulations,
  simPrefs,
  configs,
  activeConfigId,
  designInfo,
  componentInfo,
}: OrkTreeExportInput): string {
  // Desktop has no such flag, so the file carries the cone itself, named and commented so a desktop user sees why.
  const tree = withBaseDragHack(designTree, i18n.t('baseDragHack.partName'), i18n.t('baseDragHack.partComment'));
  const { writeConfigs, defaultId } = resolveWriteConfigs({ configs, activeConfigId });
  const w = createOrkWriter(writeConfigs, defaultId, componentInfo, decalPaths(tree));
  const { emit } = w;

  emit(0, "<?xml version='1.0' encoding='utf-8'?>");
  emit(0, `<openrocket version="1.11" creator="${escapeXml(appName())}">`);
  emit(1, '<rocket>');
  emit(2, `<name>${escapeXml(name)}</name>`);
  emit(2, `<id>${uuid()}</id>`);
  emit(2, '<axialoffset method="absolute">0.0</axialoffset>');
  emit(2, '<position type="absolute">0.0</position>');
  const metaField = (key: 'comment' | 'designer' | 'revision') => {
    const v = tree[key];
    if (typeof v === 'string' && v.trim()) emit(2, `<${key}>${escapeXml(v)}</${key}>`);
  };
  metaField('comment');
  metaField('designer');
  if (typeof tree.kitName === 'string' && tree.kitName.trim()) emit(2, `<kitname>${escapeXml(tree.kitName)}</kitname>`);
  metaField('revision');
  for (const [d, line] of designNotesXml(tree)) emit(2 + d, line);
  emit(2, `<designtype>${escapeXml(tree.designType || 'original')}</designtype>`);
  for (const raw of passthroughOf(tree, ROCKET_EXTRA_KEY)) emit(2, raw);
  const stageNodes = asStageNodes(tree);
  // Ids, not a count: configurations address stages by node id.
  motorConfigurationsXml(
    w,
    2,
    findStages(tree).map((n) => n.id),
  );
  // The file's own reference: a hardcoded `maximum` would re-measure a custom-length design.
  emit(2, `<referencetype>${escapeXml(tree.referenceType || 'maximum')}</referencetype>`);
  if (typeof tree.customReference === 'number' && tree.customReference > 0) {
    emit(2, `<customreference>${tree.customReference}</customreference>`);
  }
  emit(2, '<subcomponents>');
  for (let i = 0; i < stageNodes.length; i++) {
    stageXml(w, 3, stageNodes[i]!, i);
  }
  emit(2, '</subcomponents>');
  emit(1, '</rocket>');
  // Before the simulations, as desktop reads them.
  customExpressionsXml(w, 1, customExpressionsOf(tree));
  simulationsXml(w, 1, launch, simulations, simPrefs);
  // Desktop writes it after the simulations.
  photoStudioXml(w, 1, tree.photoStudio);
  flightPlotsXml(w, 1, tree);
  designInfoXml(w, 1, designInfo);
  for (const raw of withDocumentMaterialsXml(passthroughOf(tree, DOC_EXTRA_KEY), documentMaterialsOf(tree))) {
    emit(1, raw);
  }
  emit(0, '</openrocket>');
  return w.lines.join('\n') + '\n';
}
