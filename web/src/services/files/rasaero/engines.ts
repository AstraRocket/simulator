import type { ComponentNode, MotorSpec } from '../../../engine/types';
import { collectNodes } from '../../../tree/treeWalk';
import { clusterCount } from '../../../tree/cluster';
import { str } from '../../../tree/nodeProps';
import { rasaeroMotorName, type CatalogRow, type RasaeroName } from './motorNames';

/** RASAero II throws a NullReferenceException on an engine name missing from its motor database. */
export const CDX1_ENGINE_EXPORT = true;

export interface Cdx1ExportEngine {
  designation: string;
  manufacturer?: string;
  /** m; the case RASAero's list is matched by when the full designation is not in it. */
  diameter?: number;
  /** m. */
  length?: number;
  /** Seconds; `PLUGGED_DELAY` or more for a plugged motor. */
  delay?: number;
  ignitionEvent?: string;
  ignitionDelay?: number;
  /** The loaded motor; one without a usable curve is left out of the build and so of the launch weight. */
  seated?: MotorSpec;
}

export interface StageEngineSlot {
  engine: string | null;
  /** Why a motor of this stage has no name in RASAero's list. */
  unnamed?: Exclude<RasaeroName['kind'], 'found'>;
  motor?: Cdx1ExportEngine;
  mount?: ComponentNode;
  extraMotors: boolean;
}

/** Each stage's motor under the name RASAero's own list gives it (`motorNames.ts`), or none. */
export function stageEngineSlots(
  stagesIn: ComponentNode[],
  motors: Record<string, Cdx1ExportEngine> | undefined,
  engineOn: boolean,
  catalog: readonly CatalogRow[] = [],
): StageEngineSlot[] {
  return stagesIn.map((st): StageEngineSlot => {
    if (!motors) return { engine: null, extraMotors: false };
    // One engine per stage: the first mount wins, as SimulationListDTO.findMotorMount.
    const mounts = collectNodes(st.children ?? [], (n) => !!motors[n.id as string]);
    const mount = mounts[0];
    const found = mount?.id ? motors[mount.id] : undefined;
    const named = found && engineOn ? rasaeroMotorName(motorToName(found), catalog) : undefined;
    return {
      engine: named?.kind === 'found' ? named.engine : null,
      ...(named && named.kind !== 'found' ? { unnamed: named.kind } : {}),
      motor: found,
      mount,
      extraMotors: mounts.length > 1 || (!!mount && mountMotorCount(mount) > 1),
    };
  });
}

function motorToName(m: Cdx1ExportEngine) {
  const code = m.seated?.code;
  return {
    designation: m.designation,
    ...(code ? { code } : {}),
    ...(m.manufacturer ? { manufacturer: m.manufacturer } : {}),
    diameter: m.diameter ?? m.seated?.diameter ?? 0,
    length: m.length ?? m.seated?.length ?? 0,
    ...(m.delay !== undefined ? { delay: m.delay } : {}),
  };
}

export function mountMotorCount(mount: ComponentNode): number {
  return clusterCount(str(mount, 'cluster', 'single'));
}
