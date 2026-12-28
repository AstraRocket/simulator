import type { ComponentNode, RocketTree } from '../../engine/types';
import type { LaunchConditions } from '../design/orkTree';
import { asStageNodes } from '../design/orkTree';
import { escapeXml as esc } from './xmlUtil';
import { saveText, exportFilename } from './saveFile';
import { createCdx1Writer, fmt, type Cdx1Writer } from './rasaero/units';
import { hasUsableCurve } from '../motors/motorCurve';
import { collectNodes } from '../../tree/treeWalk';
import { designSurface } from './rasaero/surface';
import { CDX1_ENGINE_EXPORT, stageEngineSlots, type Cdx1ExportEngine } from './rasaero/engines';
import type { CatalogRow } from './rasaero/motorNames';
import { refuseAssemblies, writeSustainerChain } from './rasaero/sustainer';
import { writeBoosters } from './rasaero/booster';
import { writeRecovery } from './rasaero/recovery';
import { writeLaunchSite } from './rasaero/launchSite';
import { KeyedError, type Keyed } from '../../i18n/keyedError';
import { stageNozzles, writeMachAlt, writeSimulationList, type MachAltTable } from './rasaero/simulation';
import type { StageLaunch } from './rasaero/stageLaunch';
import { ignoredParts, withoutIgnored } from '../design/engineTree';
import { notePartName } from './importNote';

export interface Cdx1ExportInput {
  name: string;
  tree: RocketTree;
  /** Single-stage designs only; multi-stage cells are cumulative and need `stageLaunch`. */
  launchMassKg?: number;
  launchCgM?: number;
  stageLaunch?: readonly StageLaunch[];
  launch?: Partial<LaunchConditions>;
  machAlt?: MachAltTable;
  motors?: Record<string, Cdx1ExportEngine>;
  /** The motor catalog, for the propellant of a motor RASAero's list names by its common name only. */
  catalog?: readonly CatalogRow[];
  grounded?: readonly string[];
  engineExport?: boolean;
  warnings?: Keyed[];
}

export function exportCdx1({
  name,
  tree,
  launchMassKg,
  launchCgM,
  stageLaunch,
  launch,
  motors,
  catalog,
  engineExport,
  machAlt,
  grounded,
  warnings,
}: Cdx1ExportInput): string {
  // RASAero has no ignored flag, and the launch weight and CG are the build's, which leaves ignored parts out.
  const kept = withoutIgnored(tree.components);
  const stagesIn = asStageNodes(kept === tree.components ? tree : { ...tree, components: kept });
  if (stagesIn.length > 3) throw new KeyedError('errors.rasaero.tooManyStages', { max: 3 });
  refuseAssemblies(stagesIn);
  const cells: readonly (StageLaunch | undefined)[] =
    stageLaunch ??
    (stagesIn.length === 1 && launchMassKg !== undefined ? [{ massKg: launchMassKg, cgM: launchCgM ?? 0 }] : []);

  const w = createCdx1Writer(warnings);
  const slots = stageEngineSlots(
    stagesIn,
    builtMotors(w, stagesIn, motors),
    engineExport ?? CDX1_ENGINE_EXPORT,
    catalog,
  );
  for (const slot of slots) {
    if (!slot.unnamed || !slot.motor) continue;
    const key =
      slot.unnamed === 'propellant' ? 'errors.exportRasaeroMotorPropellant' : 'errors.exportRasaeroMotorNotListed';
    w.warn({ key, values: { motor: slot.motor.seated?.code || slot.motor.designation } });
  }
  const nozzles = stageNozzles(stagesIn, slots);
  for (const n of ignoredParts(tree.components)) {
    w.warn({ key: 'errors.exportRasaeroIgnored', values: { name: notePartName(n) } });
  }
  const { emit } = w;

  emit('<RASAeroDocument>');
  emit('<FileVersion>2</FileVersion>');
  emit('<RocketDesign>');
  writeSustainerChain(w, stagesIn[0]!, stagesIn.length);
  writeBoosters(w, stagesIn, nozzles);
  emit(`<Surface>${designSurface(w, stagesIn)}</Surface>`);
  // 0, as RocketDesignDTO writes it.
  emit('<CP>0</CP>');
  emit('<ModifiedBarrowman>False</ModifiedBarrowman>');
  emit('<Turbulence>False</Turbulence>');
  emit(`<SustainerNozzle>${fmt(nozzles[0] ?? 0)}</SustainerNozzle>`);
  emit(`<Booster1Nozzle>${fmt(nozzles[1] ?? 0)}</Booster1Nozzle>`);
  emit(`<Booster2Nozzle>${fmt(nozzles[2] ?? 0)}</Booster2Nozzle>`);
  emit(`<UseBooster1>${stagesIn.length >= 2 ? 'True' : 'False'}</UseBooster1>`);
  emit(`<UseBooster2>${stagesIn.length === 3 ? 'True' : 'False'}</UseBooster2>`);
  emit(`<Comments>${esc(name)}</Comments>`);
  emit('</RocketDesign>');
  writeLaunchSite(w, launch);
  writeRecovery(w, stagesIn);
  writeMachAlt(w, machAlt);
  writeSimulationList(w, stagesIn, slots, { stageLaunch: cells, grounded, nozzles });
  emit('</RASAeroDocument>');
  return w.lines.join('\n');
}

/**
 * A motor the build skips (no usable curve) is not in the launch weight, and RASAero, like desktop's RASAero
 * reader, takes a named engine's mass as part of that weight, so naming it would leave the rocket a motor short.
 */
function builtMotors(
  w: Cdx1Writer,
  stagesIn: readonly ComponentNode[],
  motors: Record<string, Cdx1ExportEngine> | undefined,
): Record<string, Cdx1ExportEngine> | undefined {
  if (!motors) return motors;
  const unbuilt = (m: Cdx1ExportEngine) => m.seated !== undefined && !hasUsableCurve(m.seated);
  if (!Object.values(motors).some(unbuilt)) return motors;
  for (const n of collectNodes(stagesIn, (c) => !!motors[c.id as string] && unbuilt(motors[c.id as string]!))) {
    w.warn({ key: 'errors.exportRasaeroUnbuiltMotor', values: { motor: motors[n.id as string]!.designation } });
  }
  return Object.fromEntries(Object.entries(motors).filter(([, m]) => !unbuilt(m)));
}

export function downloadCdx1(input: Cdx1ExportInput): void {
  const xml = exportCdx1(input);
  void saveText(xml, exportFilename([input.name, 'design'], 'CDX1'), 'application/xml');
}
