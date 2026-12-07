import type { MotorSpec } from '../../engine/types';
import { toCatalogMm } from './catalogUnits';
import table from './nozzleExits.generated.json';

/** A motor's published nozzle exit (`npm run sync:nozzle-exits`, from mmrocket-sim's AeroTech and Loki data). */
export interface PublishedExit {
  manufacturer: string;
  code: string;
  /** Casing, mm. */
  diameter: number;
  /** m. */
  exit: number;
  confidence: 'high' | 'medium' | 'low';
  /** The maker's nozzle part number, such as `01000-4`. */
  part?: string;
}

const ROWS = table.motors as PublishedExit[];

/** The catalog states casing diameters to 0.1 mm; a seated spec carries meters. */
const DIAMETER_TOLERANCE_MM = 0.6;

/**
 * As `findSeated` matches a seated motor to the catalog: maker, then its full designation (or the name it was seated
 * under), then the casing. An imported motor flies its own file and has no published exit here.
 */
export function publishedExit(spec: MotorSpec): PublishedExit | null {
  if (spec.imported || !spec.manufacturer) return null;
  const mm = toCatalogMm(spec.diameter);
  return (
    ROWS.find(
      (r) =>
        r.manufacturer === spec.manufacturer &&
        (r.code === spec.code || r.code === spec.designation) &&
        Math.abs(r.diameter - mm) <= DIAMETER_TOLERANCE_MM,
    ) ?? null
  );
}

/** The spec the engine gets: with its published exit, which astra flies only on the MMRocket model. */
export function withPublishedExit(spec: MotorSpec): MotorSpec {
  const found = publishedExit(spec);
  return found ? { ...spec, publishedNozzleExit: found.exit } : spec;
}
