import type { OrkExportMotor, OrkDeployOverride, OrkSepOverride } from '../orkTypes';
import { uuid } from '../../app/uuid';
import type { ComponentFigures } from '../rktExport';

export interface OrkWriteConfig {
  id: string;
  name: string | null;
  motors: Record<string, OrkExportMotor>;
  deployments: Record<string, OrkDeployOverride> | null;
  separations: Record<string, OrkSepOverride> | null;
  grounded: string[];
}

export interface OrkWriter {
  emit: (depth: number, s: string) => void;
  writeConfigs: OrkWriteConfig[];
  defaultId: string;
  componentInfo?: ComponentFigures;
  /** Each decal image's archive path, from `decalPaths`. */
  decalPaths?: ReadonlyMap<string, string>;
  /** The `<id>` a part gets in this file: one per part, so a link written elsewhere in the file can name it. */
  fileId: (nodeId: string | undefined) => string;
}

export function createOrkWriter(
  writeConfigs: OrkWriteConfig[],
  defaultId: string,
  componentInfo?: ComponentFigures,
  decalPaths?: ReadonlyMap<string, string>,
): OrkWriter & { lines: string[] } {
  const lines: string[] = [];
  const fileIds = new Map<string, string>();
  return {
    lines,
    emit: (depth, s) => lines.push('  '.repeat(depth) + s),
    writeConfigs,
    defaultId,
    componentInfo,
    decalPaths,
    fileId: (nodeId) => {
      if (!nodeId) return uuid();
      let id = fileIds.get(nodeId);
      if (!id) fileIds.set(nodeId, (id = uuid()));
      return id;
    },
  };
}
