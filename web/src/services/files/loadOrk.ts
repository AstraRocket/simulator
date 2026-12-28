import { must } from '../app/must';
import type { OrkSimulation } from './ork/importSimulations';
import type { StaticInfo, IgnitionEvent, RocketTree, MotorSpec, ComponentNode } from '../../engine/types';
import type { EngineDesign } from '../../engine/contract';
import { engine } from '../../engine/backend';
import { parseDesignFile, type DesignFormat } from './designFile';
import type { OrkExportMotor } from './orkFile';
import type { LaunchConditions } from '../design/orkTree';
import { loadCatalog, matchCatalogMotor, type CatalogMotor, type MotorMatchDoubt } from '../motors/motorDb';
import { sameMaker } from '../motors/motorName';
import { currentVersionsOf } from '../motors/currentVersion';
import { customMotorToSpec, catalogMotorSpec } from '../motors/motorSpec';
import { parseRseWithDigests, removeDelay } from '../motors/rseParser';
import type { CustomMotor } from '../motors/motorStore';
import { type ArchiveDecal, type OrkMotorRef, defaultOrkConfig } from './orkTypes';
import { putDecalImage } from '../storage/decalStore';
import { findMounts } from '../../tree/findParts';
import { IGNITION_EVENTS } from '../design/componentFields';
import { motorFitsMount, mountFit } from '../motors/motorPicker';
import { emptyMotorSpec, hasUsableCurve } from '../motors/motorCurve';
import { mountIgnition, type FlightConfig, type MountMotor } from '../flight/flightConfigs';
import { errorReason } from '../../i18n/keyedError';
import { roundTo } from '../app/numbers';
import { keyedNote, noteList, notePartName, type ImportNote } from './importNote';
import { toCatalogMm } from '../motors/catalogUnits';

type LoadedConfig = FlightConfig;
export interface LoadedOrk {
  name: string;
  format?: DesignFormat;
  /** Null when opened before the engine loaded; the app rebuilds from `tree`. */
  design: EngineDesign | null;
  info: StaticInfo | null;
  notes: ImportNote[];
  tree: RocketTree;
  motors: Record<string, OrkExportMotor>;
  /** Every declared configuration, never empty; dropping any would lose it on save. */
  configs: LoadedConfig[];
  chosenConfigId: string;
  launch?: Partial<LaunchConditions>;
  simulations?: OrkSimulation[];
  /** When set, `design`/`info` come from a repaired copy: read neither. */
  unbuildable?: ImportNote;
}

const IGNITION_EVENT_NAMES: ReadonlySet<string> = new Set(IGNITION_EVENTS);

// No curve, so the run is blocked rather than silently flying a default C6.
function unresolvedMotor(ref: {
  designation: string;
  manufacturer?: string;
  diameter: number;
  length: number;
  delay: number;
}): MotorSpec {
  return {
    designation: ref.designation,
    manufacturer: ref.manufacturer,
    diameter: ref.diameter,
    length: ref.length,
    times: [],
    thrusts: [],
    masses: [],
    cgX: ref.length / 2,
    ejectionDelay: ref.delay,
  };
}

/** The spec is shared by every mount and configuration that seats the motor, so the exit goes on a copy. */
function mountMotor(ref: OrkMotorRef, spec: MotorSpec): MountMotor {
  const exit = ref.nozzleExitDiameter;
  const entry: MountMotor = {
    spec: exit !== undefined && exit <= spec.diameter ? { ...spec, nozzleExitDiameter: exit } : spec,
  };
  if (ref.ignitionEvent && IGNITION_EVENT_NAMES.has(ref.ignitionEvent)) {
    entry.ignitionEvent = ref.ignitionEvent as IgnitionEvent;
    entry.ignitionDelay = ref.ignitionDelay ?? 0;
  }
  return entry;
}

/**
 * MotorConfiguration.setNozzleExitDiameter refuses an exit wider than the motor, and MotorMountHandler then flies
 * none: noted once per mount, motor and exit.
 */
function exitChecker(notes: ImportNote[]): (mountId: string, ref: OrkMotorRef, spec: MotorSpec) => void {
  const wide = new Set<string>();
  return (mountId, ref, spec) => {
    const exit = ref.nozzleExitDiameter;
    if (exit === undefined || exit <= spec.diameter) return;
    const key = `${mountId}|${spec.designation}|${exit}`;
    if (wide.has(key)) return;
    wide.add(key);
    notes.push(
      keyedNote('importNote.motorNozzleTooWide', {
        motor: spec.designation || ref.designation,
        exit: roundTo(exit * 1000, 2),
        diameter: roundTo(spec.diameter * 1000, 2),
      }),
    );
  };
}

/** ThrustCurveMotorSetDatabase.findMotors' tolerance on a described motor's case, m. */
const CASE_TOLERANCE_M = 0.005;

/**
 * Desktop's description match for a motor the digest does not name: the file's maker, when it gives one, and its
 * diameter and length within 5 mm, each test skipped when the file states no size.
 */
function describesRef(curve: CustomMotor, ref: OrkMotorRef): boolean {
  const near = (stated: number | undefined, mm: number) =>
    stated === undefined || Math.abs(stated - mm / 1000) <= CASE_TOLERANCE_M;
  return (
    (ref.manufacturer === undefined || sameMaker(curve.manufacturer, ref.manufacturer)) &&
    near(ref.stated?.diameter, curve.diameter) &&
    near(ref.stated?.length, curve.length)
  );
}

// Keyed without delay: the `.ork` names `J350-14` but embeds `J350`.
function embeddedCurves(
  files: string[] | undefined,
  notes: ImportNote[],
): { byName: Map<string, CustomMotor[]>; byDigest: Map<string, CustomMotor> } {
  const byName = new Map<string, CustomMotor[]>();
  const byDigest = new Map<string, CustomMotor>();
  for (const text of files ?? []) {
    try {
      const motors = parseRseWithDigests(text);
      for (const { motor } of motors) {
        const key = removeDelay(motor.designation).toUpperCase();
        byName.set(key, [...(byName.get(key) ?? []), motor]);
      }
      // A `.ork` names an embedded motor by desktop's digest; one motor per file.
      if (motors.length === 1) byDigest.set(motors[0]!.digest, motors[0]!.motor);
    } catch {
      notes.push(keyedNote('importNote.embeddedCurveUnreadable'));
    }
  }
  return { byName, byDigest };
}

// A self-crossing freeform fin makes the kernel refuse the tree; retry without outlines so it opens.
export function buildForImport(tree: RocketTree): { design: EngineDesign; unbuildable?: ImportNote } {
  try {
    return { design: engine().build(tree) };
  } catch (e) {
    const reason = errorReason(e);
    let repaired;
    try {
      repaired = engine().build(withoutFreeformOutlines(tree));
    } catch {
      throw e; // the original error is the useful one
    }
    return {
      design: repaired,
      unbuildable: keyedNote('importNote.unbuildable', { reason }),
    };
  }
}

/** This tab draws them either way; a refused write means another session will not. */
async function keepDecalImages(images: ArchiveDecal[] | undefined, notes: ImportNote[]): Promise<void> {
  if (!images?.length) return;
  const saved = await Promise.all(images.map((d) => putDecalImage(d.bytes, d.mime).saved));
  if (saved.includes(false)) notes.push(keyedNote('importNote.decalsNotStored'));
}

function withoutFreeformOutlines(tree: RocketTree): RocketTree {
  const strip = (nodes: ComponentNode[] | undefined): ComponentNode[] | undefined =>
    nodes?.map((n) => {
      const kids = strip(n.children);
      const next = { ...n, ...(kids ? { children: kids } : {}) } as ComponentNode & { points?: unknown };
      if (next.type === 'freeformfinset') delete next.points;
      return next;
    });
  return { ...tree, components: strip(tree.components) ?? [] };
}

// eslint-disable-next-line complexity -- one import pipeline whose steps run in order over shared notes
export async function loadOrk(buffer: ArrayBuffer): Promise<LoadedOrk> {
  const res = parseDesignFile(buffer);
  // Reset only after the parse: it voids the open design's handle, which must survive a bad file.
  let built: ReturnType<typeof buildForImport> | null = null;
  if (engine().ready()) {
    engine().reset();
    built = buildForImport(res.tree);
  }
  const design = built?.design ?? null;

  const notes: ImportNote[] = [...(res.notes ?? [])];
  if (built?.unbuildable) notes.push(built.unbuildable);
  await keepDecalImages(res.decalImages, notes);

  const catalog = await loadCatalog();
  const embedded = embeddedCurves(res.embeddedMotors, notes);

  // The digest is part of the key: two custom curves sharing a designation are two motors.
  const resolved = new Map<string, MotorSpec>();
  const resolveMotor = async (ref: OrkMotorRef): Promise<MotorSpec> => {
    const key = `${(ref.manufacturer ?? '').toLowerCase()}|${ref.designation.toLowerCase()}|${ref.delay}|${ref.digest ?? ''}`;
    const hit = resolved.get(key);
    if (hit) return hit;
    const spec = await resolveOnce(ref);
    resolved.set(key, spec);
    return spec;
  };
  const noteDoubt = (ref: OrkMotorRef, cat: CatalogMotor, doubt: MotorMatchDoubt): void => {
    const values = { motor: ref.designation, loaded: `${cat.manufacturer} ${cat.code ?? cat.designation}` };
    notes.push(keyedNote(doubt === 'shortened' ? 'importNote.motorShortened' : 'importNote.motorAmbiguous', values));
  };

  // Once per catalog motor: a file can seat it at several delays and in several mounts.
  const versionNoted = new Set<CatalogMotor>();
  const noteCurrentVersion = (cat: CatalogMotor): void => {
    if (versionNoted.has(cat)) return;
    versionNoted.add(cat);
    // Named by the catalog row that loaded, not the file's text: a name can be both the old motor's and the current one's.
    const loaded = cat.code ?? cat.designation;
    for (const { motor, differences } of currentVersionsOf(catalog, cat)) {
      const values = { motor: loaded, maker: motor.manufacturer, current: motor.code ?? motor.designation };
      notes.push(
        differences.length
          ? keyedNote('importNote.motorCurrentVersion', {
              ...values,
              diffs: noteList(differences.map((d) => ({ key: `importNote.versionDiff_${d}` }))),
            })
          : keyedNote('importNote.motorCurrentVersionSame', values),
      );
    }
  };

  const resolveOnce = async (ref: OrkMotorRef): Promise<MotorSpec> => {
    if (!ref.designation) {
      const byDigest = ref.digest ? embedded.byDigest.get(ref.digest) : undefined;
      return byDigest ? customMotorToSpec(byDigest, ref.delay) : unresolvedMotor(ref);
    }
    const own = () =>
      embedded.byName.get(removeDelay(ref.designation).toUpperCase())?.find((curve) => describesRef(curve, ref));
    const match = matchCatalogMotor(catalog, ref.designation, ref.manufacturer, ref.digest);
    // The maker is a filter (ThrustCurveMotorSetDatabase.findMotors) unless the digest confirms the motor.
    const digestConfirms = !!ref.digest && !!match?.motor.digests?.some((d) => d.digest === ref.digest);
    const otherMaker = match?.doubt === 'maker' && !digestConfirms;
    const cat = otherMaker ? undefined : match?.motor;
    // Prefer the embedded curve by digest unless the catalog holds that exact motor.
    const named = ref.digest ? embedded.byDigest.get(ref.digest) : undefined;
    if (named && !cat?.digests?.some((d) => d.digest === ref.digest)) return customMotorToSpec(named, ref.delay);
    if (match?.doubt && match.doubt !== 'maker') noteDoubt(ref, match.motor, match.doubt);
    if (!cat) {
      const curve = own();
      if (curve) {
        notes.push(keyedNote('importNote.motorFileCurve', { motor: ref.designation }));
        return customMotorToSpec(curve, ref.delay);
      }
      notes.push(
        otherMaker
          ? keyedNote('importNote.motorOtherMaker', {
              motor: ref.designation,
              maker: ref.manufacturer ?? '',
              catalogMaker: match.motor.manufacturer,
            })
          : keyedNote('importNote.motorNotInCatalog', { motor: ref.designation }),
      );
      return unresolvedMotor(ref);
    }
    noteCurrentVersion(cat);
    try {
      return await catalogMotorSpec(cat, ref.delay);
    } catch (e) {
      const curve = own();
      if (curve) {
        notes.push(keyedNote('importNote.motorNoCurveFileCurve', { motor: ref.designation }));
        return customMotorToSpec(curve, ref.delay);
      }
      // Never leave the mount empty: it would be seeded a default C6.
      notes.push(keyedNote('importNote.motorFetchFailed', { motor: ref.designation, reason: errorReason(e) }));
      return unresolvedMotor(ref);
    }
  };

  const declared = res.configs?.length ? res.configs : [defaultOrkConfig({ motors: res.motors ?? {} })];
  const chosenConfigId = (declared.find((c) => c.id === res.chosenConfigId) ?? declared[0]!).id;

  const mountNodes = findMounts(res.tree);
  const byId = new Map(mountNodes.map((m) => [m.id as string, m]));
  const misfits = new Set<string>();
  // Seats a misfit anyway: the file states what was built, and the fit tolerance is a guess.
  const checkFit = (mountId: string, spec: MotorSpec): void => {
    const node = byId.get(mountId);
    const fit = node ? mountFit(node) : null;
    if (!node || !fit || !spec.designation || !(spec.diameter > 0)) return;
    const diameter = toCatalogMm(spec.diameter);
    if (motorFitsMount({ diameter }, fit)) return;
    const key = `${mountId}|${spec.designation}`;
    if (misfits.has(key)) return;
    misfits.add(key);
    const mount = notePartName(node);
    notes.push(
      keyedNote('importNote.motorTooWide', {
        motor: spec.designation,
        mount,
        diameter: roundTo(diameter, 1),
        bore: roundTo(fit.bore, 1),
      }),
    );
  };

  const checkExit = exitChecker(notes);

  const configs: LoadedConfig[] = [];
  for (const cfg of declared) {
    const motors: Record<string, MountMotor> = {};
    for (const [mountId, ref] of Object.entries(cfg.motors ?? {})) {
      const spec = await resolveMotor(ref);
      checkFit(mountId, spec);
      checkExit(mountId, ref, spec);
      motors[mountId] = mountMotor(ref, spec);
    }
    // Empty mounts carry the mount's own ignition, as desktop does.
    for (const node of mountNodes) {
      const id = node.id as string;
      if (!motors[id]) motors[id] = { spec: emptyMotorSpec(), ...mountIgnition(node) };
    }
    configs.push({
      id: cfg.id,
      name: cfg.name,
      motors,
      ...(Object.keys(cfg.deployments ?? {}).length ? { deployments: cfg.deployments } : {}),
      ...(Object.keys(cfg.separations ?? {}).length ? { separations: cfg.separations } : {}),
      ...(cfg.grounded?.length ? { grounded: cfg.grounded } : {}),
    });
  }

  const chosen = must(
    configs.find((c) => c.id === chosenConfigId),
    'chosen configuration',
  );
  const emptyMounts = findMounts(res.tree).filter((m) => !hasUsableCurve(chosen.motors[m.id as string]?.spec));
  if (emptyMounts.length) {
    const named = emptyMounts.filter((m) => !chosen.motors[m.id as string]?.spec.designation);
    if (named.length) {
      const names = noteList(named.map(notePartName), { quote: true });
      notes.push(keyedNote('importNote.mountsWithoutMotor', { mounts: names }));
    }
  }

  if (design) {
    for (const [mountId, m] of Object.entries(chosen.motors)) {
      if (!hasUsableCurve(m.spec)) continue;
      design.setMotorById(mountId, m.spec);
      if (m.ignitionEvent || m.ignitionDelay) {
        design.setMotorIgnitionById(mountId, m.ignitionEvent ?? 'automatic', m.ignitionDelay ?? 0);
      }
    }
  }

  const info = design?.staticInfo() ?? null;
  return {
    name: res.name,
    ...(res.format ? { format: res.format } : {}),
    design,
    info,
    notes,
    tree: res.tree,
    motors: res.motors,
    configs,
    chosenConfigId,
    launch: res.launch,
    ...(res.simulations ? { simulations: res.simulations } : {}),
    unbuildable: built?.unbuildable,
  };
}
